import { Grid, Skeleton } from '@mui/material'
import { type ComponentType, lazy, Suspense, useState } from 'react'

import { ExitBoard } from '@/components/exit/exit-board'
import { GuardRows } from '@/components/exit/guard-rows'
import {
  DEFAULT_HOME_CARDS,
  type HomeCardsSettings,
} from '@/components/home/home-card-settings'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useVerge } from '@/hooks/use-verge'

const DIAGNOSTICS: [key: string, Card: ComponentType][] = [
  [
    'test',
    lazy(() =>
      import('@/components/home/test-card').then((module) => ({
        default: module.TestCard,
      })),
    ),
  ],
  [
    'ip',
    lazy(() =>
      import('@/components/home/ip-info-card').then((module) => ({
        default: module.IpInfoCard,
      })),
    ),
  ],
  [
    'clashinfo',
    lazy(() =>
      import('@/components/home/clash-info-card').then((module) => ({
        default: module.ClashInfoCard,
      })),
    ),
  ],
  [
    'systeminfo',
    lazy(() =>
      import('@/components/home/system-info-card').then((module) => ({
        default: module.SystemInfoCard,
      })),
    ),
  ],
]

const HomePage = () => {
  const text = useDesktopText()
  const { verge } = useVerge()
  const cards =
    (verge?.home_cards as HomeCardsSettings | undefined) ?? DEFAULT_HOME_CARDS
  const [open, setOpen] = useState(false)

  return (
    <ExitBoard showModes={cards.mode} showToggles={cards.network}>
      <section className="board-rows board-diagnostics">
        <button
          type="button"
          className="diagnostics-toggle text-button"
          aria-expanded={open}
          aria-controls="home-diagnostics-panel"
          onClick={() => setOpen(!open)}
        >
          {open
            ? text('收起诊断', 'Hide diagnostics')
            : text('诊断信息', 'Diagnostics')}
        </button>
        {open && (
          <div id="home-diagnostics-panel">
            <GuardRows />
            <Grid container spacing={3} columns={12} sx={{ mt: 1 }}>
              {DIAGNOSTICS.filter(([key]) => cards[key]).map(([key, Card]) => (
                <Grid key={key} size={{ xs: 12, lg: 6 }}>
                  <Suspense fallback={<Skeleton height={160} />}>
                    <Card />
                  </Suspense>
                </Grid>
              ))}
            </Grid>
          </div>
        )}
      </section>
    </ExitBoard>
  )
}

export default HomePage
