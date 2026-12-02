import { Box } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'

import { LightweightTrafficErrorBoundary } from '@/components/shared/traffic-error-boundary'
import { useMemoryData } from '@/hooks/use-memory-data'
import { useTrafficData } from '@/hooks/use-traffic-data'
import { useVerge } from '@/hooks/use-verge'
import { useVisibility } from '@/hooks/use-visibility'
import parseTraffic from '@/utils/parse-traffic'

// Quiet sidebar footer: plain muted readouts, no icons or colour.
export const LayoutTraffic = () => {
  const { t } = useTranslation()
  const { verge } = useVerge()

  const location = useLocation()
  // Home already shows live speed in its own readout row.
  const hiddenOnHome = location.pathname === '/'
  const displayMemory = verge?.enable_memory_usage ?? true

  const pageVisible = useVisibility()
  const active = pageVisible && !hiddenOnHome

  const {
    response: { data: traffic },
  } = useTrafficData({ enabled: active })
  const {
    response: { data: memory },
  } = useMemoryData({ enabled: displayMemory && active })

  if (hiddenOnHome) return null

  const [up, upUnit] = parseTraffic(traffic?.up || 0)
  const [down, downUnit] = parseTraffic(traffic?.down || 0)
  const [inuse, inuseUnit] = parseTraffic(memory?.inuse || 0)

  const row = {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 1,
    whiteSpace: 'nowrap',
  } as const

  return (
    <LightweightTrafficErrorBoundary>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 0.25,
          fontSize: 12,
          color: 'var(--md-text-muted)',
          fontVariantNumeric: 'tabular-nums',
          userSelect: 'none',
        }}
      >
        <Box
          sx={row}
          title={t('home.components.traffic.metrics.downloadSpeed')}
        >
          <span>↓</span>
          <span>
            {down} {downUnit}/s
          </span>
        </Box>
        <Box sx={row} title={t('home.components.traffic.metrics.uploadSpeed')}>
          <span>↑</span>
          <span>
            {up} {upUnit}/s
          </span>
        </Box>
        {displayMemory && (
          <Box
            sx={row}
            title={t('home.components.traffic.metrics.memoryUsage')}
          >
            <span>{t('home.components.traffic.metrics.memoryUsage')}</span>
            <span>
              {inuse} {inuseUnit}
            </span>
          </Box>
        )}
      </Box>
    </LightweightTrafficErrorBoundary>
  )
}
