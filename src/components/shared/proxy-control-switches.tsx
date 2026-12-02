import {
  DeleteForeverRounded,
  PauseCircleOutlineRounded,
  PlayCircleOutlineRounded,
  PublicRounded,
  SettingsRounded,
  ShieldRounded,
  WarningRounded,
} from '@mui/icons-material'
import { Box, Typography } from '@mui/material'
import { useLockFn } from 'ahooks'
import React, { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { DialogRef, Switch, TooltipIcon } from '@/components/base'
import { SysproxyViewer } from '@/components/setting/mods/sysproxy-viewer'
import { TunViewer } from '@/components/setting/mods/tun-viewer'
import { useServiceUninstaller } from '@/hooks/use-service-uninstaller'
import { useSystemProxyState } from '@/hooks/use-system-proxy-state'
import { useSystemState } from '@/hooks/use-system-state'
import { useVerge } from '@/hooks/use-verge'
import { showNotice } from '@/services/notice-service'
import { requestService } from '@/services/service-request'

interface ProxySwitchProps {
  category?: 'network'
  label?: string
  onError?: (err: Error) => void
  noRightPadding?: boolean
  variant?: 'row' | 'card' | 'compact'
}

interface SwitchRowProps {
  label: string
  subtitle?: string
  semanticIcon?: React.ReactNode
  active: boolean
  disabled?: boolean
  infoTitle: string
  onInfoClick?: () => void
  extraIcons?: React.ReactNode
  /** Return false to roll back without reporting an error. */
  onToggle: (value: boolean) => Promise<boolean | void>
  onError?: (err: Error) => void
  highlight?: boolean
  /** Compact variant: render the subtitle as a warning. */
  warn?: boolean
  variant?: 'row' | 'card' | 'compact'
}

/**
 * 抽取的子组件：统一的开关 UI
 * active = 真实状态OS/配置 乐观更新
 */
const SwitchRow = ({
  label,
  subtitle,
  semanticIcon,
  active,
  disabled,
  infoTitle,
  onInfoClick,
  extraIcons,
  onToggle,
  onError,
  highlight,
  warn,
  variant = 'row',
}: SwitchRowProps) => {
  const [checked, setChecked] = useState(active)
  const pendingRef = useRef(false)

  if (pendingRef.current) {
    if (active === checked) pendingRef.current = false
  } else if (checked !== active) {
    setChecked(active)
  }

  const handleChange = (_: React.ChangeEvent, value: boolean) => {
    pendingRef.current = true
    setChecked(value)
    onToggle(value)
      .then((applied) => {
        if (applied === false) setChecked(active)
      })
      .catch((err: any) => {
        setChecked(active)
        onError?.(err)
      })
      .finally(() => {
        pendingRef.current = false
      })
  }

  if (variant === 'compact') {
    // Right-aligned label over a muted status line; the label opens settings.
    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: 1.25,
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <Box
          component="button"
          type="button"
          title={infoTitle}
          onClick={onInfoClick}
          sx={{
            all: 'unset',
            cursor: 'pointer',
            textAlign: 'right',
            minWidth: 0,
            '&:hover .switch-label': { color: 'text.primary' },
            '&:focus-visible': {
              outline: '2px solid var(--md-primary)',
              outlineOffset: 2,
              borderRadius: 'var(--radius-xs)',
            },
          }}
        >
          <Typography
            className="switch-label"
            noWrap
            sx={{ fontSize: 13, lineHeight: 1.35, color: 'text.secondary' }}
          >
            {label}
          </Typography>
          {subtitle && (
            <Typography
              noWrap
              sx={{
                fontSize: 11,
                lineHeight: 1.35,
                color: warn ? 'warning.main' : 'var(--md-text-muted)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {subtitle}
            </Typography>
          )}
        </Box>
        <Switch disabled={disabled} checked={checked} onChange={handleChange} />
      </Box>
    )
  }

  if (variant === 'card') {
    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          px: 2.5,
          py: 2,
          borderRadius: 'var(--radius-card)',
          backgroundColor: 'var(--surface-card-bg)',
          backgroundImage: 'var(--surface-card-highlight)',
          border: active
            ? '1px solid var(--md-primary-container)'
            : '1px solid var(--surface-card-border)',
          boxShadow: 'var(--surface-card-shadow)',
          opacity: disabled ? 0.65 : 1,
          transition:
            'border-color var(--md-motion), box-shadow var(--md-motion), opacity var(--md-motion)',
        }}
      >
        <Box
          sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}
        >
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: '14px',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: active
                ? 'var(--md-primary-container)'
                : 'var(--md-surface-subtle)',
              color: active ? 'var(--md-primary)' : 'var(--md-text-muted)',
              transition:
                'background-color var(--md-motion), color var(--md-motion)',
              '& .MuiSvgIcon-root': { fontSize: 21 },
            }}
          >
            {semanticIcon}
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography
              variant="subtitle1"
              noWrap
              sx={{ fontWeight: 600, fontSize: 15, lineHeight: 1.3 }}
            >
              {label}
            </Typography>
            {subtitle && (
              <Typography
                variant="caption"
                noWrap
                sx={{
                  display: 'block',
                  mt: 0.25,
                  fontSize: 12,
                  color: active
                    ? 'var(--md-primary)'
                    : 'var(--md-text-secondary)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {subtitle}
              </Typography>
            )}
          </Box>
        </Box>

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
            flexShrink: 0,
          }}
        >
          {extraIcons}
          <TooltipIcon
            title={infoTitle}
            icon={SettingsRounded}
            onClick={onInfoClick}
            sx={{ color: 'text.secondary' }}
          />
          <Switch
            edge="end"
            disabled={disabled}
            checked={checked}
            onChange={handleChange}
          />
        </Box>
      </Box>
    )
  }

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        p: 1,
        pr: 2,
        borderRadius: 1.5,
        bgcolor: highlight ? 'var(--md-surface-subtle)' : 'transparent',
        opacity: disabled ? 0.6 : 1,
        transition: 'background-color var(--md-motion)',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        {active ? (
          <PlayCircleOutlineRounded sx={{ color: 'success.main', mr: 1 }} />
        ) : (
          <PauseCircleOutlineRounded sx={{ color: 'text.disabled', mr: 1 }} />
        )}
        <Typography
          variant="subtitle1"
          sx={{ fontWeight: 500, fontSize: '14px' }}
        >
          {label}
        </Typography>
        <TooltipIcon
          title={infoTitle}
          icon={SettingsRounded}
          onClick={onInfoClick}
          sx={{ ml: 1 }}
        />
        {extraIcons}
      </Box>

      <Switch
        edge="end"
        disabled={disabled}
        checked={checked}
        onChange={handleChange}
      />
    </Box>
  )
}

const ProxyControlSwitches = ({
  label,
  onError,
  noRightPadding = false,
  variant = 'row',
}: ProxySwitchProps) => {
  const { t, i18n } = useTranslation()
  const isZh = (i18n?.resolvedLanguage ?? i18n?.language ?? 'zh').startsWith(
    'zh',
  )
  const { verge, mutateVerge, patchVerge } = useVerge()
  const { uninstallServiceAndStartSidecar } = useServiceUninstaller()
  const {
    indicator: systemProxyIndicator,
    toggleSystemProxy,
    invalidateProxyState,
  } = useSystemProxyState()
  const { runState, isTunModeAvailable } = useSystemState()
  // Offer to uninstall only a service that is actually there and working.
  const isServiceInstallReady = runState.serviceUsable

  const sysproxyRef = useRef<DialogRef>(null)
  const tunRef = useRef<DialogRef>(null)

  const { enable_tun_mode, enable_proxy_guard, verge_mixed_port } = verge ?? {}
  const mixedPort = verge_mixed_port ?? 6789

  // Cached Run State may still say NotRunning during startup. The backend waits
  // for initial startup and validates live readiness before enabling the proxy.

  const handleTunToggle = async (value: boolean) => {
    if (value && !isTunModeAvailable) {
      requestService({
        reason: 'tunNeedsService',
        restore: { enable_tun_mode: value },
      })
      return false
    }
    mutateVerge({ ...verge, enable_tun_mode: value }, false)
    await patchVerge({ enable_tun_mode: value })
    void invalidateProxyState?.()
  }

  const onUninstallService = useLockFn(async () => {
    try {
      await uninstallServiceAndStartSidecar()
    } catch (err) {
      showNotice.error(err)
    }
  })

  const isSystemProxyMode =
    label === t('settings.sections.system.toggles.systemProxy') || !label
  const isTunMode = label === t('settings.sections.system.toggles.tunMode')
  const tunActive = Boolean(enable_tun_mode && isTunModeAvailable)

  const sysproxySubtitle = systemProxyIndicator
    ? isZh
      ? `127.0.0.1:${mixedPort}${enable_proxy_guard ? ' · 守护中' : ''}`
      : `127.0.0.1:${mixedPort}${enable_proxy_guard ? ' · Guarded' : ''}`
    : isZh
      ? '日常代理未开启'
      : 'Standby'

  const tunSubtitle =
    variant === 'compact'
      ? !isTunModeAvailable
        ? isZh
          ? '需要安装服务'
          : 'Service required'
        : tunActive
          ? isZh
            ? '已接管全部流量'
            : 'Capturing all traffic'
          : isZh
            ? '接管全部流量'
            : 'Capture all traffic'
      : tunActive
        ? isZh
          ? 'Wintun mixed · 接管全系统'
          : 'Wintun mixed · Active'
        : isZh
          ? '未开启 · 适合高兼容流量'
          : 'Standby'

  return (
    <Box
      sx={{
        width: '100%',
        pr: variant !== 'row' || noRightPadding ? 0 : 2,
      }}
    >
      {isSystemProxyMode && (
        <SwitchRow
          label={t('settings.sections.proxyControl.fields.systemProxy')}
          subtitle={sysproxySubtitle}
          semanticIcon={<PublicRounded />}
          active={systemProxyIndicator}
          infoTitle={t('settings.sections.proxyControl.tooltips.systemProxy')}
          onInfoClick={() => sysproxyRef.current?.open()}
          onToggle={toggleSystemProxy}
          onError={onError}
          highlight={systemProxyIndicator}
          variant={variant}
        />
      )}

      {isTunMode && (
        <SwitchRow
          label={t('settings.sections.proxyControl.fields.tunMode')}
          subtitle={tunSubtitle}
          semanticIcon={<ShieldRounded />}
          active={tunActive}
          infoTitle={t('settings.sections.proxyControl.tooltips.tunMode')}
          onInfoClick={() => tunRef.current?.open()}
          onToggle={handleTunToggle}
          onError={onError}
          highlight={tunActive}
          warn={!isTunModeAvailable}
          variant={variant}
          extraIcons={
            <>
              {!isTunModeAvailable && (
                <TooltipIcon
                  title={t(
                    'settings.sections.proxyControl.tooltips.tunUnavailable',
                  )}
                  icon={WarningRounded}
                  sx={{ color: 'warning.main', ml: 0.5 }}
                />
              )}
              {isServiceInstallReady && variant === 'row' && (
                <TooltipIcon
                  title={t(
                    'settings.sections.proxyControl.actions.uninstallService',
                  )}
                  icon={DeleteForeverRounded}
                  color="secondary"
                  onClick={onUninstallService}
                  sx={{ ml: 1 }}
                />
              )}
            </>
          }
        />
      )}

      <SysproxyViewer ref={sysproxyRef} />
      <TunViewer ref={tunRef} />
    </Box>
  )
}

export default ProxyControlSwitches
