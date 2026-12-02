import { DragDropProvider, KeyboardSensor, PointerSensor } from '@dnd-kit/react'
import { SearchRounded } from '@mui/icons-material'
import {
  Box,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Paper,
  ThemeProvider,
  Tooltip,
} from '@mui/material'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { AnimatePresence } from 'motion/react'
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useNavigate } from 'react-router'

import { BaseErrorBoundary, SortableItem } from '@/components/base'
import { MotionProvider } from '@/components/base/motion-provider'
import { LayoutItem } from '@/components/layout/layout-item'
import { LayoutTraffic } from '@/components/layout/layout-traffic'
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
import { useThemeMode } from '@/services/states'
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

// Thin outline glyph for the sidebar toggle: a panel with its left column,
// drawn at stroke weight so it sits quietly beside text instead of a solid block.
const SidebarToggleIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.25"
    aria-hidden="true"
  >
    <rect x="2" y="3" width="12" height="10" rx="2" />
    <path d="M6.5 3v10" />
  </svg>
)
const SENSORS = [PointerSensor, KeyboardSensor]

const Layout = () => {
  const mode = useThemeMode()
  const { t } = useTranslation()
  const { theme } = useCustomTheme()
  const { verge, mutateVerge, patchVerge } = useVerge()
  const { language } = verge ?? {}
  const navCollapsed = verge?.collapse_navbar ?? false
  const { showLogo } = useLogoPreference()
  const { switchLanguage } = useI18n()
  const text = useDesktopText()
  const navigate = useNavigate()
  const themeReady = useMemo(() => Boolean(theme), [theme])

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

  const customTitlebar = useMemo(
    () =>
      decorated === false ? (
        <div className="the_titlebar">
          <div
            className="the_titlebar-drag-region"
            data-tauri-drag-region="true"
          />
          <WindowControls ref={windowControlsRef} />
        </div>
      ) : null,
    [decorated],
  )

  useLoadingOverlay(themeReady)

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

  if (!themeReady) {
    return (
      <div
        style={{
          width: '100vw',
          height: '100vh',
          background: mode === 'light' ? '#fff' : '#181a1b',
          transition: 'background 0.2s',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: mode === 'light' ? '#333' : '#fff',
        }}
      ></div>
    )
  }

  // Navigation menu items
  const navMenuItems = menuOrder.map((path, index) => {
    const item = navItemMap.get(path)
    if (!item) return null

    return (
      <SortableItem
        key={item.path}
        id={item.path}
        index={index}
        disabled={!menuUnlocked}
      >
        {(sortable) => (
          <LayoutItem to={item.path} icon={item.icon} sortable={sortable}>
            {t(item.label)}
          </LayoutItem>
        )}
      </SortableItem>
    )
  })

  return (
    <ThemeProvider theme={theme}>
      <MotionProvider>
        {/* 左侧底部窗口控制按钮 */}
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
          style={{
            borderTopLeftRadius: '0px',
            borderTopRightRadius: '0px',
          }}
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
          sx={[
            ({ palette }) => ({ bgcolor: palette.background.default }),
            OS === 'linux'
              ? {
                  borderRadius: '8px',
                  width: '100vw',
                  height: '100vh',
                }
              : {},
          ]}
        >
          {decorated === false && <WindowResizeHandles />}

          {/* Custom titlebar - rendered only when decorated is false, memoized for performance */}
          {customTitlebar}

          <div className="layout-content">
            <div className="layout-content__left">
              {(!navCollapsed || showLogo) && (
                <div
                  className="the-logo"
                  data-show-logo={showLogo}
                  data-tauri-drag-region="false"
                >
                  <div
                    data-tauri-drag-region="true"
                    style={{
                      height: '30px',
                      alignItems: 'center',
                      gap: '8px',
                      display: 'flex',
                      justifyContent: 'flex-start',
                    }}
                  >
                    {showLogo && <BrandSealMark />}
                    <UpdateButton className="the-newbtn" />
                  </div>
                </div>
              )}

              <div
                className="workspace-window-toolbar"
                data-tauri-drag-region="true"
              >
                {!navCollapsed && (
                  <button
                    type="button"
                    className="sidebar-search-pill"
                    onClick={() => setPaletteOpen(true)}
                    aria-label={text('搜索', 'Search')}
                  >
                    <SearchRounded sx={{ fontSize: 16 }} />
                    <span className="sidebar-search-label">
                      {text('搜索命令与节点', 'Search commands')}
                    </span>
                    <kbd className="sidebar-search-kbd">
                      {OS === 'macos' ? '⌘K' : 'Ctrl K'}
                    </kbd>
                  </button>
                )}
                <Tooltip
                  title={`${t(navCollapsed ? 'layout.components.navigation.menu.expandNavBar' : 'layout.components.navigation.menu.collapseNavBar')} (${OS === 'macos' ? '⌘' : 'Ctrl+'}B)`}
                >
                  <IconButton
                    size="small"
                    className="sidebar-toggle"
                    onClick={handleToggleNavCollapsed}
                    aria-label={t(
                      navCollapsed
                        ? 'layout.components.navigation.menu.expandNavBar'
                        : 'layout.components.navigation.menu.collapseNavBar',
                    )}
                  >
                    <SidebarToggleIcon />
                  </IconButton>
                </Tooltip>
              </div>

              {menuUnlocked && (
                <Box
                  sx={(theme) => ({
                    px: 1.5,
                    py: 0.75,
                    mx: 'auto',
                    mb: 1,
                    maxWidth: 250,
                    borderRadius: 1.5,
                    fontSize: 12,
                    fontWeight: 600,
                    textAlign: 'center',
                    color: theme.palette.warning.contrastText,
                    bgcolor:
                      theme.palette.mode === 'light'
                        ? theme.palette.warning.main
                        : theme.palette.warning.dark,
                  })}
                >
                  {t('layout.components.navigation.menu.reorderMode')}
                </Box>
              )}

              {/* Navigation menu */}
              <List className="the-menu" onContextMenu={handleMenuContextMenu}>
                {navCollapsed && (
                  <ListItem
                    sx={{ maxWidth: 250, mx: 'auto', padding: '1px 0px' }}
                  >
                    <Tooltip
                      title={`${text('搜索', 'Search')} (${OS === 'macos' ? '⌘' : 'Ctrl+'}K)`}
                      placement="right"
                    >
                      <ListItemButton
                        className="md-nav-item sidebar-search-item"
                        onClick={() => setPaletteOpen(true)}
                        aria-label={text('搜索', 'Search')}
                        sx={{
                          borderRadius: 'var(--radius-control)',
                          minHeight: 32,
                          cursor: 'pointer',
                          '& .MuiSvgIcon-root': { fontSize: 18 },
                        }}
                      >
                        <ListItemIcon
                          sx={{
                            color: 'text.secondary',
                            minWidth: 30,
                            cursor: 'inherit',
                          }}
                        >
                          <SearchRounded />
                        </ListItemIcon>
                      </ListItemButton>
                    </Tooltip>
                  </ListItem>
                )}
                <DragDropProvider
                  sensors={SENSORS}
                  onDragEnd={handleMenuDragEnd}
                >
                  {navMenuItems}
                </DragDropProvider>
              </List>

              <Menu
                open={Boolean(menuContextPosition)}
                onClose={handleMenuContextClose}
                anchorReference="anchorPosition"
                anchorPosition={
                  menuContextPosition
                    ? {
                        top: menuContextPosition.top,
                        left: menuContextPosition.left,
                      }
                    : undefined
                }
                transitionDuration={200}
                slotProps={{
                  list: {
                    sx: { py: 0.5 },
                  },
                }}
              >
                <MenuItem onClick={handleToggleNavCollapsed} dense>
                  {navCollapsed
                    ? t('layout.components.navigation.menu.expandNavBar')
                    : t('layout.components.navigation.menu.collapseNavBar')}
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

              <div className="the-traffic">
                <LayoutTraffic />
              </div>
            </div>

            <div className="layout-content__right">
              <div className="the-bar"></div>
              <div className="the-content">
                <BaseErrorBoundary>
                  <Suspense fallback={null}>
                    <Outlet />
                  </Suspense>
                </BaseErrorBoundary>
              </div>
            </div>
          </div>
        </Paper>
      </MotionProvider>
    </ThemeProvider>
  )
}

export default Layout
