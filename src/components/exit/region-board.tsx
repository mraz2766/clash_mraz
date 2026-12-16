import { type KeyboardEvent, memo, type MouseEvent, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import {
  occurrenceKey,
  type ResolvedMemberOccurrence,
} from '@/components/proxy/use-filter-sort'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useMemberDelay } from '@/hooks/use-member-delay'
import { useProxySelectionStatus } from '@/hooks/use-proxy-selection-status'
import type { DelaySnapshot } from '@/services/delay'
import {
  memberDetails,
  type ProxyGroupView,
  type ResolvedProxyMember,
} from '@/types/proxy-view'
import { classifyDelay } from '@/utils/delay'
import { latencyRatio } from '@/utils/display'
import { tidyNodeName } from '@/utils/node-region'

import { type BoardCell, toSections } from './region-sections'

type Inspect = (member: ResolvedProxyMember, anchor: HTMLElement) => void

interface CellProps {
  cell: BoardCell
  groupName: string
  timeout: number
  selected: boolean
  waiting: boolean
  /** The one cell Tab stops at; arrow keys reach the others. */
  tabStop: boolean
  pinned: boolean
  /** New identity when a test settles, which renders the cell again. */
  delays: DelaySnapshot
  /** Passed down: hundreds of cells need not each follow the language. */
  zh: boolean
  onSelect: (member: ResolvedProxyMember) => void
  onInspect?: Inspect
}

const Cell = memo(function Cell({
  cell,
  groupName,
  timeout,
  selected,
  waiting,
  tabStop,
  pinned,
  zh,
  onSelect,
  onInspect,
}: CellProps) {
  const text = (chinese: string, english: string) => (zh ? chinese : english)
  const { member, label, span } = cell
  const delay = useMemberDelay(member, groupName)
  const state = classifyDelay(delay, timeout)
  const failed = state === 'timeout' || state === 'error'
  // The last known value stays, dimmed, until the new one arrives.
  const previous = memberDetails(member)?.history.at(-1)?.delay ?? 0
  const shown = state === 'testing' ? previous : delay
  const known = state === 'measured' || (state === 'testing' && previous > 0)

  const value = known
    ? shown
    : failed
      ? state === 'timeout'
        ? text('超时', 'Timeout')
        : text('出错', 'Error')
      : state === 'testing'
        ? '···'
        : '—'
  const name = tidyNodeName(member.ref.name)
  return (
    <button
      type="button"
      role="option"
      className="cell"
      tabIndex={tabStop ? 0 : -1}
      data-span={span}
      data-state={state}
      data-waiting={waiting || undefined}
      aria-selected={selected}
      aria-busy={waiting}
      aria-label={`${name}，${known ? `${shown} ${text('毫秒', 'ms')}` : value}`}
      title={
        onInspect
          ? `${name}${pinned ? text('，已固定', ', pinned') : ''}\n${text('右键查看详情', 'Right-click for details')}`
          : name
      }
      disabled={member.kind === 'unresolved'}
      onClick={() => onSelect(member)}
      onContextMenu={(event: MouseEvent<HTMLElement>) => {
        event.preventDefault()
        event.stopPropagation()
        onInspect?.(member, event.currentTarget)
      }}
    >
      <em>{label}</em>
      <b>{value}</b>
      {known && (
        <i aria-hidden="true">
          <i style={{ transform: `scaleX(${latencyRatio(shown)})` }} />
        </i>
      )}
    </button>
  )
})

interface Props {
  group: ProxyGroupView
  members: ResolvedMemberOccurrence[]
  delays: DelaySnapshot
  timeout: number
  onSelect: (member: ResolvedProxyMember) => void
  onInspect?: Inspect
}

const ROW_STEP = { ArrowUp: -1, ArrowDown: 1 } as const

// Arrow keys move by position on screen, whatever the cells' widths are.
const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
  const current = event.target as HTMLElement
  if (!current.matches('.cell')) return
  const cells = [
    ...event.currentTarget.querySelectorAll<HTMLElement>('.cell:enabled'),
  ]
  const index = cells.indexOf(current)
  let next: HTMLElement | undefined
  if (event.key === 'ArrowRight') next = cells[index + 1]
  else if (event.key === 'ArrowLeft') next = cells[index - 1]
  else if (event.key === 'Home') next = cells[0]
  else if (event.key === 'End') next = cells.at(-1)
  else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    const step = ROW_STEP[event.key]
    const from = current.getBoundingClientRect()
    let row: number | null = null
    let best = Number.POSITIVE_INFINITY
    for (let i = index + step; cells[i]; i += step) {
      const { top, left } = cells[i].getBoundingClientRect()
      if (Math.abs(top - from.top) < 2) continue
      row ??= top
      if (Math.abs(top - row) > 2) break
      const distance = Math.abs(left - from.left)
      if (distance < best) {
        best = distance
        next = cells[i]
      }
    }
  } else return
  event.preventDefault()
  next?.focus()
}

/** Every node of a group, one row per place, fastest first. */
export const RegionBoard = ({
  group,
  members,
  delays,
  timeout,
  onSelect,
  onInspect,
}: Props) => {
  const text = useDesktopText()
  const { i18n } = useTranslation()
  const zh = (i18n.resolvedLanguage ?? i18n.language).startsWith('zh')
  const pending = useProxySelectionStatus()
  const waitingFor =
    pending?.groupName === group.name ? pending.proxyName : undefined
  const sections = useMemo(() => toSections(members), [members])
  // A lone row of unplaced names needs no heading to tell it from others.
  const plain = sections.length === 1 && sections[0].kind !== 'region'
  const hasSelected = members.some(
    ({ member }) => member.ref.name === group.now,
  )
  const firstKey = sections[0]?.cells[0] && occurrenceKey(sections[0].cells[0])

  return (
    <div
      className="regions"
      role="listbox"
      tabIndex={-1}
      aria-label={text('节点', 'Nodes')}
      data-plain={plain || undefined}
      data-lang={zh ? 'zh' : 'en'}
      onKeyDown={onKeyDown}
    >
      {sections.map((section) => (
        <div
          key={section.key}
          className="region"
          role="group"
          aria-label={zh ? section.title.zh : section.title.en}
        >
          {!plain && <h3>{zh ? section.title.zh : section.title.en}</h3>}
          <div className="cells">
            {section.cells.map((cell) => {
              const key = occurrenceKey(cell)
              const { name } = cell.member.ref
              const selected = name === group.now
              return (
                <Cell
                  key={key}
                  cell={cell}
                  groupName={group.name}
                  timeout={timeout}
                  selected={selected}
                  waiting={waitingFor === name}
                  tabStop={hasSelected ? selected : key === firstKey}
                  pinned={group.fixed === name}
                  delays={delays}
                  zh={zh}
                  onSelect={onSelect}
                  onInspect={onInspect}
                />
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
