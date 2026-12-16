import { ThemeProvider } from '@mui/material'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { AnimatePresence } from 'motion/react'
import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useLocation, useNavigate } from 'react-router'

import { BaseErrorBoundary } from '@/components/base'
import { MotionProvider } from '@/components/base/motion-provider'
import { ExitProvider } from '@/components/exit/exit-provider'
import { Stage } from '@/components/exit/stage'
import { NoticeManager } from '@/components/layout/notice-manager'
import { ServiceMigrationDialog } from '@/components/layout/service-migration-dialog'
import { SysproxyPrivilegeDialog } from '@/components/layout/sysproxy-privilege-dialog'
import { TitleBar } from '@/components/layout/title-bar'
import {
  WindowControls,
  WindowResizeHandles,
} from '@/components/layout/window-controller'
import { useI18n } from '@/hooks/use-i18n'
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
import { navigationItems } from './_navigation-meta'
import { preloadPages } from './_page-loaders'

import 'dayjs/locale/ru'
import 'dayjs/locale/zh-cn'

dayjs.extend(relativeTime)

// Loaded on first open so the palette never weighs on startup.
const CommandPalette = lazy(() => import('@/components/layout/command-palette'))

const OS = getSystem()
// Settings has its own place at the right of the bar.
const TABS = navItems.filter(
  ({ path }) => path !== navigationItems.settings.path,
)

const Layout = () => {
  const { t } = useTranslation()
  const { theme } = useCustomTheme()
  const { verge, mutateVerge, patchVerge } = useVerge()
  const { proxyView } = useProxiesData()
  const { isCoreDataPending } = useCoreDataStatus()
  const { language } = verge ?? {}
  const { switchLanguage } = useI18n()
  const navigate = useNavigate()
  const onExit = useLocation().pathname === '/'

  const [reordering, setReordering] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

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
    enabled: reordering,
    items: TABS,
    storedOrder: verge?.menu_order,
    onOptimisticUpdate: handleMenuOrderOptimisticUpdate,
    onPersist: handleMenuOrderPersist,
  })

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
  }, [menuOrder, navigate])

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
        <div
          className={`${OS} desktop-workspace`}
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
          <ExitProvider>
            <Stage />
            <TitleBar
              order={menuOrder}
              items={navItemMap}
              isDefaultOrder={isDefaultOrder}
              reordering={reordering}
              onReordering={setReordering}
              onDragEnd={handleMenuDragEnd}
              onResetOrder={() => void resetMenuOrder()}
              onSearch={() => setPaletteOpen(true)}
              controls={decorated === false ? <WindowControls /> : null}
            />
            <main className="page-panel" data-exit-page={onExit || undefined}>
              <BaseErrorBoundary>
                <Suspense fallback={null}>
                  <Outlet />
                </Suspense>
              </BaseErrorBoundary>
            </main>
          </ExitProvider>
        </div>
      </MotionProvider>
    </ThemeProvider>
  )
}

export default Layout
