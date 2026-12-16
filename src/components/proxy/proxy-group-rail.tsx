import { Box, ButtonBase, Typography } from '@mui/material'
import { Globe, RefreshCw, SlidersHorizontal } from 'lucide-react'
import { type KeyboardEvent, useEffect, useMemo, useRef } from 'react'

import { useGroupsDelays } from '@/hooks/use-group-delays'
import { useProxiesData } from '@/providers/app-data-context'
import type { DelaySnapshot } from '@/services/delay'
import {
  type ProxyGroupView,
  type ProxyViewV1,
  resolveMember,
} from '@/types/proxy-view'
import { classifyDelay } from '@/utils/delay'
import {
  getGroupIconKind,
  getLatencyTier,
  LATENCY_TIER_COLORS,
  type LatencyTier,
  stripLeadingEmoji,
} from '@/utils/display'

export const DEFAULT_HOVER_DELAY = 280

interface Props {
  groups: ProxyGroupView[]
  selected: string
  onSelect: (groupName: string) => void
  /** Select a group after the pointer rests on it for `hoverDelay` ms. */
  hoverJump?: boolean
  hoverDelay?: number
}

type HealthSegment = { key: LatencyTier | 'failed'; count: number }

const HEALTH_ORDER = [
  'fast',
  'good',
  'medium',
  'slow',
  'failed',
  'idle',
] as const

/** Node counts per latency tier; null until something in the group was tested. */
const groupHealth = (
  view: ProxyViewV1,
  group: ProxyGroupView,
  delays: DelaySnapshot,
): HealthSegment[] | null => {
  const counts = new Map<HealthSegment['key'], number>()
  for (const ref of group.members) {
    const delay = delays.of(resolveMember(view, ref))
    const state = classifyDelay(delay)
    const key =
      state === 'measured'
        ? getLatencyTier(delay)
        : state === 'timeout' || state === 'error'
          ? 'failed'
          : 'idle'
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  if (counts.size === 0 || counts.get('idle') === group.members.length) {
    return null
  }
  return HEALTH_ORDER.flatMap((key) => {
    const count = counts.get(key)
    return count ? [{ key, count }] : []
  })
}

// Share of nodes per latency tier, so a group can be judged without opening it.
// Failed and untested nodes stay neutral: the coloured part is what is usable.
const GroupHealth = ({ segments }: { segments: HealthSegment[] | null }) => (
  <Box
    component="span"
    aria-hidden
    className="group-health"
    sx={{
      display: 'flex',
      gap: '1px',
      width: '100%',
      height: 3,
      mt: 0.5,
      borderRadius: '2px',
      overflow: 'hidden',
      opacity: 0.8,
      bgcolor: segments ? 'transparent' : 'var(--md-outline)',
    }}
  >
    {segments?.map(({ key, count }) => (
      <span
        key={key}
        style={{
          flex: count,
          background: LATENCY_TIER_COLORS[key === 'failed' ? 'idle' : key],
        }}
      />
    ))}
  </Box>
)

// Master column of the proxies page: one quiet row per group with the node it
// currently uses. Arrow keys move the selection; Enter is implicit.
export const ProxyGroupRail = ({
  groups,
  selected,
  onSelect,
  hoverJump = false,
  hoverDelay = DEFAULT_HOVER_DELAY,
}: Props) => {
  const hoverTimerRef = useRef<number | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const { proxyView } = useProxiesData()
  const delays = useGroupsDelays(groups.map(({ name }) => name))
  const health = useMemo(
    () =>
      new Map(
        groups.map((group) => {
          const snapshot = delays.get(group.name)
          return [
            group.name,
            proxyView && snapshot
              ? groupHealth(proxyView, group, snapshot)
              : null,
          ]
        }),
      ),
    [delays, groups, proxyView],
  )

  const clearHover = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
  }

  useEffect(() => clearHover, [])

  useEffect(() => {
    const row = listRef.current?.querySelector<HTMLElement>(
      '[aria-selected="true"]',
    )
    row?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const index = groups.findIndex((group) => group.name === selected)
    const step = event.key === 'ArrowDown' ? 1 : -1
    const next = groups[Math.min(groups.length - 1, Math.max(0, index + step))]
    if (next) {
      onSelect(next.name)
      requestAnimationFrame(() =>
        listRef.current
          ?.querySelector<HTMLElement>('[aria-selected="true"]')
          ?.focus(),
      )
    }
  }

  return (
    <Box
      ref={listRef}
      role="listbox"
      aria-orientation="vertical"
      onKeyDown={onKeyDown}
      className="proxy-group-rail"
      sx={{
        width: 200,
        flexShrink: 0,
        height: '100%',
        overflowY: 'auto',
        boxSizing: 'border-box',
        pr: 1.5,
        pb: 2,
        borderRight: '1px solid var(--md-outline-soft)',
        scrollbarWidth: 'thin',
      }}
    >
      {groups.map((group) => {
        const isSelected = group.name === selected
        const iconKind = getGroupIconKind(group.name, group.type)
        const GroupIcon =
          iconKind === 'refresh'
            ? RefreshCw
            : iconKind === 'globe'
              ? Globe
              : SlidersHorizontal
        return (
          <ButtonBase
            key={group.name}
            role="option"
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelect(group.name)}
            onMouseEnter={() => {
              if (!hoverJump || isSelected) return
              clearHover()
              hoverTimerRef.current = window.setTimeout(
                () => onSelect(group.name),
                hoverDelay,
              )
            }}
            onMouseLeave={clearHover}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              width: '100%',
              px: 1.25,
              py: 0.75,
              mb: 0.25,
              borderRadius: 'var(--radius-control)',
              textAlign: 'left',
              bgcolor: isSelected
                ? 'var(--md-surface-container)'
                : 'transparent',
              transition: 'background-color var(--md-motion-fast)',
              '&:hover': { bgcolor: 'var(--md-hover)' },
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                width: '100%',
                minWidth: 0,
              }}
            >
              <Box
                component="span"
                sx={{
                  display: 'inline-flex',
                  color: isSelected
                    ? 'var(--accent-blue)'
                    : 'var(--md-text-muted)',
                  flexShrink: 0,
                }}
              >
                <GroupIcon size={13} strokeWidth={1.8} />
              </Box>
              <Typography
                noWrap
                sx={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: 13,
                  lineHeight: 1.4,
                  fontWeight: isSelected ? 500 : 400,
                  color: isSelected ? 'text.primary' : 'text.secondary',
                }}
              >
                {stripLeadingEmoji(group.name)}
              </Typography>
            </Box>
            <Typography
              noWrap
              sx={{
                width: '100%',
                fontSize: 11,
                lineHeight: 1.4,
                color: 'var(--md-text-muted)',
              }}
            >
              {group.type}
              {group.now ? ` · ${group.now}` : ''}
            </Typography>
            <GroupHealth segments={health.get(group.name) ?? null} />
          </ButtonBase>
        )
      })}
    </Box>
  )
}
