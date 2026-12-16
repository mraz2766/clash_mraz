import { createTheme, Theme as MuiTheme, Shadows } from '@mui/material'
import {
  getCurrentWebviewWindow,
  WebviewWindow,
} from '@tauri-apps/api/webviewWindow'
import { Theme as TauriOsTheme } from '@tauri-apps/api/window'
import { useEffect, useLayoutEffect, useMemo } from 'react'

import { useVerge } from '@/hooks/use-verge'
import { desktopMotion, motionTokens } from '@/lib/motion'
import { palettes, resolveThemeStyle } from '@/pages/_theme'
import { materialComponents } from '@/pages/material-components'
import { useSetThemeMode, useThemeMode } from '@/services/states'

const CSS_INJECTION_SCOPE_ROOT = '[data-css-injection-root]'
const CSS_INJECTION_SCOPE_LIMIT =
  ':is(.monaco-editor .view-lines, .monaco-editor .view-line, .monaco-editor .margin, .monaco-editor .margin-view-overlays, .monaco-editor .view-overlays, .monaco-editor [class^="mtk"], .monaco-editor [class*=" mtk"])'
const TOP_LEVEL_AT_RULES = [
  '@charset',
  '@import',
  '@namespace',
  '@font-face',
  '@keyframes',
  '@counter-style',
  '@page',
  '@property',
  '@font-feature-values',
  '@color-profile',
]
let cssScopeSupport: boolean | null = null

const canUseCssScope = () => {
  if (cssScopeSupport !== null) {
    return cssScopeSupport
  }
  try {
    const testStyle = document.createElement('style')
    testStyle.textContent = '@scope (:root) { }'
    document.head.appendChild(testStyle)
    cssScopeSupport = !!testStyle.sheet?.cssRules?.length
    document.head.removeChild(testStyle)
  } catch {
    cssScopeSupport = false
  }
  return cssScopeSupport
}

const wrapCssInjectionWithScope = (css?: string) => {
  if (!css?.trim()) {
    return ''
  }
  const lowerCss = css.toLowerCase()
  const hasTopLevelOnlyRule = TOP_LEVEL_AT_RULES.some((rule) =>
    lowerCss.includes(rule),
  )
  if (hasTopLevelOnlyRule) {
    return null
  }
  const scopeRoot = CSS_INJECTION_SCOPE_ROOT
  const scopeLimit = CSS_INJECTION_SCOPE_LIMIT
  const scopedBlock = `@scope (${scopeRoot}) to (${scopeLimit}) {
${css}
}`
  return scopedBlock
}

/**
 * custom theme
 */
export const useCustomTheme = () => {
  const appWindow: WebviewWindow = useMemo(() => getCurrentWebviewWindow(), [])
  const { verge } = useVerge()
  const { theme_mode, theme_setting } = verge ?? {}
  const style = resolveThemeStyle(verge?.theme_style)
  const mode = useThemeMode()
  const dt = palettes[mode === 'light' ? 'light' : 'dark']
  // A colour chosen by the user beats the hue of the exit. Without one the
  // stylesheets derive the accent, so a node change never rebuilds the theme.
  const userAccent = theme_setting?.primary_color || ''
  const setMode = useSetThemeMode()
  const userBackgroundImage = theme_setting?.background_image || ''
  const hasUserBackground = !!userBackgroundImage

  useEffect(() => {
    if (theme_mode === 'light' || theme_mode === 'dark') {
      setMode(theme_mode)
    }
  }, [theme_mode, setMode])

  useEffect(() => {
    if (theme_mode !== 'system') {
      return
    }

    let isMounted = true

    const timerId = setTimeout(() => {
      if (!isMounted) return
      appWindow
        .theme()
        .then((systemTheme) => {
          if (isMounted && systemTheme) {
            setMode(systemTheme)
          }
        })
        .catch((err) => {
          console.error('Failed to get initial system theme:', err)
        })
    }, 0)

    const unlistenPromise = appWindow.onThemeChanged(({ payload }) => {
      if (isMounted) {
        setMode(payload)
      }
    })

    return () => {
      isMounted = false
      clearTimeout(timerId)
      unlistenPromise
        .then((unlistenFn) => {
          if (typeof unlistenFn === 'function') {
            unlistenFn()
          }
        })
        .catch((err) => {
          console.error('Failed to unlisten from theme changes:', err)
        })
    }
  }, [theme_mode, appWindow, setMode])

  useEffect(() => {
    if (theme_mode === undefined) {
      return
    }

    if (theme_mode === 'system') {
      appWindow.setTheme(null).catch((err) => {
        console.error(
          'Failed to set window theme to follow system (setTheme(null)):',
          err,
        )
      })
    } else if (mode) {
      appWindow.setTheme(mode as TauriOsTheme).catch((err) => {
        console.error(`Failed to set window theme to ${mode}:`, err)
      })
    }
  }, [mode, appWindow, theme_mode])

  const theme = useMemo(() => {
    const setting = theme_setting || {}
    let muiTheme: MuiTheme

    try {
      muiTheme = createTheme({
        breakpoints: {
          values: { xs: 0, sm: 650, md: 900, lg: 1200, xl: 1536 },
        },
        palette: {
          mode,
          divider: dt.outline,
          action: { hover: dt.hover },
          primary: userAccent
            ? { main: userAccent }
            : { main: dt.primary_text, contrastText: dt.canvas },
          secondary: { main: setting.secondary_color || dt.muted },
          info: { main: setting.info_color || dt.info_color },
          error: { main: setting.error_color || dt.error_color },
          warning: { main: setting.warning_color || dt.warning_color },
          success: { main: setting.success_color || dt.success_color },
          text: {
            primary: setting.primary_text || dt.primary_text,
            secondary: setting.secondary_text || dt.secondary_text,
          },
          background: {
            paper: dt.surface,
            default: dt.canvas,
          },
        },
        shadows: Array(25).fill('none') as Shadows,
        typography: {
          fontFamily: setting.font_family
            ? `${setting.font_family}, ${dt.font_family}`
            : dt.font_family,
        },
      })
    } catch (e) {
      console.error('Error creating MUI theme, falling back to defaults:', e)
      muiTheme = createTheme({
        breakpoints: {
          values: { xs: 0, sm: 650, md: 900, lg: 1200, xl: 1536 },
        },
        palette: {
          mode,
          divider: dt.outline,
          action: { hover: dt.hover },
          primary: { main: dt.primary_text, contrastText: dt.canvas },
          secondary: { main: dt.muted },
          info: { main: dt.info_color },
          error: { main: dt.error_color },
          warning: { main: dt.warning_color },
          success: { main: dt.success_color },
          text: { primary: dt.primary_text, secondary: dt.secondary_text },
          background: {
            paper: dt.surface,
            default: dt.canvas,
          },
        },
        typography: { fontFamily: dt.font_family },
      })
    }

    muiTheme = createTheme(muiTheme, {
      shape: { borderRadius: 4 },
      transitions: {
        duration: {
          shortest: desktopMotion.fast,
          shorter: desktopMotion.fast,
          short: desktopMotion.standard,
          standard: desktopMotion.dialog,
          enteringScreen: desktopMotion.dialog,
          leavingScreen: desktopMotion.exit,
        },
        easing: {
          easeInOut: desktopMotion.easing,
          easeOut: desktopMotion.easing,
        },
      },
      typography: {
        h4: { fontSize: 20, fontWeight: 600 },
        h5: { fontSize: 20, fontWeight: 600 },
        h6: { fontSize: 14, fontWeight: 600 },
        subtitle1: { fontSize: 14, fontWeight: 500 },
        subtitle2: { fontSize: 13, fontWeight: 500 },
        body1: { fontSize: 14, fontWeight: 400 },
        body2: { fontSize: 13, fontWeight: 400 },
        caption: { fontSize: 12, fontWeight: 400 },
        button: { fontSize: 13, fontWeight: 500 },
      },
      components: materialComponents,
    })

    return muiTheme
  }, [mode, theme_setting, dt, userAccent])

  // Every colour the stylesheets use comes from these root variables.
  useLayoutEffect(() => {
    const setting = theme_setting || {}
    const { palette } = theme
    const rootEle = document.documentElement
    rootEle.setAttribute('data-theme', mode)
    rootEle.setAttribute('data-style', style)
    rootEle.setAttribute('data-css-injection-root', 'true')
    const tokens: Record<string, string> = {
      ...motionTokens,
      '--canvas': dt.canvas,
      '--stage-neutral': dt.stage,
      '--track': dt.track,
      '--md-bg': dt.canvas,
      '--md-surface': dt.surface,
      '--md-surface-container': dt.surface_container,
      '--md-surface-subtle': dt.surface_subtle,
      '--md-text-primary': palette.text.primary,
      '--md-text-secondary': palette.text.secondary,
      '--md-text-muted': dt.muted,
      '--md-outline': dt.outline,
      '--md-outline-soft': dt.outline_soft,
      '--md-hover': dt.hover,
      '--md-pressed': dt.pressed,
      '--md-success': palette.success.main,
      '--md-warning': palette.warning.main,
      '--md-error': palette.error.main,
      '--md-info': palette.info.main,
      '--user-background-image': hasUserBackground
        ? `url('${userBackgroundImage}')`
        : 'none',
      '--background-blend-mode': setting.background_blend_mode || 'normal',
      '--background-opacity':
        setting.background_opacity !== undefined
          ? String(setting.background_opacity)
          : '1',
    }
    for (const [name, value] of Object.entries(tokens))
      rootEle.style.setProperty(name, value)
    rootEle.style.setProperty('color-scheme', mode)
    if (userAccent) {
      rootEle.style.setProperty('--accent', userAccent)
      rootEle.style.setProperty('--on-accent', palette.primary.contrastText)
    } else {
      rootEle.style.removeProperty('--accent')
      rootEle.style.removeProperty('--on-accent')
    }

    let styleElement = document.querySelector('style#verge-theme')
    if (!styleElement) {
      styleElement = document.createElement('style')
      styleElement.id = 'verge-theme'
      document.head.appendChild(styleElement!)
    }

    if (styleElement) {
      let scopedCss: string | null = null
      if (canUseCssScope() && setting.css_injection) {
        scopedCss = wrapCssInjectionWithScope(setting.css_injection)
      }
      const effectiveInjectedCss = scopedCss ?? setting.css_injection ?? ''
      const globalStyles = `
        /* 背景图处理 */
        body {
          font-family: ${theme.typography.fontFamily};
          background-color: var(--canvas);
          ${
            hasUserBackground
              ? `
            background-image: var(--user-background-image);
            background-size: cover;
            background-position: center;
            background-attachment: fixed;
            background-blend-mode: var(--background-blend-mode);
            opacity: var(--background-opacity);
          `
              : ''
          }
        }

      `

      styleElement.innerHTML = effectiveInjectedCss + globalStyles
    }
  }, [
    dt,
    hasUserBackground,
    mode,
    style,
    theme,
    theme_setting,
    userAccent,
    userBackgroundImage,
  ])

  return { theme }
}
