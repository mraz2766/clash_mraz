import { DragDropProvider, KeyboardSensor, PointerSensor } from '@dnd-kit/react'
import { Menu, MenuItem } from '@mui/material'
import { Search } from 'lucide-react'
import { type MouseEvent, type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'

import { SortableItem } from '@/components/base'
import { useDesktopText } from '@/hooks/use-desktop-text'
import type { navItems } from '@/pages/_navigation'
import { navigationItems } from '@/pages/_navigation-meta'
import getSystem from '@/utils/get-system'

import { UpdateButton } from './update-button'

const SENSORS = [PointerSensor, KeyboardSensor]
const MAC = getSystem() === 'macos'

type NavItem = (typeof navItems)[number]

interface Props {
  order: string[]
  items: Map<string, NavItem>
  isDefaultOrder: boolean
  reordering: boolean
  onReordering: (on: boolean) => void
  onDragEnd: Parameters<typeof DragDropProvider>[0]['onDragEnd']
  onResetOrder: () => void
  onSearch: () => void
  /** Caption buttons, when the system does not draw its own. */
  controls: ReactNode
}

// The only bar in the window: pages, search, settings and the caption buttons.
// Whatever is left over drags the window.
export const TitleBar = ({
  order,
  items,
  isDefaultOrder,
  reordering,
  onReordering,
  onDragEnd,
  onResetOrder,
  onSearch,
  controls,
}: Props) => {
  const { t } = useTranslation()
  const text = useDesktopText()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [menu, setMenu] = useState<{ top: number; left: number } | null>(null)
  const shortcut = (key: string) => (MAC ? `⌘${key}` : `Ctrl+${key}`)
  const settings = navigationItems.settings

  const openMenu = (event: MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    setMenu({ top: event.clientY, left: event.clientX })
  }
  const choose = (run: () => void) => () => {
    setMenu(null)
    run()
  }

  return (
    <header className="title-bar" data-tauri-drag-region="true">
      <nav className="title-tabs" onContextMenu={openMenu}>
        <DragDropProvider sensors={SENSORS} onDragEnd={onDragEnd}>
          {order.map((path, index) => {
            const item = items.get(path)
            if (!item) return null
            const active = pathname === path
            return (
              <SortableItem
                key={path}
                id={path}
                index={index}
                disabled={!reordering}
              >
                {(sortable) => (
                  <button
                    // The drag library marks resting items as disabled, so
                    // it only gets the tabs while they are being sorted.
                    key={reordering ? 'sorting' : 'tab'}
                    ref={(element) => {
                      if (!reordering) return
                      sortable.ref(element)
                      sortable.handleRef(element)
                    }}
                    type="button"
                    className="title-tab"
                    style={sortable.style}
                    data-reordering={reordering || undefined}
                    aria-current={active ? 'page' : undefined}
                    title={`${t(item.label)}  ${shortcut(String(index + 1))}`}
                    onClick={() => navigate(path)}
                  >
                    {t(item.label)}
                  </button>
                )}
              </SortableItem>
            )
          })}
        </DragDropProvider>
        {reordering && (
          <button
            type="button"
            className="title-tool"
            onClick={() => onReordering(false)}
          >
            {text('完成排序', 'Done')}
          </button>
        )}
      </nav>
      <span className="title-gap" data-tauri-drag-region="true" />
      <UpdateButton />
      <button
        type="button"
        className="title-tool title-search"
        aria-label={text('搜索命令与节点', 'Search commands & nodes')}
        title={text('搜索命令与节点', 'Search commands & nodes')}
        onClick={onSearch}
      >
        <Search size={15} strokeWidth={1.6} />
        <span>{text('搜索', 'Search')}</span>
        <kbd>{MAC ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <button
        type="button"
        className="title-tool"
        aria-current={pathname === settings.path ? 'page' : undefined}
        title={`${t(settings.label)}  ${shortcut(',')}`}
        onClick={() => navigate(settings.path)}
      >
        {t(settings.label)}
      </button>
      {controls}
      <Menu
        open={Boolean(menu)}
        onClose={() => setMenu(null)}
        anchorReference="anchorPosition"
        anchorPosition={menu ?? undefined}
      >
        <MenuItem dense onClick={choose(() => onReordering(!reordering))}>
          {reordering
            ? t('layout.components.navigation.menu.lock')
            : t('layout.components.navigation.menu.unlock')}
        </MenuItem>
        <MenuItem
          dense
          disabled={isDefaultOrder}
          onClick={choose(onResetOrder)}
        >
          {t('layout.components.navigation.menu.restoreDefaultOrder')}
        </MenuItem>
      </Menu>
    </header>
  )
}
