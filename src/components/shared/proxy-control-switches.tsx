import { Box, Typography } from '@mui/material'
import { useLockFn } from 'ahooks'
import {
  AlertTriangle,
  PauseCircle,
  PlayCircle,
  Settings,
  Trash2,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { type DialogRef, Switch, TooltipIcon } from '@/components/base'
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
  variant?: 'row' | 'compact'
}

interface SwitchRowProps {
  label: string
  subtitle?: string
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
  variant?: 'row' | 'compact'
}

/**
 * 抽取的子组件：统一的开关 UI
 * active = 真实状态OS/配置 乐观更新
 */
const SwitchRow = ({
  label,
  subtitle,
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
    // Compact bordered toggle used side by side on the home header.
    return (
      <Box
        className="surface-card"
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          minWidth: 172,
          px: 1.5,
          py: 0.85,
          borderRadius: 'var(--radius-card)',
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
            textAlign: 'left',
            minWidth: 0,
            '&:hover .switch-label': { color: 'text.primary' },
            '&:focus-visible': {
              outline: '2px solid var(--accent-blue)',
              outlineOffset: 2,
              borderRadius: 'var(--radius-xs)',
            },
          }}
        >
          <Typography
            className="switch-label"
            noWrap
            sx={{
              fontSize: 12.5,
              fontWeight: 500,
              lineHeight: 1.3,
              color: 'text.primary',
            }}
          >
            {label}
          </Typography>
          {subtitle && (
            <Typography
              noWrap
              sx={{
                fontSize: 11,
                lineHeight: 1.3,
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
          <PlayCircle
            size={18}
            strokeWidth={1.9}
            style={{ color: 'var(--accent-green)', marginRight: 8 }}
          />
        ) : (
          <PauseCircle
            size={18}
            strokeWidth={1.9}
            style={{ color: 'var(--md-text-muted)', marginRight: 8 }}
          />
        )}
        <Typography
          variant="subtitle1"
          sx={{ fontWeight: 500, fontSize: '14px' }}
        >
          {label}
        </Typography>
        <TooltipIcon
          title={infoTitle}
          icon={Settings}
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
        width: variant === 'compact' ? 'auto' : '100%',
        pr: variant !== 'row' || noRightPadding ? 0 : 2,
      }}
    >
      {isSystemProxyMode && (
        <SwitchRow
          label={t('settings.sections.proxyControl.fields.systemProxy')}
          subtitle={sysproxySubtitle}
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
                  icon={AlertTriangle}
                  sx={{ color: 'warning.main', ml: 0.5 }}
                />
              )}
              {isServiceInstallReady && variant === 'row' && (
                <TooltipIcon
                  title={t(
                    'settings.sections.proxyControl.actions.uninstallService',
                  )}
                  icon={Trash2}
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
