use crate::{
    config::{Config, IVerge},
    core::{CoreManager, autostart, handle, hotkey, logger::Logger, proxy_control, tray},
    module::{auto_backup::AutoBackupManager, lightweight},
};
use anyhow::Result;
use bitflags::bitflags;
use clash_verge_draft::{DraftTransaction, SharedDraft};
use clash_verge_logging::{Type, logging, logging_error};
use serde_yaml_ng::Mapping;
use tokio::sync::MutexGuard;

/// Patch Clash configuration
pub async fn patch_clash(patch: &Mapping) -> Result<()> {
    Config::clash().await.edit_draft(|d| d.patch_config(patch));

    let res = {
        // 激活订阅
        if patch.get("secret").is_some() || patch.get("external-controller").is_some() {
            Config::generate().await?;
            CoreManager::global().restart_core().await?;
        } else if patch.get("allow-lan").is_some() {
            CoreManager::global().update_config_checked().await?;
        } else {
            if patch.get("mode").is_some() {
                tray::Tray::global().update_menu_and_icon().await;
            }
            Config::runtime().await.edit_draft(|d| d.patch_config(patch));
            CoreManager::global().update_config_checked().await?;
        }
        handle::Handle::refresh_clash();
        <Result<()>>::Ok(())
    };
    match res {
        Ok(()) => {
            Config::clash().await.apply();
            // 分离数据获取和异步调用
            let clash_data = Config::clash().await.data_arc();
            clash_data.save_config().await?;
            Ok(())
        }
        Err(err) => {
            Config::clash().await.discard();
            Err(err)
        }
    }
}

// Define update flags as bitflags for better performance
bitflags! {
     #[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
     struct UpdateFlags: u16 {
        const RESTART_CORE = 1 << 0;
        const CLASH_CONFIG = 1 << 1;
        const VERGE_CONFIG = 1 << 2;
        const LAUNCH = 1 << 3;
        const SYS_PROXY = 1 << 4;
        const SYSTRAY_ICON = 1 << 5;
        const HOTKEY = 1 << 6;
        const SYSTRAY_MENU = 1 << 7;
        const SYSTRAY_TOOLTIP = 1 << 8;
        const SYSTRAY_CLICK_BEHAVIOR = 1 << 9;
        const LIGHT_WEIGHT = 1 << 10;
        const LANGUAGE = 1 << 11;
        const LOG_LEVEL = 1 << 12;
        const LOG_FILE = 1 << 13;

        const GROUP_SYS_TRAY = Self::SYSTRAY_MENU.bits()
                             | Self::SYSTRAY_TOOLTIP.bits()
                             | Self::SYSTRAY_ICON.bits();
     }
}

fn determine_update_flags(patch: &IVerge) -> UpdateFlags {
    let tun_mode = patch.enable_tun_mode;
    let auto_launch = patch.enable_auto_launch;
    let system_proxy = patch.enable_system_proxy;
    let pac = patch.proxy_auto_config;
    let pac_content = &patch.pac_file_content;
    let proxy_bypass = &patch.system_proxy_bypass;
    let language = &patch.language;
    let mixed_port = patch.verge_mixed_port;
    #[cfg(target_os = "macos")]
    let tray_icon = &patch.tray_icon;
    #[cfg(not(target_os = "macos"))]
    let tray_icon: Option<String> = None;
    let common_tray_icon = patch.common_tray_icon;
    let sysproxy_tray_icon = patch.sysproxy_tray_icon;
    let tun_tray_icon = patch.tun_tray_icon;
    #[cfg(not(target_os = "windows"))]
    let redir_enabled = patch.verge_redir_enabled;
    #[cfg(not(target_os = "windows"))]
    let redir_port = patch.verge_redir_port;
    #[cfg(target_os = "linux")]
    let tproxy_enabled = patch.verge_tproxy_enabled;
    #[cfg(target_os = "linux")]
    let tproxy_port = patch.verge_tproxy_port;
    let socks_enabled = patch.verge_socks_enabled;
    let socks_port = patch.verge_socks_port;
    let http_enabled = patch.verge_http_enabled;
    let http_port = patch.verge_port;
    #[cfg(target_os = "macos")]
    let enable_tray_speed = patch.enable_tray_speed;
    #[cfg(not(target_os = "macos"))]
    let enable_tray_speed: Option<bool> = None;
    // let enable_tray_icon = patch.enable_tray_icon;
    let enable_global_hotkey = patch.enable_global_hotkey;
    let tray_event = &patch.tray_event;
    let home_cards = patch.home_cards.as_ref();
    let enable_auto_light_weight = patch.enable_auto_light_weight_mode;
    let enable_external_controller = patch.enable_external_controller;
    let tray_proxy_groups_display_mode = &patch.tray_proxy_groups_display_mode;
    let tray_inline_outbound_modes = patch.tray_inline_outbound_modes;
    let enable_proxy_guard = patch.enable_proxy_guard;
    let proxy_guard_duration = patch.proxy_guard_duration;
    let log_level = &patch.app_log_level;
    let log_max_size = patch.app_log_max_size;
    let log_max_count = patch.app_log_max_count;

    #[cfg(target_os = "windows")]
    let restart_core_needed = socks_enabled.is_some()
        || http_enabled.is_some()
        || socks_port.is_some()
        || http_port.is_some()
        || mixed_port.is_some()
        || enable_external_controller.is_some();
    #[cfg(not(target_os = "windows"))]
    let mut restart_core_needed = socks_enabled.is_some()
        || http_enabled.is_some()
        || socks_port.is_some()
        || http_port.is_some()
        || mixed_port.is_some()
        || enable_external_controller.is_some();
    #[cfg(not(target_os = "windows"))]
    {
        restart_core_needed |= redir_enabled.is_some() || redir_port.is_some();
    }
    #[cfg(target_os = "linux")]
    {
        restart_core_needed |= tproxy_enabled.is_some() || tproxy_port.is_some();
        restart_core_needed |= tun_mode == Some(true);
    }

    let mut update_flags = UpdateFlags::empty();
    if restart_core_needed {
        update_flags.insert(UpdateFlags::RESTART_CORE);
    }
    if tun_mode.is_some() {
        update_flags.insert(UpdateFlags::CLASH_CONFIG | UpdateFlags::GROUP_SYS_TRAY);
    }
    if enable_global_hotkey.is_some() || home_cards.is_some() {
        update_flags.insert(UpdateFlags::VERGE_CONFIG);
    }
    if auto_launch.is_some() {
        update_flags.insert(UpdateFlags::LAUNCH);
    }
    if system_proxy.is_some() {
        update_flags.insert(UpdateFlags::SYS_PROXY | UpdateFlags::GROUP_SYS_TRAY);
    }
    if proxy_bypass.is_some()
        || pac_content.is_some()
        || pac.is_some()
        || enable_proxy_guard.is_some()
        || proxy_guard_duration.is_some()
    {
        update_flags.insert(UpdateFlags::SYS_PROXY);
    }
    if language.is_some() {
        update_flags.insert(UpdateFlags::LANGUAGE | UpdateFlags::SYSTRAY_MENU | UpdateFlags::SYSTRAY_TOOLTIP);
    }
    if common_tray_icon.is_some()
        || sysproxy_tray_icon.is_some()
        || tun_tray_icon.is_some()
        || tray_icon.is_some()
        || enable_tray_speed.is_some()
    {
        update_flags.insert(UpdateFlags::SYSTRAY_ICON);
    }
    if patch.hotkeys.is_some() {
        update_flags.insert(UpdateFlags::HOTKEY | UpdateFlags::SYSTRAY_MENU);
    }
    if tray_event.is_some() {
        update_flags.insert(UpdateFlags::SYSTRAY_CLICK_BEHAVIOR);
    }
    if enable_auto_light_weight.is_some() {
        update_flags.insert(UpdateFlags::LIGHT_WEIGHT);
    }
    if tray_proxy_groups_display_mode.is_some() {
        update_flags.insert(UpdateFlags::SYSTRAY_MENU);
    }
    if log_level.is_some() {
        update_flags.insert(UpdateFlags::LOG_LEVEL);
    }
    if log_max_size.is_some() || log_max_count.is_some() {
        update_flags.insert(UpdateFlags::LOG_FILE);
    }
    if tray_inline_outbound_modes.is_some() {
        update_flags.insert(UpdateFlags::SYSTRAY_MENU);
    }

    update_flags
}

#[derive(Debug, Clone)]
struct CoordinatedVergePatch {
    patch: IVerge,
    coordinated_sysproxy: bool,
}

/// Derive side-effect coordination between TUN mode and System Proxy so that
/// enabling TUN temporarily suspends an active System Proxy and disabling TUN
/// restores it, unless the caller explicitly specifies `enable_system_proxy`
/// or disables `tun_auto_manage_sysproxy`.
fn resolve_tun_sysproxy_coordination(current: &IVerge, patch: &IVerge) -> CoordinatedVergePatch {
    let mut effective = patch.clone();
    let mut coordinated_sysproxy = false;

    let auto_manage = patch
        .tun_auto_manage_sysproxy
        .or(current.tun_auto_manage_sysproxy)
        .unwrap_or(true);
    let was_tun = current.enable_tun_mode.unwrap_or(false);
    let was_sysproxy = current.enable_system_proxy.unwrap_or(false);
    let should_restore = current.tun_restore_sysproxy.unwrap_or(false);

    if patch.tun_auto_manage_sysproxy == Some(false) && should_restore {
        effective.tun_restore_sysproxy = Some(false);
    }

    if patch.enable_system_proxy.is_none() {
        if auto_manage {
            match patch.enable_tun_mode {
                Some(true) if !was_tun && was_sysproxy => {
                    effective.enable_system_proxy = Some(false);
                    effective.tun_restore_sysproxy = Some(true);
                    coordinated_sysproxy = true;
                }
                Some(true) if !was_tun && !was_sysproxy && should_restore => {
                    effective.tun_restore_sysproxy = Some(false);
                }
                Some(false) if was_tun && should_restore => {
                    effective.enable_system_proxy = Some(true);
                    effective.tun_restore_sysproxy = Some(false);
                    coordinated_sysproxy = true;
                }
                Some(false) if should_restore => {
                    effective.tun_restore_sysproxy = Some(false);
                }
                _ => {}
            }
        }
    } else if patch.enable_tun_mode.is_none() && should_restore {
        // Explicit manual change to system proxy supersedes any pending restore marker.
        effective.tun_restore_sysproxy = Some(false);
    }

    CoordinatedVergePatch {
        patch: effective,
        coordinated_sysproxy,
    }
}

#[allow(clippy::cognitive_complexity)]
async fn process_pre_sysproxy_flags(update_flags: UpdateFlags, patch: &IVerge) -> Result<()> {
    if update_flags.contains(UpdateFlags::RESTART_CORE) {
        Config::generate().await?;
        CoreManager::global().restart_core().await?;
    }
    if update_flags.contains(UpdateFlags::CLASH_CONFIG) {
        CoreManager::global().update_config_checked().await?;
        handle::Handle::refresh_clash();
    }
    if update_flags.contains(UpdateFlags::LAUNCH) {
        autostart::update_launch().await?;
    }
    if update_flags.contains(UpdateFlags::LANGUAGE)
        && let Some(language) = &patch.language
    {
        clash_verge_i18n::set_locale(language.as_str());
    }
    Ok(())
}

async fn apply_sysproxy_flag() -> Result<()> {
    let manager = CoreManager::global();
    let _lifecycle = manager.lifecycle_lock.lock().await;
    // Turning it off only writes OS state, so it must stay available while the Core is down.
    if Config::verge()
        .await
        .latest_arc()
        .enable_system_proxy
        .unwrap_or_default()
    {
        manager.apply_proxy_after_start().await?;
    } else {
        proxy_control::apply().await?;
        proxy_control::refresh_guard().await?;
    }
    Ok(())
}

#[allow(clippy::cognitive_complexity)]
async fn process_post_sysproxy_flags(update_flags: UpdateFlags, patch: &IVerge) -> Result<()> {
    if update_flags.contains(UpdateFlags::HOTKEY)
        && let Some(hotkeys) = &patch.hotkeys
    {
        hotkey::Hotkey::global().update(hotkeys.to_owned()).await?;
    }
    if update_flags.contains(UpdateFlags::SYSTRAY_MENU) {
        tray::Tray::global().update_menu().await?;
    }
    if update_flags.contains(UpdateFlags::SYSTRAY_ICON) {
        tray::Tray::global()
            .update_icon(&Config::verge().await.latest_arc())
            .await?;
        #[cfg(target_os = "macos")]
        if patch.enable_tray_speed.is_some() {
            tray::Tray::global().update_speed_task(patch.enable_tray_speed.unwrap_or(false));
        }
    }
    if update_flags.contains(UpdateFlags::SYSTRAY_TOOLTIP) {
        tray::Tray::global().update_tooltip().await?;
    }
    if update_flags.contains(UpdateFlags::SYSTRAY_CLICK_BEHAVIOR) {
        tray::Tray::global().update_click_behavior().await?;
    }
    if update_flags.contains(UpdateFlags::LIGHT_WEIGHT) {
        if patch.enable_auto_light_weight_mode.unwrap_or(false) {
            lightweight::enable_auto_light_weight_mode().await;
        } else {
            lightweight::disable_auto_light_weight_mode();
        }
    }
    if update_flags.contains(UpdateFlags::LOG_LEVEL) {
        Logger::global().update_log_level(patch.get_log_level())?;
    }
    if update_flags.contains(UpdateFlags::LOG_FILE) {
        let log_max_size = patch.app_log_max_size.unwrap_or(128);
        let log_max_count = patch.app_log_max_count.unwrap_or(8);
        Logger::global().update_log_config(log_max_size, log_max_count).await?;
    }
    Ok(())
}

/// Apply a patch, then reconcile TUN when its setting changes.
///
/// TUN patches do not always produce a Run State transition, so reconciliation is explicit.
pub async fn patch_verge(patch: &IVerge, not_save_file: bool) -> Result<()> {
    apply_verge_patch(patch, not_save_file).await?;
    if patch.enable_tun_mode.is_some() {
        super::reconcile_tun_availability().await;
    }
    Ok(())
}

/// Apply a patch without post-update reconciliation.
pub(super) async fn apply_verge_patch(patch: &IVerge, not_save_file: bool) -> Result<()> {
    let config_write = Config::lock_config_write().await;
    apply_verge_patch_locked(&config_write, patch, not_save_file).await
}

/// Apply a patch with the shared configuration write lock already held.
/// Callers must pass the guard returned by [`Config::lock_config_write`].
pub(super) async fn apply_verge_patch_locked(
    _config_write: &MutexGuard<'_, ()>,
    patch: &IVerge,
    not_save_file: bool,
) -> Result<()> {
    let verge = Config::verge().await;
    let current_verge = verge.latest_arc();
    let coordinated = resolve_tun_sysproxy_coordination(&current_verge, patch);

    // Hold the claim across side effects so concurrent transactions cannot share this draft.
    let transaction = DraftTransaction::begin(vec![&verge])?;
    verge.edit_draft(|d| d.patch_config(&coordinated.patch));

    let update_flags = determine_update_flags(&coordinated.patch);
    logging!(debug, Type::Setup, "Determined update flags: {:?}", update_flags);
    // A failed patch rolls back to what the user already had; it never invents a value for them.
    process_pre_sysproxy_flags(update_flags, &coordinated.patch).await?;
    if update_flags.contains(UpdateFlags::SYS_PROXY) {
        if coordinated.coordinated_sysproxy {
            if let Err(err) = apply_sysproxy_flag().await {
                logging!(
                    warn,
                    Type::ProxyMode,
                    "Coordinated system proxy update failed after TUN change; reverting system proxy state: {err:#}"
                );
                verge.edit_draft(|d| {
                    d.enable_system_proxy = current_verge.enable_system_proxy;
                    d.tun_restore_sysproxy = current_verge.tun_restore_sysproxy;
                });
            }
        } else {
            apply_sysproxy_flag().await?;
        }
    }
    process_post_sysproxy_flags(update_flags, &coordinated.patch).await?;
    transaction.commit();
    #[cfg(windows)]
    if coordinated.patch.enable_tun_mode.is_some() || coordinated.patch.enable_system_proxy.is_some() {
        sync_browser_webrtc_policy().await;
    }
    announce_verge_change();

    logging_error!(Type::Backup, AutoBackupManager::global().refresh_settings().await);
    if !not_save_file {
        // 分离数据获取和异步调用
        let verge_data = verge.data_arc();
        logging!(debug, Type::Setup, "Saving Verge configuration to file...");
        verge_data.save_file().await?;
    }
    Ok(())
}

fn announce_verge_change() {
    handle::Handle::refresh_verge();
}

#[cfg(windows)]
pub(crate) async fn sync_browser_webrtc_policy() {
    use winreg::{RegKey, enums::HKEY_CURRENT_USER};

    if Config::clash()
        .await
        .latest_arc()
        .0
        .get("x-verge-browser-webrtc")
        .and_then(serde_yaml_ng::Value::as_bool)
        != Some(true)
    {
        return;
    }
    let settings = Config::verge().await.latest_arc();
    let policy = if settings.enable_tun_mode == Some(true) {
        "default_public_interface_only"
    } else {
        "disable_non_proxied_udp"
    };
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    for (path, name) in [
        (r"Software\Policies\Google\Chrome", "WebRtcIPHandling"),
        (r"Software\Policies\Microsoft\Edge", "WebRtcLocalhostIpHandling"),
    ] {
        let result = hkcu.create_subkey(path).and_then(|(key, _)| {
            if key.get_value::<String, _>(name).ok().as_deref() != Some(policy) {
                key.set_value(name, &policy)?;
            }
            Ok(())
        });
        if let Err(err) = result {
            logging!(warn, Type::Config, "Failed to set {name}: {err}");
        }
    }
}

pub async fn fetch_verge_config() -> Result<SharedDraft<IVerge>> {
    let draft = Config::verge().await;
    let data = draft.data_arc();
    Ok(data)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn enabling_tun_disables_active_sysproxy_and_sets_restore_marker() {
        let current = IVerge {
            enable_tun_mode: Some(false),
            enable_system_proxy: Some(true),
            tun_auto_manage_sysproxy: Some(true),
            ..IVerge::default()
        };
        let patch = IVerge {
            enable_tun_mode: Some(true),
            ..IVerge::default()
        };
        let res = resolve_tun_sysproxy_coordination(&current, &patch);
        assert!(res.coordinated_sysproxy);
        assert_eq!(res.patch.enable_system_proxy, Some(false));
        assert_eq!(res.patch.tun_restore_sysproxy, Some(true));
    }

    #[test]
    fn disabling_tun_restores_sysproxy_when_marker_is_set() {
        let current = IVerge {
            enable_tun_mode: Some(true),
            enable_system_proxy: Some(false),
            tun_auto_manage_sysproxy: Some(true),
            tun_restore_sysproxy: Some(true),
            ..IVerge::default()
        };
        let patch = IVerge {
            enable_tun_mode: Some(false),
            ..IVerge::default()
        };
        let res = resolve_tun_sysproxy_coordination(&current, &patch);
        assert!(res.coordinated_sysproxy);
        assert_eq!(res.patch.enable_system_proxy, Some(true));
        assert_eq!(res.patch.tun_restore_sysproxy, Some(false));
    }

    #[test]
    fn enabling_tun_with_sysproxy_off_clears_stale_marker() {
        let current = IVerge {
            enable_tun_mode: Some(false),
            enable_system_proxy: Some(false),
            tun_restore_sysproxy: Some(true),
            ..IVerge::default()
        };
        let patch = IVerge {
            enable_tun_mode: Some(true),
            ..IVerge::default()
        };
        let res = resolve_tun_sysproxy_coordination(&current, &patch);
        assert!(!res.coordinated_sysproxy);
        assert_eq!(res.patch.enable_system_proxy, None);
        assert_eq!(res.patch.tun_restore_sysproxy, Some(false));
    }

    #[test]
    fn disabling_tun_without_marker_does_not_enable_sysproxy() {
        let current = IVerge {
            enable_tun_mode: Some(true),
            enable_system_proxy: Some(false),
            tun_restore_sysproxy: None,
            ..IVerge::default()
        };
        let patch = IVerge {
            enable_tun_mode: Some(false),
            ..IVerge::default()
        };
        let res = resolve_tun_sysproxy_coordination(&current, &patch);
        assert!(!res.coordinated_sysproxy);
        assert_eq!(res.patch.enable_system_proxy, None);
    }

    #[test]
    fn manual_sysproxy_change_clears_pending_restore_marker() {
        let current = IVerge {
            enable_tun_mode: Some(true),
            enable_system_proxy: Some(false),
            tun_restore_sysproxy: Some(true),
            ..IVerge::default()
        };
        let patch = IVerge {
            enable_system_proxy: Some(true),
            ..IVerge::default()
        };
        let res = resolve_tun_sysproxy_coordination(&current, &patch);
        assert!(!res.coordinated_sysproxy);
        assert_eq!(res.patch.enable_system_proxy, Some(true));
        assert_eq!(res.patch.tun_restore_sysproxy, Some(false));
    }

    #[test]
    fn explicit_dual_patch_is_left_untouched() {
        let current = IVerge {
            enable_tun_mode: Some(false),
            enable_system_proxy: Some(true),
            ..IVerge::default()
        };
        let patch = IVerge {
            enable_tun_mode: Some(true),
            enable_system_proxy: Some(true),
            ..IVerge::default()
        };
        let res = resolve_tun_sysproxy_coordination(&current, &patch);
        assert!(!res.coordinated_sysproxy);
        assert_eq!(res.patch.enable_system_proxy, Some(true));
    }

    #[test]
    fn disabled_auto_manage_leaves_sysproxy_alone_and_clears_marker() {
        let current = IVerge {
            enable_tun_mode: Some(false),
            enable_system_proxy: Some(true),
            tun_auto_manage_sysproxy: Some(false),
            tun_restore_sysproxy: Some(true),
            ..IVerge::default()
        };
        let patch = IVerge {
            enable_tun_mode: Some(true),
            ..IVerge::default()
        };
        let res = resolve_tun_sysproxy_coordination(&current, &patch);
        assert!(!res.coordinated_sysproxy);
        assert_eq!(res.patch.enable_system_proxy, None);

        let disable_opt_patch = IVerge {
            tun_auto_manage_sysproxy: Some(false),
            ..IVerge::default()
        };
        let res2 = resolve_tun_sysproxy_coordination(&current, &disable_opt_patch);
        assert_eq!(res2.patch.tun_restore_sysproxy, Some(false));
    }
}
