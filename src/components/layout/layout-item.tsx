import {
  Box,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
} from '@mui/material'
import type { ReactNode } from 'react'
import { useMatch, useNavigate, useResolvedPath } from 'react-router'

import type { SortableItemRenderProps } from '@/components/base/sortable-item'
import { useVerge } from '@/hooks/use-verge'

interface Props {
  to: string
  children: string
  icon: ReactNode[]
  badge?: string | number | null
  sortable?: SortableItemRenderProps
}
export const LayoutItem = (props: Props) => {
  const { to, children, icon, badge, sortable } = props
  const { verge } = useVerge()
  const { menu_icon } = verge ?? {}
  const navCollapsed = verge?.collapse_navbar ?? false
  const resolved = useResolvedPath(to)
  const match = useMatch({ path: resolved.pathname, end: true })
  const navigate = useNavigate()

  // Crisp Lucide outline icons are shown by default to match the Tessera sidebar.
  const preferredIcon = menu_icon ?? 'monochrome'
  const effectiveMenuIcon =
    navCollapsed && preferredIcon === 'disable' ? 'monochrome' : preferredIcon

  return (
    <ListItem
      ref={sortable?.ref}
      style={sortable?.style}
      sx={{ maxWidth: 250, mx: 'auto', padding: '1px 0px' }}
    >
      <ListItemButton
        className="md-nav-item"
        data-destination={to}
        ref={sortable?.handleRef}
        selected={!!match}
        aria-current={match ? 'page' : undefined}
        sx={[
          {
            borderRadius: 'var(--radius-control)',
            minHeight: 32,
            height: 32,
            marginLeft: 1,
            paddingLeft: 1.25,
            paddingRight: 1,
            marginRight: 1,
            cursor: 'pointer',
            '& .MuiListItemText-primary': {
              color: 'text.secondary',
              fontWeight: 400,
              fontSize: 12.5,
            },
          },
          {
            '&.Mui-selected, &.Mui-selected:hover': {
              bgcolor: 'var(--md-surface-subtle)',
            },
            '&.Mui-selected .MuiListItemText-primary': {
              color: 'text.primary',
              fontWeight: 600,
            },
            '&.Mui-selected .MuiListItemIcon-root': {
              color: 'var(--accent-blue)',
            },
            '& .MuiSvgIcon-root': { fontSize: 17 },
          },
        ]}
        title={navCollapsed ? children : undefined}
        aria-label={navCollapsed ? children : undefined}
        onClick={() => navigate(to)}
      >
        {(effectiveMenuIcon === 'monochrome' || !effectiveMenuIcon) && (
          <ListItemIcon
            sx={{
              color: 'var(--md-text-muted)',
              minWidth: 26,
              cursor: 'inherit',
            }}
          >
            {icon[0]}
          </ListItemIcon>
        )}
        {effectiveMenuIcon === 'colorful' && (
          <ListItemIcon sx={{ minWidth: 26, cursor: 'inherit' }}>
            {icon[1]}
          </ListItemIcon>
        )}
        <ListItemText
          sx={{
            textAlign: 'start',
          }}
          primary={children}
        />
        {!navCollapsed && badge != null && badge !== '' && (
          <Box
            component="span"
            sx={{
              ml: 0.75,
              px: 0.75,
              py: 0.15,
              borderRadius: '6px',
              fontSize: 11,
              fontWeight: 500,
              lineHeight: 1.2,
              fontVariantNumeric: 'tabular-nums',
              bgcolor: match ? 'var(--md-surface)' : 'transparent',
              color: 'var(--md-text-muted)',
              flexShrink: 0,
            }}
          >
            {badge}
          </Box>
        )}
      </ListItemButton>
    </ListItem>
  )
}
