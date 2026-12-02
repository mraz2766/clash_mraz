import { Box, Typography } from '@mui/material'

import { TrafficErrorBoundary } from '@/components/shared/traffic-error-boundary'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useTrafficData } from '@/hooks/use-traffic-data'
import { useVisibility } from '@/hooks/use-visibility'
import parseTraffic from '@/utils/parse-traffic'

const Readout = ({
  label,
  value,
  unit,
}: {
  label: string
  value: string | number
  unit: string
}) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography sx={{ fontSize: 12, color: 'var(--md-text-muted)' }}>
      {label}
    </Typography>
    <Typography
      noWrap
      sx={{
        mt: 0.25,
        fontSize: 17,
        lineHeight: 1.3,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {value}{' '}
      <Box
        component="span"
        sx={{ fontSize: 12, color: 'var(--md-text-muted)' }}
      >
        {unit}
      </Box>
    </Typography>
  </Box>
)

// Three plain numbers: live download, live upload and traffic this session.
// No chart and no animated counters, so the home page stays still.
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
          gridTemplateColumns: 'repeat(3, minmax(0, max-content))',
          columnGap: 5,
        }}
      >
        <Readout
          label={text('下载', 'Download')}
          value={down}
          unit={`${downUnit}/s`}
        />
        <Readout
          label={text('上传', 'Upload')}
          value={up}
          unit={`${upUnit}/s`}
        />
        <Readout
          label={text('本次流量', 'This session')}
          value={total}
          unit={totalUnit}
        />
      </Box>
    </TrafficErrorBoundary>
  )
}
