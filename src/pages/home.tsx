import {
  Button,
  ButtonBase,
  Grid,
  IconButton,
  Skeleton,
  Tooltip,
} from '@mui/material'
import { Feather, Zap } from 'lucide-react'
import { Suspense, lazy, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BasePage } from '@/components/base'
import { ClashModeCard } from '@/components/home/clash-mode-card'
import { ExitHeader } from '@/components/home/exit-header'
import {
  DEFAULT_HOME_CARDS,
  type HomeCardsSettings,
} from '@/components/home/home-card-settings'
import { HomeGuard } from '@/components/home/home-guard'
import { HomeKpis } from '@/components/home/home-kpis'
import { HomeNodes } from '@/components/home/home-nodes'
import { HomeProfileCard } from '@/components/home/home-profile-card'
import { RouteInspector } from '@/components/home/route-inspector'
import {
  type CurrentExit,
  useCurrentExit,
} from '@/components/home/use-current-exit'
import ProxyControlSwitches from '@/components/shared/proxy-control-switches'
import { useDesktopText } from '@/hooks/use-desktop-text'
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

const HomeView = ({
  cards,
  exit,
}: {
  cards: HomeCardsSettings
  exit: CurrentExit | null
}) => {
  const { t } = useTranslation()
  const text = useDesktopText()
  const [inspecting, setInspecting] = useState(false)
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false)
  const hasDiagnostics =
    cards.test || cards.ip || cards.clashinfo || cards.systeminfo
  const toggles = cards.network ? <ConnectionToggles /> : null

  return (
    <BasePage>
      <RouteInspector open={inspecting} onClose={() => setInspecting(false)} />
      <div className="home-overview">
        {exit ? (
          <ExitHeader exit={exit} toggles={toggles} />
        ) : (
          toggles && <div className="exit-toggles">{toggles}</div>
        )}
        <div className="home-controls">
          {cards.mode && <ClashModeCard />}
          <span className="home-controls__space" />
          <Tooltip title={t('home.page.tooltips.lightweightMode')}>
            <IconButton
              aria-label={t('home.page.tooltips.lightweightMode')}
              onClick={() => void entry_lightweight_mode()}
            >
              <Feather size={16} strokeWidth={1.9} />
            </IconButton>
          </Tooltip>
          <Button variant="outlined" onClick={() => setInspecting(true)}>
            {text('查出口', 'Route check')}
          </Button>
          {exit && (
            <Button
              variant="contained"
              startIcon={<Zap size={14} strokeWidth={2.2} />}
              disabled={exit.testing || exit.isDirectMode}
              onClick={() => void exit.testGroup()}
            >
              {exit.testing
                ? text('测速中', 'Testing')
                : text('测速', 'Speed test')}
            </Button>
          )}
        </div>
        {cards.traffic && <HomeKpis exit={exit} />}
        <div className="home-columns">
          {exit && <HomeNodes exit={exit} />}
          <HomeGuard />
        </div>
        {cards.profile && <HomeProfileCard />}

        {hasDiagnostics && (
          <div className="home-diagnostics">
            <ButtonBase
              className="diagnostics-toggle text-link"
              aria-expanded={diagnosticsOpen}
              aria-controls="home-diagnostics-panel"
              onClick={() => setDiagnosticsOpen(!diagnosticsOpen)}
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
                {cards.test && (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Suspense fallback={<Skeleton height={160} />}>
                      <LazyTestCard />
                    </Suspense>
                  </Grid>
                )}
                {cards.ip && (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Suspense fallback={<Skeleton height={160} />}>
                      <LazyIpInfoCard />
                    </Suspense>
                  </Grid>
                )}
                {cards.clashinfo && (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Suspense fallback={<Skeleton height={160} />}>
                      <LazyClashInfoCard />
                    </Suspense>
                  </Grid>
                )}
                {cards.systeminfo && (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Suspense fallback={<Skeleton height={160} />}>
                      <LazySystemInfoCard />
                    </Suspense>
                  </Grid>
                )}
              </Grid>
            )}
          </div>
        )}
      </div>
    </BasePage>
  )
}

const HomeWithExit = ({ cards }: { cards: HomeCardsSettings }) => (
  <HomeView cards={cards} exit={useCurrentExit()} />
)

const HomePage = () => {
  const { verge } = useVerge()
  const cards =
    (verge?.home_cards as HomeCardsSettings | undefined) ?? DEFAULT_HOME_CARDS
  // The exit also drives the startup tests, so it only runs when it is shown.
  return cards.proxy ? (
    <HomeWithExit cards={cards} />
  ) : (
    <HomeView cards={cards} exit={null} />
  )
}

export default HomePage
