import { Button } from '@mui/material'
import { useLockFn } from 'ahooks'
import { BadgeCheck, CircleHelp, TriangleAlert, Zap } from 'lucide-react'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { useAppRefreshers, useProxiesData } from '@/providers/app-data-context'
import delayManager from '@/services/delay'
import {
  isInteractableMember,
  memberDetails,
  providerNameOf,
  type ProxyGroupView,
  type ResolvedProxyMember,
} from '@/types/proxy-view'
import { classifyDelay } from '@/utils/delay'
import {
  getLatencyTier,
  LATENCY_TIER_COLORS,
  latencyRatio,
  stripLeadingEmoji,
} from '@/utils/display'

interface Props {
  group: ProxyGroupView
  member: ResolvedProxyMember
  delay: number
  timeout: number
  onSelect: (member: ResolvedProxyMember) => void
}

// The chosen node up close: its latency, recent tests and who uses it.
export const NodeDetail = ({
  group,
  member,
  delay,
  timeout,
  onSelect,
}: Props) => {
  const text = useDesktopText()
  const { proxyView } = useProxiesData()
  const { refreshProxy } = useAppRefreshers()
  const details = memberDetails(member)
  const name = member.ref.name
  const state = classifyDelay(delay, timeout)
  const measured = state === 'measured'
  const failed = state === 'timeout' || state === 'error'
  const provider = member.kind === 'node' ? providerNameOf(member.node) : ''
  const history = (details?.history ?? []).slice(-10)
  const usedBy = (proxyView?.groups ?? []).filter(
    ({ now, hidden }) => !hidden && now === name,
  )

  const retest = useLockFn(async () => {
    if (!isInteractableMember(member)) return
    await delayManager.checkDelay(member, group.name, timeout)
    await refreshProxy()
  })

  return (
    <aside className="node-detail">
      <h2 title={name}>{name}</h2>
      <p>
        {details?.type}
        {provider && text(`，来自 ${provider}`, `, from ${provider}`)}
      </p>
      <div
        className="node-detail__delay"
        data-tier={measured ? getLatencyTier(delay) : undefined}
      >
        {measured ? (
          <>
            {delay}
            <small>ms</small>
          </>
        ) : state === 'testing' ? (
          '…'
        ) : (
          '—'
        )}
      </div>
      <div
        className="node-detail__state"
        data-tone={measured ? 'success' : failed ? 'error' : 'idle'}
      >
        {measured ? (
          <BadgeCheck size={17} strokeWidth={2.1} />
        ) : failed ? (
          <TriangleAlert size={16} strokeWidth={2.1} />
        ) : (
          <CircleHelp size={16} strokeWidth={2.1} />
        )}
        {measured
          ? details?.udp
            ? text('节点可用，支持 UDP', 'Available, with UDP')
            : text('节点可用，不支持 UDP', 'Available, without UDP')
          : failed
            ? text('上次测速没有响应', 'No response in the last test')
            : state === 'testing'
              ? text('正在测速', 'Testing')
              : text('还没有测速', 'Not tested yet')}
      </div>

      {history.length > 1 && (
        <>
          <h3>{text('最近测速', 'Recent tests')}</h3>
          <div className="node-detail__history">
            {history.map((record) => {
              const ok = classifyDelay(record.delay, timeout) === 'measured'
              return (
                <i
                  key={record.time}
                  title={ok ? `${record.delay} ms` : text('超时', 'Timeout')}
                  style={{
                    height: ok
                      ? `${latencyRatio(record.delay) * 100}%`
                      : '100%',
                    opacity: ok ? 1 : 0.35,
                    background: ok
                      ? LATENCY_TIER_COLORS[getLatencyTier(record.delay)]
                      : 'var(--md-error)',
                  }}
                />
              )
            })}
          </div>
        </>
      )}

      {usedBy.length > 0 && (
        <>
          <h3>{text('正在使用', 'Used by')}</h3>
          <div className="node-detail__groups">
            {usedBy.map((user) => (
              <div key={user.name}>
                <span>{stripLeadingEmoji(user.name)}</span>
                <em>
                  {user.type === 'Selector'
                    ? text('手动', 'Manual')
                    : text('自动', 'Automatic')}
                </em>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="node-detail__actions">
        {group.now !== name && (
          <Button variant="contained" onClick={() => onSelect(member)}>
            {text('切换到此节点', 'Switch to this node')}
          </Button>
        )}
        <Button
          variant="outlined"
          startIcon={<Zap size={14} strokeWidth={2.2} />}
          disabled={state === 'testing'}
          onClick={() => void retest()}
        >
          {text('重新测速', 'Test again')}
        </Button>
      </div>
    </aside>
  )
}
