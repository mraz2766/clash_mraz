import type { ReactNode } from 'react'

import { TrafficErrorBoundary } from '@/components/shared/traffic-error-boundary'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useTrafficData } from '@/hooks/use-traffic-data'
import { useVisibility } from '@/hooks/use-visibility'
import { classifyDelay } from '@/utils/delay'
import { getLatencyTier } from '@/utils/display'
import parseTraffic from '@/utils/parse-traffic'

import type { CurrentExit } from './use-current-exit'

interface KpiProps {
  label: string
  value: ReactNode
  unit?: string
  badge?: ReactNode
  note: string
}

const Kpi = ({ label, value, unit, badge, note }: KpiProps) => (
  <div className="surface-card home-kpi">
    <span className="home-kpi__label">{label}</span>
    <div className="home-kpi__value">
      {value}
      {unit && <small>{unit}</small>}
      {badge}
    </div>
    <span className="home-kpi__label">{note}</span>
  </div>
)

const DelayKpi = ({ exit }: { exit: CurrentExit }) => {
  const text = useDesktopText()
  const state = classifyDelay(exit.delay, exit.timeout)
  const tier = getLatencyTier(exit.delay)
  const grade = {
    fast: text('优', 'Fast'),
    good: text('良', 'Good'),
    medium: text('中', 'Fair'),
    slow: text('慢', 'Slow'),
    idle: '',
  }[tier]
  if (state !== 'measured') {
    return (
      <Kpi
        label={text('出口延迟', 'Exit latency')}
        value={state === 'testing' ? '…' : '—'}
        note={
          state === 'testing'
            ? text('测速中', 'Testing')
            : state === 'untested'
              ? text('尚未测速', 'Not tested yet')
              : text('节点没有响应', 'The node did not respond')
        }
      />
    )
  }
  return (
    <Kpi
      label={text('出口延迟', 'Exit latency')}
      value={exit.delay}
      unit="ms"
      badge={
        <em className="tier-badge" data-tier={tier}>
          {grade}
        </em>
      }
      note={
        exit.isFastest
          ? text('同组最快', 'Fastest in its group')
          : text(`同组 ${exit.nodeCount} 个节点`, `${exit.nodeCount} in group`)
      }
    />
  )
}

// Key numbers: exit latency, live speed both ways and traffic since the core started.
export const HomeKpis = ({ exit }: { exit: CurrentExit | null }) => {
  const text = useDesktopText()
  const visible = useVisibility()
  const {
    response: { data: traffic },
  } = useTrafficData({ enabled: visible })

  const [down, downUnit] = parseTraffic(traffic?.down || 0)
  const [up, upUnit] = parseTraffic(traffic?.up || 0)
  const downTotal = traffic?.downTotal || 0
  const upTotal = traffic?.upTotal || 0
  const [total, totalUnit] = parseTraffic(upTotal + downTotal)
  const sofar = (bytes: number) =>
    `${text('累计', 'Total')} ${parseTraffic(bytes).join(' ')}`

  return (
    <TrafficErrorBoundary>
      <div className="home-kpis">
        {exit && !exit.isDirectMode && <DelayKpi exit={exit} />}
        <Kpi
          label={text('下载', 'Download')}
          value={down}
          unit={`${downUnit}/s`}
          note={sofar(downTotal)}
        />
        <Kpi
          label={text('上传', 'Upload')}
          value={up}
          unit={`${upUnit}/s`}
          note={sofar(upTotal)}
        />
        <Kpi
          label={text('本次流量', 'This session')}
          value={total}
          unit={totalUnit}
          note={text('内核启动以来', 'Since the core started')}
        />
      </div>
    </TrafficErrorBoundary>
  )
}
