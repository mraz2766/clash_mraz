import { useEffect, useMemo, useRef, useState } from 'react'

import { BaseEmpty, type VirtualListHandle } from '@/components/base'
import { SegmentedControl } from '@/components/base/segmented-control'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useGroupDelays } from '@/hooks/use-group-delays'
import { useProxySelection } from '@/hooks/use-proxy-selection'
import { useVerge } from '@/hooks/use-verge'
import { useAppRefreshers, useProxiesData } from '@/providers/app-data-context'
import {
  isInteractableMember,
  type ProxyGroupView,
  type ResolvedProxyMember,
} from '@/types/proxy-view'
import { classifyDelay, resolveDelayTimeout } from '@/utils/delay'

import { LatencyAxis } from './latency-axis'
import { NodeDetail } from './node-detail'
import { NodeList } from './node-list'
import { ProxyGroupTools } from './proxy-group-tools'
import { useProxyColumns } from './use-columns'
import { filterSort, resolveOccurrences } from './use-filter-sort'
import { DEFAULT_STATE, useHeadStateNew } from './use-head-state'

const SWITCHABLE = new Set(['Selector', 'URLTest', 'Fallback'])
type Availability = 'all' | 'ok' | 'failed'

// One proxy group: where its nodes sit on the latency scale, the nodes
// themselves and the chosen one up close. Mounted per group.
export const GroupView = ({ group }: { group: ProxyGroupView }) => {
  const text = useDesktopText()
  const { verge } = useVerge()
  const { proxyView } = useProxiesData()
  const { refreshProxy } = useAppRefreshers()
  const [headStates, setHeadState] = useHeadStateNew()
  const headState = headStates[group.name] ?? DEFAULT_STATE
  const delays = useGroupDelays(group.name)
  const timeout = resolveDelayTimeout(verge?.default_latency_timeout)
  const columns = useProxyColumns()
  const listRef = useRef<VirtualListHandle>(null)
  const [availability, setAvailability] = useState<Availability>('all')
  const [inspected, setInspected] = useState('')

  const occurrences = useMemo(
    () => (proxyView ? resolveOccurrences(proxyView, group) : []),
    [group, proxyView],
  )
  const counts = useMemo(() => {
    let ok = 0
    let failed = 0
    for (const { member } of occurrences) {
      const state = classifyDelay(delays.of(member), timeout)
      if (state === 'measured') ok += 1
      else if (state === 'timeout' || state === 'error') failed += 1
    }
    return { ok, failed }
  }, [delays, occurrences, timeout])

  const members = useMemo(() => {
    const matched = filterSort(
      occurrences,
      group.name,
      headState.filterText,
      headState.sortType,
      timeout,
      {
        matchCase: headState.filterMatchCase,
        matchWholeWord: headState.filterMatchWholeWord,
        useRegularExpression: headState.filterUseRegularExpression,
      },
    )
    if (availability === 'all') return matched
    return matched.filter(({ member }) => {
      const state = classifyDelay(delays.of(member), timeout)
      return availability === 'ok'
        ? state === 'measured'
        : state === 'timeout' || state === 'error'
    })
  }, [availability, delays, group.name, headState, occurrences, timeout])

  const { handleProxyGroupChange } = useProxySelection({
    onSuccess: refreshProxy,
    onError: (error) => {
      console.error('代理切换失败', error)
      refreshProxy()
    },
  })
  const select = (member: ResolvedProxyMember) => {
    if (!SWITCHABLE.has(group.type) || !isInteractableMember(member)) return
    setInspected('')
    handleProxyGroupChange(group, { name: member.ref.name })
  }

  const locate = (behavior: ScrollBehavior) => {
    const index = members.findIndex(
      ({ member }) => member.ref.name === group.now,
    )
    if (index >= 0)
      listRef.current?.scrollToIndex(Math.floor(index / columns), {
        align: 'center',
        behavior,
      })
  }
  const locateRef = useRef(locate)
  locateRef.current = locate
  // Open every group on the node it uses.
  useEffect(() => {
    const frame = requestAnimationFrame(() => locateRef.current('auto'))
    return () => cancelAnimationFrame(frame)
  }, [])

  const detail = (
    occurrences.find(({ member }) => member.ref.name === inspected) ??
    occurrences.find(({ member }) => member.ref.name === group.now)
  )?.member

  return (
    <div className="group-view" role="group" aria-label={group.name}>
      <LatencyAxis
        group={group}
        members={occurrences}
        delays={delays}
        timeout={timeout}
        onInspect={(member) => setInspected(member.ref.name)}
      />
      <div className="group-split">
        <div className="group-nodes">
          <div className="page-filters">
            <SegmentedControl
              value={availability}
              ariaLabel={text('按可用状态筛选', 'Filter by availability')}
              options={[
                {
                  value: 'all',
                  label: `${text('全部', 'All')} ${occurrences.length}`,
                },
                {
                  value: 'ok',
                  label: `${text('可用', 'Available')} ${counts.ok}`,
                },
                {
                  value: 'failed',
                  label: `${text('超时', 'Timeout')} ${counts.failed}`,
                },
              ]}
              onChange={setAvailability}
            />
            <ProxyGroupTools
              key={group.name}
              url={group.testUrl}
              groupName={group.name}
              headState={headState}
              onLocation={() => locate('smooth')}
              onHeadState={(patch) => setHeadState(group.name, patch)}
            />
          </div>
          <div className="group-list">
            {members.length > 0 ? (
              <NodeList
                ref={listRef}
                group={group}
                members={members}
                compact={!headState.showType}
                onSelect={select}
                onInspect={(member) => setInspected(member.ref.name)}
              />
            ) : (
              <BaseEmpty />
            )}
          </div>
        </div>
        {detail && (
          <NodeDetail
            key={detail.ref.name}
            group={group}
            member={detail}
            delay={delays.of(detail)}
            timeout={timeout}
            onSelect={select}
          />
        )}
      </div>
    </div>
  )
}
