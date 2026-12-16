import { Box } from '@mui/material'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { classifyDelay } from '@/utils/delay'
import {
  getLatencyTier,
  LATENCY_TIER_COLORS,
  latencyRatio,
} from '@/utils/display'

interface Props {
  delay: number
  timeout?: number
  /** Width of the proportional track; 0 leaves only the number. */
  trackWidth?: number
}

// One latency reading: a proportional track plus the number, so a list of
// nodes can be compared at a glance. Static on purpose, never animated.
export const LatencyMeter = ({ delay, timeout, trackWidth = 72 }: Props) => {
  const text = useDesktopText()
  const state = classifyDelay(delay, timeout)
  const measured = state === 'measured'
  const failed = state === 'timeout' || state === 'error'

  return (
    <Box
      component="span"
      className="latency-meter"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1.25,
        flexShrink: 0,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {trackWidth > 0 && (
        <Box
          component="span"
          aria-hidden
          className="latency-track"
          sx={{
            width: trackWidth,
            height: 4,
            borderRadius: '2px',
            overflow: 'hidden',
            bgcolor: 'var(--md-outline)',
          }}
        >
          {/* Inline styles: the width changes per node and must not mint a CSS rule each time. */}
          <span
            style={{
              display: 'block',
              height: '100%',
              borderRadius: 2,
              width: measured ? `${latencyRatio(delay) * 100}%` : 0,
              background: LATENCY_TIER_COLORS[getLatencyTier(delay)],
            }}
          />
        </Box>
      )}
      <Box
        component="span"
        sx={{
          minWidth: 46,
          textAlign: 'right',
          fontSize: 12.5,
          fontWeight: measured ? 500 : 400,
          lineHeight: 1.3,
          color: failed
            ? 'var(--accent-red)'
            : measured
              ? 'text.primary'
              : 'var(--md-text-muted)',
        }}
      >
        {measured ? (
          <>
            {delay}
            <Box
              component="span"
              sx={{
                ml: 0.4,
                fontSize: 11,
                fontWeight: 400,
                color: 'var(--md-text-muted)',
              }}
            >
              ms
            </Box>
          </>
        ) : state === 'timeout' ? (
          text('超时', 'Timeout')
        ) : state === 'error' ? (
          text('错误', 'Error')
        ) : state === 'testing' ? (
          '…'
        ) : (
          '—'
        )}
      </Box>
    </Box>
  )
}
