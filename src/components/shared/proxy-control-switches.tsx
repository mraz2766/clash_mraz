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
import { useToggleTun } from '@/hooks/use-toggle-tun'
import { useVerge } from '@/hooks/use-verge'
import { showNotice } from '@/services/notice-service'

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
    // Label and state on the left open the settings, the knob switches.
    return (
      <div className="home-toggle" data-disabled={disabled || undefined}>
        <button type="button" title={infoTitle} onClick={onInfoClick}>
          <b>{label}</b>
          <span data-warn={warn || undefined}>{subtitle}</span>
        </button>
        <Switch
          disabled={disabled}
          checked={checked}
          onChange={handleChange}
          slotProps={{ input: { 'aria-label': label } }}
        />
      </div>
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
  const { verge } = useVerge()
  const { uninstallServiceAndStartSidecar } = useServiceUninstaller()
  const { indicator: systemProxyIndicator, toggleSystemProxy } =
    useSystemProxyState()
  const { runState, isTunModeAvailable } = useSystemState()
  // Offer to uninstall only a service that is actually there and working.
  const isServiceInstallReady = runState.serviceUsable

  const sysproxyRef = useRef<DialogRef>(null)
  const tunRef = useRef<DialogRef>(null)

  const { enable_tun_mode, proxy_host, verge_mixed_port } = verge ?? {}
  const mixedPort = verge_mixed_port ?? 6789

  // Cached Run State may still say NotRunning during startup. The backend waits
  // for initial startup and validates live readiness before enabling the proxy.

  const toggleTun = useToggleTun()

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

  const text = (zh: string, en: string) => (isZh ? zh : en)
  const off = text('已关闭', 'Off')
  const sysproxySubtitle = systemProxyIndicator
    ? `${proxy_host || '127.0.0.1'}:${mixedPort}`
    : off
  const tunSubtitle = !isTunModeAvailable
    ? text('需要安装服务', 'Needs the service')
    : tunActive
      ? text('全部应用', 'All apps')
      : off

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
          onToggle={toggleTun}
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
