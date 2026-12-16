// Two interface styles share every layout and every neutral.
// 彩色 (color): the exit's region lends its hue to the stage and the accent.
// 经典 (classic): the same interface in ink only.
// Status colours (success, warning, error, info) never follow the exit.
export type ThemeStyle = 'color' | 'classic'

export const resolveThemeStyle = (value?: string | null): ThemeStyle =>
  value === 'classic' ? 'classic' : 'color'

// Desktop system fonts; no downloaded platform fonts.
const font_family =
  '"Segoe UI Variable Text", "Segoe UI Variable", "Segoe UI", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei UI", "Helvetica Neue", Arial, sans-serif'

const light = {
  /** The whole window; pages lie on it directly. */
  canvas: '#F7F7F5',
  /** Menus and dialogs, the only things above the canvas. */
  surface: '#FFFFFF',
  surface_container: '#ECECEA',
  surface_subtle: '#F1F1EF',
  primary_text: '#191A1C',
  secondary_text: '#585A5F',
  muted: '#73757A',
  outline: 'rgba(20, 21, 24, 0.18)',
  outline_soft: 'rgba(20, 21, 24, 0.11)',
  hover: 'rgba(20, 21, 24, 0.055)',
  pressed: 'rgba(20, 21, 24, 0.09)',
  track: 'rgba(20, 21, 24, 0.14)',
  /** The stage without a region hue. */
  stage: '#222326',
  info_color: '#28418C',
  error_color: '#B3261E',
  warning_color: '#8A5200',
  success_color: '#1B6B3A',
  font_family,
}
type Palette = typeof light

const dark: Palette = {
  canvas: '#17181A',
  surface: '#232427',
  surface_container: '#26282B',
  surface_subtle: '#1E1F22',
  primary_text: '#EDEDEB',
  secondary_text: '#B4B6BA',
  muted: '#92959A',
  outline: 'rgba(255, 255, 255, 0.18)',
  outline_soft: 'rgba(255, 255, 255, 0.11)',
  hover: 'rgba(255, 255, 255, 0.065)',
  pressed: 'rgba(255, 255, 255, 0.1)',
  track: 'rgba(255, 255, 255, 0.17)',
  stage: '#303236',
  info_color: '#9DB4F5',
  error_color: '#FF8A80',
  warning_color: '#F0B35B',
  success_color: '#7FCB98',
  font_family,
}

export const palettes = { light, dark }
