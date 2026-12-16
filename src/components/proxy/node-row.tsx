import { ButtonBase, IconButton } from '@mui/material'
import { Info, Pin } from 'lucide-react'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { useProxyDelayState } from '@/hooks/use-proxy-delay-state'
import { useProxySelectionStatus } from '@/hooks/use-proxy-selection-status'
import {
  describeMember,
  type ProxyGroupView,
  type ResolvedProxyMember,
} from '@/types/proxy-view'
import { classifyDelay } from '@/utils/delay'
import {
  getLatencyTier,
  LATENCY_TIER_COLORS,
  latencyRatio,
} from '@/utils/display'

const RADIUS = 15.5

// Latency as a dial: the arc fills towards 300 ms, the number sits inside.
const LatencyRing = ({
  delay,
  timeout,
}: {
  delay: number
  timeout: number
}) => {
  const state = classifyDelay(delay, timeout)
  const measured = state === 'measured'
  const color = LATENCY_TIER_COLORS[getLatencyTier(delay)]
  return (
    <>
      <svg viewBox="0 0 36 36" aria-hidden>
        <circle cx="18" cy="18" r={RADIUS} />
        {measured && (
          <circle
            cx="18"
            cy="18"
            r={RADIUS}
            pathLength={100}
            strokeDasharray={`${latencyRatio(delay) * 100} 100`}
            style={{ stroke: color }}
          />
        )}
      </svg>
      <span
        data-state={state}
        data-tier={measured ? getLatencyTier(delay) : undefined}
      >
        {measured ? delay : state === 'testing' ? '' : '–'}
      </span>
    </>
  )
}

interface Props {
  group: ProxyGroupView
  member: ResolvedProxyMember
  selected: boolean
  compact?: boolean
  onSelect: (member: ResolvedProxyMember) => void
  onInspect?: (member: ResolvedProxyMember) => void
}

// One node: the ring retests it, the rest of the row switches to it.
export const NodeRow = memo(function NodeRow({
  group,
  member,
  selected,
  compact = false,
  onSelect,
  onInspect,
}: Props) {
  const { t } = useTranslation()
  const text = useDesktopText()
  const pending = useProxySelectionStatus()
  const name = member.ref.name
  const unresolved = member.kind === 'unresolved'
  const switching =
    pending?.groupName === group.name && pending.proxyName === name
  const { delayValue, isPreset, timeout, onDelay } = useProxyDelayState(
    member,
    group.name,
  )
  const state = classifyDelay(delayValue, timeout)
  const failed = !isPreset && (state === 'timeout' || state === 'error')
  const status = switching
    ? text('切换中', 'Switching')
    : failed
      ? state === 'timeout'
        ? text('超时', 'Timeout')
        : text('错误', 'Error')
      : selected
        ? text('当前出口', 'Current exit')
        : ''

  return (
    <div className="node-row" data-selected={selected || undefined}>
      <ButtonBase
        className="node-ring"
        data-testing={state === 'testing' || undefined}
        disabled={isPreset || state === 'testing'}
        title={t('proxies.page.tooltips.delayCheck')}
        aria-label={`${t('proxies.page.tooltips.delayCheck')} ${name}`}
        onClick={() => void onDelay()}
      >
        <LatencyRing delay={isPreset ? -1 : delayValue} timeout={timeout} />
      </ButtonBase>
      <ButtonBase
        className="node-main"
        aria-pressed={selected}
        aria-busy={switching}
        disabled={unresolved}
        onClick={() => onSelect(member)}
      >
        <div>
          <b title={name}>{name}</b>
          {!compact && <small>{describeMember(member).join(' · ')}</small>}
        </div>
        {group.fixed === name && !unresolved && (
          <Pin
            size={13}
            aria-label={t('proxies.page.labels.delayCheckReset')}
          />
        )}
        {status && (
          <em
            data-tone={switching ? 'idle' : failed ? 'error' : 'accent'}
            role={switching ? 'progressbar' : undefined}
            aria-label={switching ? status : undefined}
          >
            {status}
          </em>
        )}
      </ButtonBase>
      {onInspect && !unresolved && (
        <IconButton
          className="node-info"
          size="small"
          aria-label={`${text('查看详情', 'Details')} ${name}`}
          onClick={() => onInspect(member)}
        >
          <Info size={15} strokeWidth={1.9} />
        </IconButton>
      )}
    </div>
  )
})
