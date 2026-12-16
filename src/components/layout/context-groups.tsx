import { ButtonBase } from '@mui/material'
import { type KeyboardEvent, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'

import {
  setFocusedGroup,
  useFocusedGroup,
} from '@/components/proxy/focused-group'
import { useGroupsDelays } from '@/hooks/use-group-delays'
import { useIconCache } from '@/hooks/use-icon-cache'
import { useVerge } from '@/hooks/use-verge'
import { useProxiesData } from '@/providers/app-data-context'
import { findCurrentGroupMember, type ProxyGroupView } from '@/types/proxy-view'
import { classifyDelay } from '@/utils/delay'
import {
  getLatencyTier,
  LATENCY_TIER_COLORS,
  stripLeadingEmoji,
} from '@/utils/display'

export const DEFAULT_HOVER_DELAY = 280

const GroupIcon = ({ group }: { group: ProxyGroupView }) => {
  const cached = useIconCache({
    icon: group.icon,
    cacheKey: group.name.replaceAll(' ', ''),
    enabled: true,
  })
  const icon = group.icon?.trim() ?? ''
  const src = icon.startsWith('<svg')
    ? `data:image/svg+xml;base64,${btoa(icon)}`
    : icon.startsWith('http')
      ? cached || icon
      : icon
  return <img src={src} alt="" />
}

const hasIcon = (group: ProxyGroupView) =>
  /^(http|data|<svg)/.test(group.icon?.trim() ?? '')

// Every proxy group with the node it currently uses. Picking one opens it on
// the proxies page; arrow keys move the selection there.
export const ContextGroups = ({ groups }: { groups: ProxyGroupView[] }) => {
  const navigate = useNavigate()
  const onProxies = useLocation().pathname === '/proxies'
  const { verge } = useVerge()
  const { proxyView } = useProxiesData()
  const focused = useFocusedGroup()
  const delays = useGroupsDelays(groups.map(({ name }) => name))
  const listRef = useRef<HTMLDivElement>(null)
  const hoverTimerRef = useRef(0)

  const selected = onProxies
    ? groups.some(({ name }) => name === focused)
      ? focused
      : groups[0]?.name
    : undefined
  const hoverJump =
    onProxies && (verge?.enable_hover_jump_navigator ?? true) === true
  const showIcons = verge?.enable_group_icon ?? true

  const clearHover = () => window.clearTimeout(hoverTimerRef.current)
  useEffect(() => clearHover, [])

  useEffect(() => {
    listRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  const open = (name: string) => {
    clearHover()
    setFocusedGroup(name)
    if (!onProxies) navigate('/proxies')
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const rows = [
      ...(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ??
        []),
    ]
    const index = rows.indexOf(document.activeElement as HTMLElement)
    const next = Math.min(
      rows.length - 1,
      Math.max(0, index + (event.key === 'ArrowDown' ? 1 : -1)),
    )
    event.preventDefault()
    rows[next]?.focus()
    if (onProxies && groups[next]) setFocusedGroup(groups[next].name)
  }

  return (
    <div
      ref={listRef}
      className="context-groups"
      role="listbox"
      tabIndex={-1}
      aria-orientation="vertical"
      onKeyDown={onKeyDown}
    >
      {groups.map((group) => {
        const member = proxyView && findCurrentGroupMember(proxyView, group)
        const delay = member
          ? (delays.get(group.name)?.of(member.member) ?? -1)
          : -1
        const state = classifyDelay(delay)
        const measured = state === 'measured'
        const failed = state === 'timeout' || state === 'error'
        return (
          <ButtonBase
            key={group.name}
            className="context-group"
            role="option"
            aria-selected={group.name === selected}
            onClick={() => open(group.name)}
            onMouseEnter={() => {
              if (!hoverJump || group.name === selected) return
              clearHover()
              hoverTimerRef.current = window.setTimeout(
                () => setFocusedGroup(group.name),
                verge?.hover_jump_navigator_delay ?? DEFAULT_HOVER_DELAY,
              )
            }}
            onMouseLeave={clearHover}
          >
            {showIcons && hasIcon(group) ? (
              <GroupIcon group={group} />
            ) : (
              <span
                className="status-dot"
                style={{
                  background: failed
                    ? 'var(--md-error)'
                    : LATENCY_TIER_COLORS[getLatencyTier(delay)],
                }}
              />
            )}
            <div>
              <b>{stripLeadingEmoji(group.name)}</b>
              <small>{group.now || group.type}</small>
            </div>
            {measured && <em>{delay}</em>}
          </ButtonBase>
        )
      })}
    </div>
  )
}
