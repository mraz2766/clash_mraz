// Two interface styles share one shell and one set of token names.
// 彩色 (color): every page owns a hue, see `zones.ts`; it drives the accent only.
// 经典 (classic): the same shell on neutral greys with one fixed blue accent.
// Status colours (success, warning, error, info) never follow the page hue.
export type ThemeStyle = 'color' | 'classic'

export const resolveThemeStyle = (value?: string | null): ThemeStyle =>
  value === 'classic' ? 'classic' : 'color'

// Desktop system fonts; no downloaded platform fonts.
const font_family =
  '"Segoe UI Variable Text", "Segoe UI Variable", "Segoe UI", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei UI", "Helvetica Neue", Arial, sans-serif'

const colorLight = {
  primary_color: '#4B4BC6',
  on_primary: '#FFFFFF',
  secondary_color: '#666972',
  primary_text: '#1C1D21',
  secondary_text: '#474951',
  muted: '#666972',
  info_color: '#2F6FEB',
  error_color: '#D1352B',
  warning_color: '#A35E00',
  success_color: '#17904A',
  /** Window canvas behind the three panels. */
  canvas: '#F1F2F5',
  /** Panels: rail, context and content. */
  background_color: '#FAFAFB',
  /** Raised cards, menus and dialogs. */
  surface: '#FFFFFF',
  /** Recessed wells: segmented tracks, search fields, meters. */
  surface_container: '#ECEEF2',
  surface_subtle: '#F3F4F7',
  outline: 'rgba(20, 22, 28, 0.10)',
  outline_soft: 'rgba(20, 22, 28, 0.07)',
  hover: 'rgba(20, 22, 28, 0.045)',
  pressed: 'rgba(20, 22, 28, 0.08)',
  font_family,
}
type Palette = typeof colorLight

const colorDark: Palette = {
  ...colorLight,
  primary_color: '#9D9CF5',
  on_primary: '#101114',
  secondary_color: '#92949B',
  primary_text: '#ECECEE',
  secondary_text: '#B2B4BA',
  muted: '#92949B',
  info_color: '#7FA8FF',
  error_color: '#FF7A6E',
  warning_color: '#F5B94A',
  success_color: '#66D68E',
  canvas: '#101114',
  background_color: '#191A1E',
  surface: '#212227',
  surface_container: '#111215',
  surface_subtle: '#1D1E22',
  outline: 'rgba(255, 255, 255, 0.10)',
  outline_soft: 'rgba(255, 255, 255, 0.075)',
  hover: 'rgba(255, 255, 255, 0.05)',
  pressed: 'rgba(255, 255, 255, 0.09)',
}

const classicLight: Palette = {
  ...colorLight,
  primary_color: '#0969DA',
  secondary_color: '#656D76',
  primary_text: '#1F2328',
  secondary_text: '#3D434A',
  muted: '#656D76',
  info_color: '#0969DA',
  error_color: '#C62A2F',
  warning_color: '#9A5B00',
  success_color: '#16743A',
  canvas: '#ECECEA',
  background_color: '#F6F6F4',
  surface_container: '#E9EAE9',
  surface_subtle: '#F1F1EF',
}

const classicDark: Palette = {
  ...colorDark,
  primary_color: '#4897FF',
  on_primary: '#0E1116',
  secondary_color: '#9AA1A9',
  primary_text: '#E8E8E6',
  secondary_text: '#C9CBCF',
  muted: '#9AA1A9',
  info_color: '#4897FF',
  error_color: '#FF7B72',
  warning_color: '#FFBB4D',
  success_color: '#3FB964',
  canvas: '#161719',
  background_color: '#1C1D20',
  surface: '#26272B',
  surface_container: '#151619',
  surface_subtle: '#202124',
}

export const palettes: Record<ThemeStyle, Record<'light' | 'dark', Palette>> = {
  color: { light: colorLight, dark: colorDark },
  classic: { light: classicLight, dark: classicDark },
}
