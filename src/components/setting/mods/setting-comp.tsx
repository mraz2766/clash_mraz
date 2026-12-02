import { ChevronRightRounded } from '@mui/icons-material'
import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  ListSubheader,
} from '@mui/material'
import CircularProgress from '@mui/material/CircularProgress'
import React, { ReactNode, useState, use } from 'react'

import isAsyncFunction from '@/utils/is-async-function'

import {
  SettingsFilterContext,
  matchesSetting,
  type SettingsCategory,
} from '../settings-filter'

interface ItemProps {
  category?: SettingsCategory
  label: ReactNode
  extra?: ReactNode
  children?: ReactNode
  secondary?: ReactNode
  onClick?: () => void | Promise<any>
}

export const SettingItem: React.FC<ItemProps> = ({
  label,
  extra,
  children,
  secondary,
  onClick,
}) => {
  const clickable = !!onClick

  const primary = (
    <Box sx={{ display: 'flex', alignItems: 'center', fontSize: '14px' }}>
      <span>
        {typeof label === 'string' ? label.replaceAll('Verge', 'Clash') : label}
      </span>
      {extra ? extra : null}
    </Box>
  )

  const [isLoading, setIsLoading] = useState(false)
  const handleClick = () => {
    if (onClick) {
      if (isAsyncFunction(onClick)) {
        setIsLoading(true)
        onClick()!.finally(() => setIsLoading(false))
      } else {
        onClick()
      }
    }
  }

  return clickable ? (
    <ListItem disablePadding>
      <ListItemButton onClick={handleClick} disabled={isLoading}>
        <ListItemText primary={primary} secondary={secondary} />
        {isLoading ? (
          <CircularProgress color="inherit" size={20} />
        ) : (
          <ChevronRightRounded />
        )}
      </ListItemButton>
    </ListItem>
  ) : (
    <ListItem sx={{ pt: '5px', pb: '5px' }}>
      <ListItemText primary={primary} secondary={secondary} />
      {children}
    </ListItem>
  )
}

export const SettingList: React.FC<{
  title: string
  children: ReactNode
  category?: SettingsCategory
  /** Heading per category tab, for lists whose rows span several tabs. */
  titles?: Partial<Record<SettingsCategory, string>>
}> = ({ title, children, category = 'general', titles }) => {
  const filter = use(SettingsFilterContext)
  // Searches can mix categories, so only a plain tab view uses the per-tab heading.
  const heading =
    filter && !filter.query.trim()
      ? (titles?.[filter.category] ?? title)
      : title
  // These four setting sections expose labeled direct children; preserve their keys and mounted dialogs.
  // eslint-disable-next-line @eslint-react/no-children-to-array
  const items = React.Children.toArray(children)
  const matches = (child: ReactNode) => {
    if (
      !React.isValidElement<{ label?: ReactNode; category?: SettingsCategory }>(
        child,
      ) ||
      child.props.label === undefined
    )
      return false
    return (
      !filter ||
      matchesSetting(
        String(child.props.label),
        child.props.category ?? category,
        filter.category,
        filter.query,
      )
    )
  }
  if (!items.some(matches)) {
    // Keep dialog hosts alive while a search or category hides their rows.
    return (
      <SettingsFilterContext value={null}>
        {items.filter(
          (child) =>
            React.isValidElement<{ label?: ReactNode }>(child) &&
            child.props.label === undefined,
        )}
      </SettingsFilterContext>
    )
  }
  return (
    <SettingsFilterContext value={null}>
      <List
        sx={{
          py: 0,
          '& > .MuiListItem-root + .MuiListItem-root': {
            borderTop: '1px solid var(--md-outline-soft)',
          },
          '& .MuiListItem-root': { minHeight: 44, px: 0 },
          '& .MuiListItemButton-root': {
            minHeight: 44,
            px: 1,
            mx: -1,
            borderRadius: 'var(--radius-control)',
          },
          '& .MuiListItemText-primary': { fontSize: 13 },
        }}
      >
        <ListSubheader
          sx={{
            background: 'transparent',
            fontSize: 12,
            fontWeight: 400,
            lineHeight: '32px',
            px: 0,
            color: 'var(--md-text-muted)',
          }}
          disableSticky
        >
          {heading.replaceAll('Verge', 'Clash')}
        </ListSubheader>

        {items.filter(
          (child) =>
            !React.isValidElement<{ label?: ReactNode }>(child) ||
            child.props.label === undefined ||
            matches(child),
        )}
      </List>
    </SettingsFilterContext>
  )
}
