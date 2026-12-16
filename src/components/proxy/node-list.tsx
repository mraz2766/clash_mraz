import type { Ref } from 'react'

import { VirtualList, type VirtualListHandle } from '@/components/base'
import type { ProxyGroupView, ResolvedProxyMember } from '@/types/proxy-view'

import { NodeRow } from './node-row'
import { useProxyColumns } from './use-columns'
import { occurrenceKey, type ResolvedMemberOccurrence } from './use-filter-sort'

interface Props {
  ref?: Ref<VirtualListHandle>
  group: ProxyGroupView
  members: ResolvedMemberOccurrence[]
  /** Hide protocol and capability details. */
  compact?: boolean
  /** Chain editing picks nodes instead of switching, so none is current. */
  picking?: boolean
  onSelect: (member: ResolvedProxyMember) => void
  onInspect?: (member: ResolvedProxyMember) => void
}

const ROW_HEIGHT = 54

export const NodeList = ({
  ref,
  group,
  members,
  compact,
  picking,
  onSelect,
  onInspect,
}: Props) => {
  const columns = useProxyColumns()
  return (
    <VirtualList
      ref={ref}
      count={Math.ceil(members.length / columns)}
      estimateSize={ROW_HEIGHT}
      overscan={8}
      getItemKey={(row) => {
        const first = members[row * columns]
        return first ? occurrenceKey(first) : row
      }}
      style={{ height: '100%' }}
      renderItem={(row) => (
        <div
          className="node-grid"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {members
            .slice(row * columns, (row + 1) * columns)
            .map((occurrence) => (
              <NodeRow
                key={occurrenceKey(occurrence)}
                group={group}
                member={occurrence.member}
                selected={!picking && group.now === occurrence.member.ref.name}
                compact={compact}
                onSelect={onSelect}
                onInspect={onInspect}
              />
            ))}
        </div>
      )}
    />
  )
}
