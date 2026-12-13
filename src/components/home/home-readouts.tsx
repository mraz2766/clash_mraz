import { Box, Typography } from '@mui/material'
import { Activity, ArrowDown, ArrowUp } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { TrafficErrorBoundary } from '@/components/shared/traffic-error-boundary'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useTrafficData } from '@/hooks/use-traffic-data'
import { useVisibility } from '@/hooks/use-visibility'
import parseTraffic from '@/utils/parse-traffic'

const KpiCell = ({
  label,
  value,
  unit,
  hint,
  icon: IconComp,
}: {
  label: string
  value: string | number
  unit: string
  hint: string
  icon: LucideIcon
}) => (
  <Box sx={{ px: 2, py: 1.75, minWidth: 0 }}>
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
        mb: 0.75,
        color: 'var(--md-text-muted)',
      }}
    >
      <IconComp size={13} strokeWidth={1.9} />
      <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
        {label}
      </Typography>
    </Box>
    <Typography
      noWrap
      sx={{
        fontSize: 22,
        fontWeight: 600,
        lineHeight: 1.2,
        letterSpacing: '-0.01em',
        fontVariantNumeric: 'tabular-nums',
        color: 'text.primary',
      }}
    >
      {value}
      <Box
        component="span"
        sx={{
          ml: 0.5,
          fontSize: 12,
          fontWeight: 400,
          letterSpacing: 0,
          color: 'var(--md-text-muted)',
        }}
      >
        {unit}
      </Box>
    </Typography>
    <Typography
      noWrap
      sx={{ mt: 0.25, fontSize: 11, color: 'var(--md-text-muted)' }}
    >
      {hint}
    </Typography>
  </Box>
)

// One instrument panel with three hairline-divided readouts: live download, live upload and traffic since core start.
export const HomeReadouts = () => {
  const text = useDesktopText()
  const pageVisible = useVisibility()
  const {
    response: { data: traffic },
  } = useTrafficData({ enabled: pageVisible })

  const [down, downUnit] = parseTraffic(traffic?.down || 0)
  const [up, upUnit] = parseTraffic(traffic?.up || 0)
  const [total, totalUnit] = parseTraffic(
    (traffic?.upTotal || 0) + (traffic?.downTotal || 0),
  )

  return (
    <TrafficErrorBoundary>
      <Box
        className="home-readouts surface-card"
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'repeat(3, minmax(0, 1fr))',
          },
          '& > * + *': {
            borderLeft: { xs: 0, sm: '1px solid var(--md-outline-soft)' },
            borderTop: { xs: '1px solid var(--md-outline-soft)', sm: 0 },
          },
        }}
      >
        <KpiCell
          label={text('下载速率', 'Download')}
          value={down}
          unit={`${downUnit}/s`}
          hint={text('实时下行吞吐', 'Live downstream')}
          icon={ArrowDown}
        />
        <KpiCell
          label={text('上传速率', 'Upload')}
          value={up}
          unit={`${upUnit}/s`}
          hint={text('实时上行吞吐', 'Live upstream')}
          icon={ArrowUp}
        />
        <KpiCell
          label={text('本次流量', 'This session')}
          value={total}
          unit={totalUnit}
          hint={text('核心本次启动累计', 'Since core start')}
          icon={Activity}
        />
      </Box>
    </TrafficErrorBoundary>
  )
}
