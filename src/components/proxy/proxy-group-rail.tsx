import { Box, ButtonBase, Typography } from '@mui/material'
import { Globe, RefreshCw, SlidersHorizontal } from 'lucide-react'
import { type KeyboardEvent, useEffect, useRef } from 'react'

import type { ProxyGroupView } from '@/types/proxy-view'
import { getGroupIconKind, stripLeadingEmoji } from '@/utils/display'

export const DEFAULT_HOVER_DELAY = 280

interface Props {
  groups: ProxyGroupView[]
  selected: string
  onSelect: (groupName: string) => void
  /** Select a group after the pointer rests on it for `hoverDelay` ms. */
  hoverJump?: boolean
  hoverDelay?: number
}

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
              bgcolor: isSelected ? 'var(--md-hover)' : 'transparent',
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
          </ButtonBase>
        )
      })}
    </Box>
  )
}
