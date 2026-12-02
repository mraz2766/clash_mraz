import {
  Box,
  ButtonBase,
  Grid,
  IconButton,
  Skeleton,
  Tooltip,
  Typography,
} from '@mui/material'
import { Feather, Zap } from 'lucide-react'
import { Suspense, lazy, useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BasePage } from '@/components/base'
import { ClashModeCard } from '@/components/home/clash-mode-card'
import { CurrentProxyCard } from '@/components/home/current-proxy-card'
import {
  DEFAULT_HOME_CARDS,
  type HomeCardsSettings,
} from '@/components/home/home-card-settings'
import { HomeProfileCard } from '@/components/home/home-profile-card'
import { HomeReadouts } from '@/components/home/home-readouts'
import { HomeStatusStrip } from '@/components/home/home-status-strip'
import { RouteInspector } from '@/components/home/route-inspector'
import ProxyControlSwitches from '@/components/shared/proxy-control-switches'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useProfiles } from '@/hooks/use-profiles'
import { useSystemProxyState } from '@/hooks/use-system-proxy-state'
import { useSystemState } from '@/hooks/use-system-state'
import { useVerge } from '@/hooks/use-verge'
import { entry_lightweight_mode } from '@/services/cmds'
import { showNotice } from '@/services/notice-service'
import { usePrivacyProbeStore } from '@/services/privacy-probe-store'

const LazyTestCard = lazy(() =>
  import('@/components/home/test-card').then((module) => ({
    default: module.TestCard,
  })),
)
const LazyIpInfoCard = lazy(() =>
  import('@/components/home/ip-info-card').then((module) => ({
    default: module.IpInfoCard,
  })),
)
const LazyClashInfoCard = lazy(() =>
  import('@/components/home/clash-info-card').then((module) => ({
    default: module.ClashInfoCard,
  })),
)
const LazySystemInfoCard = lazy(() =>
  import('@/components/home/system-info-card').then((module) => ({
    default: module.SystemInfoCard,
  })),
)

// System proxy and TUN sit together horizontally beside the current exit.
const ConnectionToggles = () => {
  const { t } = useTranslation()
  return (
    <>
      <ProxyControlSwitches
        variant="compact"
        label={t('settings.sections.system.toggles.tunMode')}
        onError={(error) => showNotice.error(error)}
      />
      <ProxyControlSwitches
        variant="compact"
        onError={(error) => showNotice.error(error)}
      />
    </>
  )
}

const HomePage = () => {
  const { t } = useTranslation()
  const text = useDesktopText()
  const { verge } = useVerge()
  const { current, mutateProfiles } = useProfiles()
  const { indicator: sysProxyActive } = useSystemProxyState()
  const { isTunModeAvailable } = useSystemState()
  const { status: privacyStatus } = usePrivacyProbeStore()

  const speedTestRef = useRef<(() => void) | null>(null)
  const [speedTesting, setSpeedTesting] = useState(false)
  const [routeInspectorOpen, setRouteInspectorOpen] = useState(false)

  const handleRegisterSpeedTest = useCallback((fn: (() => void) | null) => {
    speedTestRef.current = fn
  }, [])

  const homeCards =
    (verge?.home_cards as HomeCardsSettings | undefined) ?? DEFAULT_HOME_CARDS

  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false)
  const hasDiagnostics =
    homeCards.test ||
    homeCards.ip ||
    homeCards.clashinfo ||
    homeCards.systeminfo

  const tunActive = Boolean(verge?.enable_tun_mode && isTunModeAvailable)
  const mixedPort = verge?.verge_mixed_port ?? 6789
  const modeSummary = tunActive
    ? privacyStatus?.fakeIpEnabled && privacyStatus?.strictTunDns
      ? text('TUN · DoH 0 泄露', 'TUN · Strict DoH')
      : text('TUN 全机接管', 'TUN active')
    : sysProxyActive
      ? text(
          `系统代理 127.0.0.1:${mixedPort}`,
          `Sysproxy 127.0.0.1:${mixedPort}`,
        )
      : text('入口未开启', 'No proxy entry')

  const modeTrailing = (
    <Typography
      component="span"
      sx={{
        display: { xs: 'none', sm: 'inline' },
        fontSize: 12,
        color: 'var(--md-text-muted)',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {modeSummary}
    </Typography>
  )

  const toggles = homeCards.network ? <ConnectionToggles /> : null
  const modeBar = homeCards.mode ? (
    <ClashModeCard variant="underline" trailing={modeTrailing} />
  ) : null
  const readouts = homeCards.traffic ? <HomeReadouts /> : null
  const profileCard = homeCards.profile ? (
    <HomeProfileCard current={current} onProfileUpdated={mutateProfiles} />
  ) : null

  return (
    <BasePage
      title={t('home.page.title')}
      header={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ButtonBase
            onClick={() => setRouteInspectorOpen(true)}
            sx={{
              display: { xs: 'none', sm: 'inline-flex' },
              alignItems: 'center',
              height: 30,
              px: 1.25,
              borderRadius: '8px',
              border: '1px solid var(--md-outline)',
              bgcolor: 'var(--md-surface)',
              color: 'text.secondary',
              fontSize: 12,
              fontWeight: 500,
              transition: 'background-color var(--md-motion-fast)',
              '&:hover': { bgcolor: 'var(--md-hover)', color: 'text.primary' },
            }}
          >
            {text('查出口', 'Route check')}
          </ButtonBase>
          <Tooltip title={t('home.page.tooltips.lightweightMode')}>
            <IconButton
              onClick={async () => await entry_lightweight_mode()}
              size="small"
              aria-label={t('home.page.tooltips.lightweightMode')}
              sx={{
                color: 'var(--md-text-muted)',
                borderRadius: '8px',
                border: '1px solid var(--md-outline)',
                height: 30,
                width: 30,
              }}
            >
              <Feather size={14} strokeWidth={1.8} />
            </IconButton>
          </Tooltip>
          {homeCards.proxy && (
            <ButtonBase
              onClick={() => speedTestRef.current?.()}
              disabled={speedTesting}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.75,
                height: 30,
                px: 1.5,
                borderRadius: '8px',
                bgcolor: 'var(--md-primary)',
                color: 'var(--md-on-primary)',
                fontSize: 12,
                fontWeight: 500,
                transition: 'opacity var(--md-motion-fast)',
                '&:hover': { opacity: 0.9 },
                '&:disabled': { opacity: 0.6 },
              }}
            >
              <Zap size={13} strokeWidth={2} />
              <span>
                {speedTesting
                  ? text('测速中…', 'Testing…')
                  : text('测速', 'Speed test')}
              </span>
            </ButtonBase>
          )}
        </Box>
      }
    >
      <RouteInspector
        open={routeInspectorOpen}
        onOpenChange={setRouteInspectorOpen}
        hideTrigger
      />
      <Box className="home-overview" sx={{ maxWidth: 920, pt: 0.5 }}>
        {homeCards.proxy ? (
          <CurrentProxyCard
            aside={toggles}
            modeBar={modeBar}
            statusStrip={<HomeStatusStrip />}
            profileCard={profileCard}
            onRegisterSpeedTest={handleRegisterSpeedTest}
            onTestingChange={setSpeedTesting}
          >
            {readouts}
          </CurrentProxyCard>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {toggles && (
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-end',
                  gap: 1.25,
                }}
              >
                {toggles}
              </Box>
            )}
            {modeBar}
            {readouts}
            <HomeStatusStrip />
            {profileCard}
          </Box>
        )}

        {hasDiagnostics && (
          <Box sx={{ mt: 1.5 }}>
            <ButtonBase
              className="diagnostics-toggle"
              aria-expanded={diagnosticsOpen}
              aria-controls="home-diagnostics-panel"
              onClick={() => setDiagnosticsOpen(!diagnosticsOpen)}
              sx={{
                fontSize: 12,
                color: 'var(--md-text-muted)',
                borderRadius: 'var(--radius-xs)',
                px: 0.5,
                ml: -0.5,
                '&:hover': { color: 'text.primary' },
              }}
            >
              {diagnosticsOpen
                ? text('收起诊断', 'Hide diagnostics')
                : text('诊断信息', 'Diagnostics')}
            </ButtonBase>
            {diagnosticsOpen && (
              <Grid
                id="home-diagnostics-panel"
                container
                spacing={2}
                columns={12}
                sx={{ mt: 1.5 }}
              >
                {homeCards.test && (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Suspense fallback={<Skeleton height={160} />}>
                      <LazyTestCard />
                    </Suspense>
                  </Grid>
                )}
                {homeCards.ip && (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Suspense fallback={<Skeleton height={160} />}>
                      <LazyIpInfoCard />
                    </Suspense>
                  </Grid>
                )}
                {homeCards.clashinfo && (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Suspense fallback={<Skeleton height={160} />}>
                      <LazyClashInfoCard />
                    </Suspense>
                  </Grid>
                )}
                {homeCards.systeminfo && (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Suspense fallback={<Skeleton height={160} />}>
                      <LazySystemInfoCard />
                    </Suspense>
                  </Grid>
                )}
              </Grid>
            )}
          </Box>
        )}
      </Box>
    </BasePage>
  )
}

export default HomePage
