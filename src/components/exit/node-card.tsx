import { Popover } from '@mui/material'
import { useLockFn } from 'ahooks'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { useAppRefreshers, useProxiesData } from '@/providers/app-data-context'
import delayManager, { type DelaySnapshot } from '@/services/delay'
import {
  describeMember,
  isInteractableMember,
  memberDetails,
  providerNameOf,
  type ProxyGroupView,
  type ResolvedProxyMember,
} from '@/types/proxy-view'
import { classifyDelay } from '@/utils/delay'
import { latencyRatio, stripLeadingEmoji } from '@/utils/display'
import { tidyNodeName } from '@/utils/node-region'

interface Props {
  anchor: HTMLElement
  group: ProxyGroupView
  member: ResolvedProxyMember
  delays: DelaySnapshot
  timeout: number
  onSelect: (member: ResolvedProxyMember) => void
  onClose: () => void
}

// One node up close, opened from its cell: what it is, its recent tests and
// which groups use it.
export const NodeCard = ({
  anchor,
  group,
  member,
  delays,
  timeout,
  onSelect,
  onClose,
}: Props) => {
  const text = useDesktopText()
  const { proxyView } = useProxiesData()
  const { refreshProxy } = useAppRefreshers()
  const { name } = member.ref
  const state = classifyDelay(delays.of(member), timeout)
  const provider = member.kind === 'node' ? providerNameOf(member.node) : ''
  const history = (memberDetails(member)?.history ?? []).slice(-12)
  const usedBy = (proxyView?.groups ?? []).filter(
    ({ now, hidden }) => !hidden && now === name,
  )
  const retest = useLockFn(async () => {
    if (!isInteractableMember(member)) return
    await delayManager.checkDelay(member, group.name, timeout)
    await refreshProxy()
  })
  const rows: [string, string][] = [
    [text('协议', 'Type'), describeMember(member).join('，')],
    [
      text('延迟', 'Latency'),
      state === 'measured'
        ? `${delays.of(member)} ${text('毫秒', 'ms')}`
        : state === 'testing'
          ? text('正在测速', 'Testing')
          : state === 'untested'
            ? text('还没有测速', 'Not tested yet')
            : text('没有响应', 'No response'),
    ],
  ]
  if (provider) rows.push([text('来自', 'From'), provider])
  if (usedBy.length)
    rows.push([
      text('正在用它', 'Used by'),
      usedBy.map((user) => stripLeadingEmoji(user.name)).join('，'),
    ])

  return (
    <Popover
      open
      anchorEl={anchor}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: -4, horizontal: 0 }}
      slotProps={{
        paper: {
          className: 'node-card',
          role: 'dialog',
          'aria-label': text('节点详情', 'Node details'),
        },
      }}
    >
      <h2>{tidyNodeName(name)}</h2>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {history.length > 1 && (
        <div
          className="node-card__history"
          role="img"
          aria-label={text('最近几次测速', 'Recent tests')}
        >
          {history.map((record) => {
            const ok = classifyDelay(record.delay, timeout) === 'measured'
            return (
              <i
                key={record.time}
                data-failed={!ok || undefined}
                title={
                  ok
                    ? `${record.delay} ${text('毫秒', 'ms')}`
                    : text('超时', 'Timeout')
                }
                style={{
                  height: ok ? `${latencyRatio(record.delay) * 100}%` : '100%',
                }}
              />
            )
          })}
        </div>
      )}
      <div className="node-card__actions">
        {group.now !== name && (
          <button
            type="button"
            className="plain-button"
            data-primary
            onClick={() => {
              onClose()
              onSelect(member)
            }}
          >
            {text('切换到这个节点', 'Switch to this node')}
          </button>
        )}
        <button
          type="button"
          className="plain-button"
          disabled={state === 'testing'}
          onClick={() => void retest()}
        >
          {text('重新测速', 'Test again')}
        </button>
      </div>
    </Popover>
  )
}
