import { DragDropProvider, KeyboardSensor, PointerSensor } from '@dnd-kit/react'
import {
  ButtonBase,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  ThemeProvider,
  Tooltip,
} from '@mui/material'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { PanelLeft, Search } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import {
  Fragment,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useLocation, useNavigate } from 'react-router'

import { BaseErrorBoundary, SortableItem } from '@/components/base'
import { MotionProvider } from '@/components/base/motion-provider'
import { ContextPanel } from '@/components/layout/context-panel'
import { NavRailItem } from '@/components/layout/nav-rail'
import { NoticeManager } from '@/components/layout/notice-manager'
import { ServiceMigrationDialog } from '@/components/layout/service-migration-dialog'
import { SysproxyPrivilegeDialog } from '@/components/layout/sysproxy-privilege-dialog'
import { UpdateButton } from '@/components/layout/update-button'
import {
  WindowControls,
  WindowResizeHandles,
} from '@/components/layout/window-controller'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useI18n } from '@/hooks/use-i18n'
import { useLogoPreference } from '@/hooks/use-logo-preference'
import { useVerge } from '@/hooks/use-verge'
import { useWindowDecorations } from '@/hooks/use-window'
import { useCoreDataStatus, useProxiesData } from '@/providers/app-data-context'
import { ensureStartupPrivacyProbes } from '@/services/privacy-probe-store'
import getSystem from '@/utils/get-system'

import {
  useCustomTheme,
  useLayoutEvents,
  useLoadingOverlay,
  useNavMenuOrder,
  usePendingFailures,
} from './_layout/hooks'
import { handleNoticeMessage } from './_layout/utils'
import { navItems } from './_navigation'
import { preloadPages } from './_page-loaders'

import 'dayjs/locale/ru'
import 'dayjs/locale/zh-cn'

type MenuContextPosition = { top: number; left: number }

dayjs.extend(relativeTime)

// Loaded on first open so the palette never weighs on startup.
const CommandPalette = lazy(() => import('@/components/layout/command-palette'))

const OS = getSystem()

const BrandSealMark = () => (
  <svg
    className="brand-icon"
    viewBox="0 0 256 256"
    width="28"
    height="28"
    role="img"
    aria-label="Clash"
  >
    <path
      d="M 220 104 V 180 A 40 40 0 0 1 180 220 H 76 A 40 40 0 0 1 36 180 V 76 A 40 40 0 0 1 76 36 H 152"
      fill="none"
      stroke="currentColor"
      strokeWidth="22"
      strokeLinecap="round"
    />
    <line
      x1="82"
      y1="164"
      x2="146"
      y2="92"
      stroke="currentColor"
      strokeWidth="28"
      strokeLinecap="round"
    />
    <circle cx="168" cy="160" r="20" fill="#C93B2B" />
  </svg>
)

const SENSORS = [PointerSensor, KeyboardSensor]

const Layout = () => {
  const { t } = useTranslation()
  const { theme } = useCustomTheme()
  const { verge, mutateVerge, patchVerge } = useVerge()
  const { proxyView } = useProxiesData()
  const { isCoreDataPending } = useCoreDataStatus()
  const { language } = verge ?? {}
  const navCollapsed = verge?.collapse_navbar ?? false
  const { showLogo } = useLogoPreference()
  const { switchLanguage } = useI18n()
  const text = useDesktopText()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const [menuUnlocked, setMenuUnlocked] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [menuContextPosition, setMenuContextPosition] =
    useState<MenuContextPosition | null>(null)

  const windowControlsRef = useRef<any>(null)
  const { decorated } = useWindowDecorations()

  const handleMenuOrderOptimisticUpdate = useCallback(
    (order: string[]) => {
      mutateVerge(
        (prev) => (prev ? { ...prev, menu_order: order } : prev),
        false,
      )
    },
    [mutateVerge],
  )

  const handleMenuOrderPersist = useCallback(
    (order: string[]) => patchVerge({ menu_order: order }),
    [patchVerge],
  )

  const {
    menuOrder,
    navItemMap,
    handleMenuDragEnd,
    isDefaultOrder,
    resetMenuOrder,
  } = useNavMenuOrder({
    enabled: menuUnlocked,
    items: navItems,
    storedOrder: verge?.menu_order,
    onOptimisticUpdate: handleMenuOrderOptimisticUpdate,
    onPersist: handleMenuOrderPersist,
  })

  const handleMenuContextMenu = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      event.preventDefault()
      event.stopPropagation()
      setMenuContextPosition({ top: event.clientY, left: event.clientX })
    },
    [],
  )

  const handleMenuContextClose = useCallback(() => {
    setMenuContextPosition(null)
  }, [])

  const handleResetMenuOrder = useCallback(() => {
    setMenuContextPosition(null)
    void resetMenuOrder()
  }, [resetMenuOrder])

  const handleUnlockMenu = useCallback(() => {
    setMenuUnlocked(true)
    setMenuContextPosition(null)
  }, [])

  const handleLockMenu = useCallback(() => {
    setMenuUnlocked(false)
    setMenuContextPosition(null)
  }, [])

  const handleToggleNavCollapsed = useCallback(() => {
    setMenuContextPosition(null)
    void patchVerge({ collapse_navbar: !navCollapsed })
  }, [navCollapsed, patchVerge])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !(OS === 'macos'
          ? event.metaKey && !event.ctrlKey
          : event.ctrlKey && !event.metaKey) ||
        event.altKey ||
        event.shiftKey
      )
        return
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        target.closest(
          'input, textarea, [contenteditable="true"], [role="dialog"], .monaco-editor',
        )
      )
        return
      if (event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen(true)
      } else if (event.key === ',') {
        event.preventDefault()
        navigate('/settings')
      } else if (event.key.toLowerCase() === 'b') {
        event.preventDefault()
        handleToggleNavCollapsed()
      } else if (/^[1-8]$/.test(event.key)) {
        const destination = menuOrder[Number(event.key) - 1]
        if (destination) {
          event.preventDefault()
          navigate(destination)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleToggleNavCollapsed, menuOrder, navigate])

  useLoadingOverlay()

  const handleNotice = useCallback(
    (payload: [string, string]) => {
      const [status, msg] = payload
      try {
        handleNoticeMessage(status, msg, t, navigate)
      } catch (error) {
        console.error('[通知处理] 失败:', error)
      }
    },
    [t, navigate],
  )

  useLayoutEvents(handleNotice)
  usePendingFailures()

  useEffect(() => {
    if (isCoreDataPending || !proxyView) return
    ensureStartupPrivacyProbes()
  }, [isCoreDataPending, proxyView])

  // Warm the lazy page chunks once startup work has settled.
  useEffect(() => {
    const preload = () => {
      preloadPages().catch((error) => {
        console.error('[Layout] Page preload failed:', error)
      })
    }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(preload, { timeout: 3000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = window.setTimeout(preload, 1500)
    return () => window.clearTimeout(id)
  }, [])

  useEffect(() => {
    if (language) {
      dayjs.locale(language === 'zh' ? 'zh-cn' : language)
      switchLanguage(language)
    }
  }, [language, switchLanguage])

  const shortcut = (key: string) => (OS === 'macos' ? `⌘${key}` : `Ctrl+${key}`)
  const contextLabel = navCollapsed
    ? text('显示信息面板', 'Show context panel')
    : text('隐藏信息面板', 'Hide context panel')

  const renderNavItem = (path: string, index: number) => {
    const item = navItemMap.get(path)
    if (!item) return null
    const previous = navItemMap.get(menuOrder[index - 1])
    // The default order is grouped, and settings rests at the bottom.
    const divided =
      isDefaultOrder && index > 0 && previous?.group !== item.group
    return (
      <Fragment key={path}>
        {divided && item.group === 'SYSTEM' && (
          <li aria-hidden className="nav-rail__space" />
        )}
        {divided && <li aria-hidden className="nav-rail__rule" />}
        <SortableItem id={path} index={index} disabled={!menuUnlocked}>
          {(sortable) => (
            <NavRailItem
              to={path}
              label={t(item.label)}
              icon={item.icon}
              active={pathname === path}
              shortcut={index < 8 ? shortcut(String(index + 1)) : undefined}
              sortable={sortable}
            />
          )}
        </SortableItem>
      </Fragment>
    )
  }

  const windowControls =
    decorated === false ? <WindowControls ref={windowControlsRef} /> : null

  return (
    <ThemeProvider theme={theme}>
      <MotionProvider>
        <NoticeManager position={verge?.notice_position} />
        <AnimatePresence>
          {paletteOpen && (
            <Suspense key="command-palette" fallback={null}>
              <CommandPalette onClose={() => setPaletteOpen(false)} />
            </Suspense>
          )}
        </AnimatePresence>
        <ServiceMigrationDialog />
        <SysproxyPrivilegeDialog />
        <Paper
          square
          elevation={0}
          className={`${OS} desktop-workspace layout${navCollapsed ? ' layout--nav-collapsed' : ''}`}
          onContextMenu={(e) => {
            if (
              OS === 'windows' &&
              !['input', 'textarea'].includes(
                e.currentTarget.tagName.toLowerCase(),
              ) &&
              !e.currentTarget.isContentEditable
            ) {
              e.preventDefault()
            }
          }}
        >
          {decorated === false && <WindowResizeHandles />}

          <div className="shell-bar" data-tauri-drag-region="true">
            <div className="shell-bar__side" data-tauri-drag-region="true">
              {OS === 'macos' && windowControls}
              <Tooltip title={`${contextLabel}  ${shortcut('B')}`}>
                <IconButton
                  size="small"
                  className="shell-context-toggle"
                  onClick={handleToggleNavCollapsed}
                  aria-label={contextLabel}
                  aria-pressed={!navCollapsed}
                >
                  <PanelLeft size={16} strokeWidth={1.8} />
                </IconButton>
              </Tooltip>
            </div>
            <ButtonBase
              className="shell-search"
              onClick={() => setPaletteOpen(true)}
              aria-label={text('搜索命令与节点', 'Search commands & nodes')}
            >
              <Search size={14} strokeWidth={2} />
              <span>{text('搜索命令与节点', 'Search commands & nodes')}</span>
              <kbd>{OS === 'macos' ? '⌘K' : 'Ctrl K'}</kbd>
            </ButtonBase>
            <div
              className="shell-bar__side shell-bar__side--end"
              data-tauri-drag-region="true"
            >
              <UpdateButton />
              {OS !== 'macos' && windowControls}
            </div>
          </div>

          <div className="shell-body">
            <nav
              className="shell-panel nav-rail"
              onContextMenu={handleMenuContextMenu}
            >
              {showLogo && (
                <div className="the-logo">
                  <BrandSealMark />
                </div>
              )}
              {menuUnlocked && (
                <div className="nav-rail__reorder">
                  {t('layout.components.navigation.menu.reorderMode')}
                </div>
              )}
              <ul className="nav-rail__items">
                <DragDropProvider
                  sensors={SENSORS}
                  onDragEnd={handleMenuDragEnd}
                >
                  {menuOrder.map(renderNavItem)}
                </DragDropProvider>
              </ul>
              <Menu
                open={Boolean(menuContextPosition)}
                onClose={handleMenuContextClose}
                anchorReference="anchorPosition"
                anchorPosition={menuContextPosition ?? undefined}
              >
                <MenuItem onClick={handleToggleNavCollapsed} dense>
                  {contextLabel}
                </MenuItem>
                <MenuItem
                  onClick={menuUnlocked ? handleLockMenu : handleUnlockMenu}
                  dense
                >
                  {menuUnlocked
                    ? t('layout.components.navigation.menu.lock')
                    : t('layout.components.navigation.menu.unlock')}
                </MenuItem>
                <MenuItem
                  onClick={handleResetMenuOrder}
                  dense
                  disabled={isDefaultOrder}
                >
                  {t('layout.components.navigation.menu.restoreDefaultOrder')}
                </MenuItem>
              </Menu>
            </nav>

            {!navCollapsed && <ContextPanel />}

            <main className="shell-panel page-panel">
              <BaseErrorBoundary>
                <Suspense fallback={null}>
                  <Outlet />
                </Suspense>
              </BaseErrorBoundary>
            </main>
          </div>
        </Paper>
      </MotionProvider>
    </ThemeProvider>
  )
}

export default Layout
