use super::CmdResult;
use crate::cmd::StringifyErr as _;
use crate::config::Config;
use crate::core::{proxy_control, sysopt::Sysopt};
use clash_verge_logging::{Type, logging};
use gethostname::gethostname;
use network_interface::NetworkInterface;
use serde::Serialize;
use serde_yaml_ng::{Mapping, Value};
use sysproxy::{Autoproxy, Sysproxy};
use tauri_plugin_clash_verge_sysinfo;

#[tauri::command]
pub async fn get_sys_proxy() -> CmdResult<Mapping> {
    logging!(debug, Type::Network, "异步获取系统代理配置");

    Sysopt::global().wait_idle().await;
    // With no network service there is no proxy configured anywhere, which reads as disabled.
    let sys_proxy = match Sysproxy::get_system_proxy() {
        Err(error) if proxy_control::is_missing_network_service(&error) => Sysproxy::default(),
        other => other.stringify_err()?,
    };
    let Sysproxy {
        ref host,
        ref bypass,
        ref port,
        ref enable,
    } = sys_proxy;

    let mut map = Mapping::new();
    map.insert("enable".into(), (*enable).into());
    map.insert("server".into(), format!("{}:{}", host, port).into());
    map.insert("bypass".into(), bypass.as_str().into());

    logging!(
        debug,
        Type::Network,
        "返回系统代理配置: enable={}, {}:{}",
        sys_proxy.enable,
        sys_proxy.host,
        sys_proxy.port
    );
    Ok(map)
}

#[tauri::command]
pub async fn get_auto_proxy() -> CmdResult<Mapping> {
    Sysopt::global().wait_idle().await;
    let auto_proxy = match Autoproxy::get_auto_proxy() {
        Err(error) if proxy_control::is_missing_network_service(&error) => Autoproxy::default(),
        other => other.stringify_err()?,
    };
    let Autoproxy { ref enable, ref url } = auto_proxy;

    let mut map = Mapping::new();
    map.insert("enable".into(), (*enable).into());
    map.insert("url".into(), url.as_str().into());

    logging!(
        debug,
        Type::Network,
        "返回自动代理配置（缓存）: enable={}, url={}",
        auto_proxy.enable,
        auto_proxy.url
    );
    Ok(map)
}

#[tauri::command]
pub fn get_embedded_server_port() -> CmdResult<u16> {
    crate::utils::server::embedded_server_port().stringify_err()
}

#[tauri::command]
pub fn get_system_hostname() -> String {
    match gethostname().into_string() {
        Ok(name) => name,
        Err(os_string) => {
            let fallback = format!("{os_string:?}");
            fallback.trim_matches('"').to_string()
        }
    }
}

#[tauri::command]
pub fn get_network_interfaces() -> Vec<String> {
    tauri_plugin_clash_verge_sysinfo::list_network_interfaces()
}

#[tauri::command]
pub fn get_network_interfaces_info() -> CmdResult<Vec<NetworkInterface>> {
    use network_interface::{NetworkInterface, NetworkInterfaceConfig as _};

    let names = get_network_interfaces();
    let interfaces = NetworkInterface::show().stringify_err()?;

    let mut result = Vec::new();

    for interface in interfaces {
        if names.contains(&interface.name) {
            result.push(interface);
        }
    }

    Ok(result)
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PrivacyGuardStatus {
    pub tun_active: bool,
    pub sysproxy_active: bool,
    pub dns_override_enabled: bool,
    pub fake_ip_enabled: bool,
    pub strict_tun_dns: bool,
    pub proxy_nameservers_only: bool,
    pub direct_doh_enabled: bool,
    pub webrtc_guard_enabled: bool,
    pub chrome_webrtc_policy: Option<String>,
    pub edge_webrtc_policy: Option<String>,
    pub webrtc_policy_aligned: bool,
    pub rule_count: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DnsProbeResult {
    pub resolvers: Vec<std::net::IpAddr>,
    pub ok: bool,
    pub ip: Option<String>,
    pub country: Option<String>,
    pub country_code: Option<String>,
    pub isp: Option<String>,
    pub is_mainland_cn: bool,
    pub detail: String,
}

fn is_domestic_nameserver(entry: &str) -> bool {
    let lower = entry.trim().to_ascii_lowercase();
    let host_part = lower.split('#').next().unwrap_or(lower.as_str());
    [
        "223.5.5.5",
        "223.6.6.6",
        "119.29.29.29",
        "114.114.114.114",
        "1.12.12.12",
        "180.76.76.76",
        "dns.alidns.com",
        "doh.pub",
        "dns.pub",
        "system",
    ]
    .iter()
    .any(|needle| host_part.contains(needle))
}

#[cfg(windows)]
fn read_browser_webrtc_policies() -> (Option<String>, Option<String>) {
    use winreg::{RegKey, enums::HKEY_CURRENT_USER};

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let read_val = |subkey: &str, name: &str| -> Option<String> {
        hkcu.open_subkey(subkey)
            .ok()
            .and_then(|key| key.get_value::<String, _>(name).ok())
    };
    (
        read_val(r"Software\Policies\Google\Chrome", "WebRtcIPHandling"),
        read_val(r"Software\Policies\Microsoft\Edge", "WebRtcLocalhostIpHandling"),
    )
}

#[cfg(not(windows))]
const fn read_browser_webrtc_policies() -> (Option<String>, Option<String>) {
    (None, None)
}

#[tauri::command]
pub async fn get_privacy_guard_status() -> CmdResult<PrivacyGuardStatus> {
    let verge = Config::verge().await.latest_arc();
    let clash = Config::clash().await.latest_arc();
    let runtime = Config::runtime().await.latest_arc();
    let tun_capable = crate::core::runstate::RUN_STATE.state().tun_capable();

    let tun_active = verge.enable_tun_mode == Some(true) && tun_capable;
    let sysproxy_active = verge.enable_system_proxy == Some(true);
    let dns_override_enabled = verge.enable_dns_settings == Some(true);

    let active_map = runtime.config.as_ref().unwrap_or(&clash.0);
    let dns_map = active_map.get("dns").and_then(Value::as_mapping);

    let dns_enabled = dns_map
        .and_then(|m| m.get("enable"))
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let fake_ip_enabled = dns_enabled
        && dns_map
            .and_then(|m| m.get("enhanced-mode"))
            .and_then(Value::as_str)
            .is_some_and(|mode| mode.eq_ignore_ascii_case("fake-ip"));

    let proxy_nameservers_only = dns_map
        .and_then(|m| m.get("nameserver"))
        .and_then(Value::as_sequence)
        .is_some_and(|seq| {
            !seq.is_empty()
                && seq
                    .iter()
                    .filter_map(Value::as_str)
                    .all(|ns| !is_domestic_nameserver(ns))
        });

    let direct_doh_enabled = dns_map
        .and_then(|m| m.get("direct-nameserver"))
        .and_then(Value::as_sequence)
        .is_some_and(|seq| {
            seq.iter().filter_map(Value::as_str).any(|ns| {
                let lower = ns.trim().to_ascii_lowercase();
                lower.starts_with("https://") || lower.starts_with("tls://")
            })
        });

    let tun_map = active_map.get("tun").and_then(Value::as_mapping);
    let strict_tun_dns = tun_active
        && tun_map
            .and_then(|m| m.get("strict-route"))
            .and_then(Value::as_bool)
            .unwrap_or(false)
        && tun_map
            .and_then(|m| m.get("dns-hijack"))
            .and_then(Value::as_sequence)
            .is_some_and(|seq| !seq.is_empty());

    let webrtc_guard_enabled = clash
        .0
        .get("x-verge-browser-webrtc")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let (chrome_webrtc_policy, edge_webrtc_policy) = read_browser_webrtc_policies();

    let expected_policy = if tun_active {
        "default_public_interface_only"
    } else {
        "disable_non_proxied_udp"
    };
    let webrtc_policy_aligned = if cfg!(windows) {
        webrtc_guard_enabled
            && chrome_webrtc_policy.as_deref() == Some(expected_policy)
            && edge_webrtc_policy.as_deref() == Some(expected_policy)
    } else {
        webrtc_guard_enabled
    };

    let rule_count = active_map.get("rules").and_then(Value::as_sequence).map_or(0, Vec::len);

    Ok(PrivacyGuardStatus {
        tun_active,
        sysproxy_active,
        dns_override_enabled,
        fake_ip_enabled,
        strict_tun_dns,
        proxy_nameservers_only,
        direct_doh_enabled,
        webrtc_guard_enabled,
        chrome_webrtc_policy,
        edge_webrtc_policy,
        webrtc_policy_aligned,
        rule_count,
    })
}

async fn fetch_probe_json(client: &reqwest::Client, url: &str) -> Result<serde_json::Value, String> {
    let resp = client.get(url).send().await.map_err(|e| format!("探测请求失败: {e}"))?;
    let resp = resp.error_for_status().map_err(|e| e.to_string())?;
    let body = resp.text().await.map_err(|e| format!("读取响应失败: {e}"))?;
    serde_json::from_str(&body).map_err(|e| format!("解析响应失败: {e}"))
}

fn build_probe_result(parsed: &serde_json::Value, is_fallback: bool) -> DnsProbeResult {
    let ip = parsed
        .get("ip")
        .and_then(serde_json::Value::as_str)
        .and_then(|ip| ip.parse::<std::net::IpAddr>().ok())
        .map(|ip| ip.to_string());
    let country = parsed
        .get("country_name")
        .or_else(|| parsed.get("country"))
        .and_then(serde_json::Value::as_str)
        .map(str::to_owned);
    let country_code = parsed
        .get("country_code")
        .and_then(serde_json::Value::as_str)
        .map(str::to_owned);
    let isp = parsed
        .get("isp_name")
        .or_else(|| parsed.get("isp"))
        .or_else(|| parsed.get("organization"))
        .and_then(serde_json::Value::as_str)
        .map(str::to_owned);
    let is_mainland_cn = country_code
        .as_deref()
        .is_some_and(|code| code.eq_ignore_ascii_case("CN"));

    let summary_loc = country
        .as_deref()
        .or(country_code.as_deref())
        .or(ip.as_deref())
        .unwrap_or("未知地区");
    let detail = if is_mainland_cn {
        format!("检测到境内出口 ({summary_loc})")
    } else if is_fallback {
        format!("出口 IP · {summary_loc} (备用源)")
    } else {
        format!("出口 IP · {summary_loc}")
    };

    DnsProbeResult {
        resolvers: Vec::new(),
        ok: ip.is_some(),
        ip,
        country,
        country_code,
        isp,
        is_mainland_cn,
        detail,
    }
}

fn observed_resolvers(data: &serde_json::Value, session: &str) -> Vec<std::net::IpAddr> {
    if data["session"].as_str() != Some(session) {
        return Vec::new();
    }
    data["ip"]
        .as_object()
        .into_iter()
        .flatten()
        .filter(|(_, hits)| hits.as_u64().is_some_and(|count| count > 0))
        .filter_map(|(ip, _)| ip.parse().ok())
        .collect()
}

// Sample the same route as the exit request. Never bypass the user's proxy to test DNS.
async fn sample_resolvers(client: &reqwest::Client) -> Vec<std::net::IpAddr> {
    let mut bytes = [0u8; 20];
    if getrandom::fill(&mut bytes).is_err() {
        return Vec::new();
    };
    let session: String = bytes.iter().map(|byte| format!("{byte:02x}")).collect();
    let url = format!("https://{session}-1.ipleak.net/dnsdetection/");
    match fetch_probe_json(client, &url).await {
        Ok(data) => observed_resolvers(&data, &session),
        Err(_) => Vec::new(),
    }
}

#[tauri::command]
pub async fn probe_dns_leak() -> CmdResult<DnsProbeResult> {
    let verge = Config::verge().await.latest_arc();
    let tun_capable = crate::core::runstate::RUN_STATE.state().tun_capable();
    let tun_active = verge.enable_tun_mode == Some(true) && tun_capable;
    let sysproxy_active = verge.enable_system_proxy == Some(true);

    let mut builder = reqwest::Client::builder()
        .use_rustls_tls()
        .timeout(std::time::Duration::from_secs(6));
    if !tun_active && sysproxy_active {
        let port = crate::config::MixedPort::effective().await;
        if let Ok(proxy) = reqwest::Proxy::all(format!("http://127.0.0.1:{port}")) {
            builder = builder.proxy(proxy);
        }
    }
    let client = builder.build().stringify_err()?;

    let exit = async {
        for (url, fallback) in [("https://ipleak.net/json/", false), ("https://api.ip.sb/geoip", true)] {
            if let Ok(parsed) = fetch_probe_json(&client, url).await {
                let result = build_probe_result(&parsed, fallback);
                if result.ok {
                    return result;
                }
            }
        }
        build_probe_result(&serde_json::Value::Null, false)
    };
    let (mut result, resolvers) = tokio::join!(exit, sample_resolvers(&client));
    result.resolvers = resolvers;
    if !result.ok {
        result.detail = "未获取到出口 IP".to_owned();
    }
    Ok(result)
}

#[cfg(test)]
mod privacy_tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn resolver_evidence_is_session_scoped_and_independent_of_exit() {
        let data = json!({"session":"abc", "ip":{"192.0.2.1":2,"bad":1,"::1":0}});
        assert!(observed_resolvers(&data, "other").is_empty());
        assert_eq!(
            observed_resolvers(&data, "abc"),
            vec!["192.0.2.1".parse::<std::net::IpAddr>().unwrap()]
        );
        let exit = build_probe_result(&json!({"ip":"192.0.2.1","country_code":"JP"}), false);
        assert!(exit.resolvers.is_empty());
        assert!(!exit.detail.contains("泄露"));
        assert!(!build_probe_result(&json!({"ip":"invalid"}), true).ok);
    }
}
