import {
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
  sortable?: SortableItemRenderProps
}
export const LayoutItem = (props: Props) => {
  const { to, children, icon, sortable } = props
  const { verge } = useVerge()
  const { menu_icon } = verge ?? {}
  const navCollapsed = verge?.collapse_navbar ?? false
  const resolved = useResolvedPath(to)
  const match = useMatch({ path: resolved.pathname, end: true })
  const navigate = useNavigate()

  // Text-only by default; the collapsed rail always needs an icon.
  const preferredIcon = menu_icon ?? 'disable'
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
            marginLeft: 1,
            paddingLeft: 1.25,
            paddingRight: 1,
            marginRight: 1,
            cursor: 'pointer',
            '& .MuiListItemText-primary': {
              color: 'text.secondary',
              fontWeight: 400,
            },
          },
          {
            '&.Mui-selected, &.Mui-selected:hover': {
              bgcolor: 'var(--md-hover)',
            },
            '&.Mui-selected .MuiListItemText-primary': {
              color: 'text.primary',
              fontWeight: 500,
            },
            '&.Mui-selected .MuiListItemIcon-root': { color: 'text.primary' },
            '& .MuiSvgIcon-root': { fontSize: 18 },
          },
        ]}
        title={navCollapsed ? children : undefined}
        aria-label={navCollapsed ? children : undefined}
        onClick={() => navigate(to)}
      >
        {(effectiveMenuIcon === 'monochrome' || !effectiveMenuIcon) && (
          <ListItemIcon
            sx={{
              color: 'text.secondary',
              minWidth: 30,
              cursor: 'inherit',
            }}
          >
            {icon[0]}
          </ListItemIcon>
        )}
        {effectiveMenuIcon === 'colorful' && (
          <ListItemIcon sx={{ cursor: 'inherit' }}>{icon[1]}</ListItemIcon>
        )}
        <ListItemText
          sx={{
            textAlign: 'start',
          }}
          primary={children}
        />
      </ListItemButton>
    </ListItem>
  )
}
