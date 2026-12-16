import { useDesktopText } from '@/hooks/use-desktop-text'
import type { DelaySnapshot } from '@/services/delay'
import type { ProxyGroupView, ResolvedProxyMember } from '@/types/proxy-view'
import { classifyDelay } from '@/utils/delay'
import { getLatencyTier, LATENCY_TIER_COLORS } from '@/utils/display'

import { occurrenceKey, type ResolvedMemberOccurrence } from './use-filter-sort'

const MAX = 300
const BANDS = [
  ['fast', 0, 65],
  ['good', 65, 105],
  ['medium', 105, 150],
  ['slow', 150, MAX],
] as const
const at = (delay: number) => `${(Math.min(delay, MAX) / MAX) * 100}%`

interface Props {
  group: ProxyGroupView
  members: ResolvedMemberOccurrence[]
  delays: DelaySnapshot
  timeout: number
  onInspect: (member: ResolvedProxyMember) => void
}

// Every measured node placed on one latency scale, so the shape of the group
// is visible before reading a single row. Anything past 300 ms sits at the end.
export const LatencyAxis = ({
  group,
  members,
  delays,
  timeout,
  onInspect,
}: Props) => {
  const text = useDesktopText()
  const measured = members.flatMap((occurrence) => {
    const delay = delays.of(occurrence.member)
    return classifyDelay(delay, timeout) === 'measured'
      ? [{ occurrence, delay }]
      : []
  })
  const failed = members.filter(({ member }) => {
    const state = classifyDelay(delays.of(member), timeout)
    return state === 'timeout' || state === 'error'
  }).length

  return (
    <div className="surface-card latency-axis">
      <div className="latency-axis__head">
        <h2>{text('延迟分布', 'Latency spread')}</h2>
        <span>
          {measured.length + failed === 0
            ? text('尚未测速', 'Not tested yet')
            : failed
              ? text(
                  `可用 ${measured.length} 个，超时 ${failed} 个`,
                  `${measured.length} available, ${failed} timed out`,
                )
              : text(
                  `可用 ${measured.length} 个`,
                  `${measured.length} available`,
                )}
        </span>
      </div>
      <div className="latency-axis__plot">
        {measured.map(({ occurrence, delay }) => (
          // The node list below offers the same to the keyboard.
          <button
            key={occurrenceKey(occurrence)}
            type="button"
            tabIndex={-1}
            aria-hidden
            title={`${occurrence.member.ref.name}  ${delay} ms`}
            data-current={group.now === occurrence.member.ref.name || undefined}
            style={{
              left: at(delay),
              background: LATENCY_TIER_COLORS[getLatencyTier(delay)],
            }}
            onClick={() => onInspect(occurrence.member)}
          />
        ))}
        {BANDS.map(([tier, from, to]) => (
          <i
            key={tier}
            style={{
              left: at(from),
              width: `${((to - from) / MAX) * 100}%`,
              background: LATENCY_TIER_COLORS[tier],
            }}
          />
        ))}
      </div>
      <div className="latency-axis__ticks">
        {[0, 65, 105, 150, MAX].map((tick) => (
          <span key={tick} style={{ left: at(tick) }}>
            {tick === MAX ? '300 ms' : tick}
          </span>
        ))}
      </div>
    </div>
  )
}
