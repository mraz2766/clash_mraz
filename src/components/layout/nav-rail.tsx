import { ButtonBase, Tooltip } from '@mui/material'
import type { LucideIcon } from 'lucide-react'
import { m } from 'motion/react'
import type { CSSProperties } from 'react'
import { useNavigate } from 'react-router'

import type { SortableItemRenderProps } from '@/components/base/sortable-item'
import { springs } from '@/lib/motion'
import { zoneOf } from '@/pages/_zones'

interface Props {
  to: string
  label: string
  icon: LucideIcon
  active: boolean
  /** Shown after the name in the hover hint. */
  shortcut?: string
  sortable?: SortableItemRenderProps
}

// One destination on the icon rail. The tile carries the page hue in the
// colour style and stays a plain icon in the classic one.
export const NavRailItem = ({
  to,
  label,
  icon: Icon,
  active,
  shortcut,
  sortable,
}: Props) => {
  const navigate = useNavigate()
  return (
    <li
      ref={sortable?.ref}
      style={{ listStyle: 'none', flex: 'none', ...sortable?.style }}
    >
      <Tooltip
        title={shortcut ? `${label}  ${shortcut}` : label}
        placement="right"
      >
        <ButtonBase
          ref={sortable?.handleRef}
          className="md-nav-item"
          data-destination={to}
          aria-label={label}
          aria-current={active ? 'page' : undefined}
          onClick={() => navigate(to)}
        >
          {active && (
            <m.span
              layoutId="nav-ring"
              className="nav-ring"
              transition={springs.snappy}
            />
          )}
          <span
            className="nav-tile"
            style={{ '--tile': zoneOf(to).tile } as CSSProperties}
          >
            <Icon size={16} strokeWidth={2} />
          </span>
        </ButtonBase>
      </Tooltip>
    </li>
  )
}
