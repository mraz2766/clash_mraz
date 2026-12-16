import { navigationItems } from './_navigation-meta'

/** One hue per destination: the rail tile, and the accent readable on panels. */
export interface Zone {
  tile: string
  light: string
  dark: string
}

const ZONES: Record<string, Zone> = {
  [navigationItems.home.path]: {
    tile: '#5B5BD6',
    light: '#4B4BC6',
    dark: '#9D9CF5',
  },
  [navigationItems.proxies.path]: {
    tile: '#2F6FEB',
    light: '#255FD6',
    dark: '#7FA8FF',
  },
  [navigationItems.profiles.path]: {
    tile: '#12A68F',
    light: '#0B7F70',
    dark: '#4FD1BC',
  },
  [navigationItems.connections.path]: {
    tile: '#EF6C2F',
    light: '#C4501A',
    dark: '#FF9C6E',
  },
  [navigationItems.rules.path]: {
    tile: '#8E5BD8',
    light: '#7A48C6',
    dark: '#BC9BFF',
  },
  [navigationItems.logs.path]: {
    tile: '#56697D',
    light: '#43566A',
    dark: '#A9BED3',
  },
  [navigationItems.unlock.path]: {
    tile: '#DD4A8C',
    light: '#C0306F',
    dark: '#FF85B5',
  },
  [navigationItems.settings.path]: {
    tile: '#7A7F8A',
    light: '#4B4BC6',
    dark: '#9D9CF5',
  },
}

export const zoneOf = (pathname: string): Zone =>
  ZONES[pathname] ?? ZONES[navigationItems.home.path]
