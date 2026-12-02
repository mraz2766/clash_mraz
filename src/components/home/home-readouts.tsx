import { Box, Typography } from '@mui/material'
import { Activity, ArrowDown, ArrowUp } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { TrafficErrorBoundary } from '@/components/shared/traffic-error-boundary'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useTrafficData } from '@/hooks/use-traffic-data'
import { useVisibility } from '@/hooks/use-visibility'
import parseTraffic from '@/utils/parse-traffic'

const KpiCard = ({
  label,
  value,
  unit,
  hint,
  icon: IconComp,
  tintClass,
  iconBg,
  iconColor,
}: {
  label: string
  value: string | number
  unit: string
  hint: string
  icon: LucideIcon
  tintClass: string
  iconBg: string
  iconColor: string
}) => (
  <Box className={`surface-card ${tintClass}`} sx={{ p: 1.75, minWidth: 0 }}>
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        mb: 1,
      }}
    >
      <Typography
        sx={{ fontSize: 12, fontWeight: 500, color: 'text.secondary' }}
      >
        {label}
      </Typography>
      <Box
        sx={{
          width: 24,
          height: 24,
          borderRadius: '6px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: iconBg,
          color: iconColor,
        }}
      >
        <IconComp size={14} strokeWidth={2} />
      </Box>
    </Box>
    <Typography
      noWrap
      sx={{
        fontSize: 20,
        fontWeight: 600,
        lineHeight: 1.25,
        fontVariantNumeric: 'tabular-nums',
        color: 'text.primary',
      }}
    >
      {value}{' '}
      <Box
        component="span"
        sx={{ fontSize: 12, fontWeight: 400, color: 'var(--md-text-muted)' }}
      >
        {unit}
      </Box>
    </Typography>
    <Typography
      noWrap
      sx={{ mt: 0.5, fontSize: 11, color: 'var(--md-text-muted)' }}
    >
      {hint}
    </Typography>
  </Box>
)

// Three KPI cards: live download, live upload and traffic since core start.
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
        className="home-readouts"
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'repeat(3, minmax(0, 1fr))',
          },
          gap: 1.5,
        }}
      >
        <KpiCard
          label={text('下载速率', 'Download')}
          value={down}
          unit={`${downUnit}/s`}
          hint={text('实时下行吞吐', 'Live downstream')}
          icon={ArrowDown}
          tintClass="kpi-tint-blue"
          iconBg="var(--accent-blue-soft)"
          iconColor="var(--accent-blue)"
        />
        <KpiCard
          label={text('上传速率', 'Upload')}
          value={up}
          unit={`${upUnit}/s`}
          hint={text('实时上行吞吐', 'Live upstream')}
          icon={ArrowUp}
          tintClass="kpi-tint-amber"
          iconBg="var(--accent-amber-soft)"
          iconColor="var(--accent-amber)"
        />
        <KpiCard
          label={text('本次流量', 'This session')}
          value={total}
          unit={totalUnit}
          hint={text('核心本次启动累计', 'Since core start')}
          icon={Activity}
          tintClass="kpi-tint-violet"
          iconBg="var(--accent-violet-soft)"
          iconColor="var(--accent-violet)"
        />
      </Box>
    </TrafficErrorBoundary>
  )
}
