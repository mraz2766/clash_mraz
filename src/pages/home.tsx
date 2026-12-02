import { HistoryEduOutlined } from '@mui/icons-material'
import {
  Box,
  ButtonBase,
  Grid,
  IconButton,
  Skeleton,
  Tooltip,
} from '@mui/material'
import { Suspense, lazy, useState } from 'react'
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
import ProxyControlSwitches from '@/components/shared/proxy-control-switches'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useProfiles } from '@/hooks/use-profiles'
import { useVerge } from '@/hooks/use-verge'
import { entry_lightweight_mode } from '@/services/cmds'
import { showNotice } from '@/services/notice-service'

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

// System proxy and TUN sit together, right-aligned beside the current exit.
const ConnectionToggles = () => {
  const { t } = useTranslation()
  return (
    <>
      <ProxyControlSwitches
        variant="compact"
        onError={(error) => showNotice.error(error)}
      />
      <ProxyControlSwitches
        variant="compact"
        label={t('settings.sections.system.toggles.tunMode')}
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

  const homeCards =
    (verge?.home_cards as HomeCardsSettings | undefined) ?? DEFAULT_HOME_CARDS

  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false)
  const hasDiagnostics =
    homeCards.test ||
    homeCards.ip ||
    homeCards.clashinfo ||
    homeCards.systeminfo

  const toggles = homeCards.network ? <ConnectionToggles /> : null
  const readouts = homeCards.traffic ? (
    <Box sx={{ my: 4 }}>
      <HomeReadouts />
    </Box>
  ) : (
    <Box sx={{ height: 24 }} />
  )

  return (
    <BasePage
      title={t('home.page.title')}
      header={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {homeCards.mode && <ClashModeCard compact />}
          <Tooltip title={t('home.page.tooltips.lightweightMode')}>
            <IconButton
              onClick={async () => await entry_lightweight_mode()}
              size="small"
              sx={{ color: 'var(--md-text-muted)' }}
            >
              <HistoryEduOutlined fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      }
    >
      <Box className="home-overview" sx={{ maxWidth: 760, pt: 1 }}>
        {homeCards.proxy ? (
          <CurrentProxyCard aside={toggles}>{readouts}</CurrentProxyCard>
        ) : (
          <>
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
            {readouts}
          </>
        )}

        {homeCards.profile && (
          <Box sx={{ mt: 4 }}>
            <HomeProfileCard
              current={current}
              onProfileUpdated={mutateProfiles}
            />
          </Box>
        )}

        {hasDiagnostics && (
          <Box sx={{ mt: 1 }}>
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
