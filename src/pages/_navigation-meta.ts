export type NavGroup = 'OVERVIEW' | 'NETWORK' | 'SYSTEM'

export const navigationItems = {
  home: {
    label: 'layout.components.navigation.tabs.home',
    path: '/',
    group: 'OVERVIEW' as NavGroup,
  },
  proxies: {
    label: 'layout.components.navigation.tabs.proxies',
    path: '/proxies',
    group: 'OVERVIEW' as NavGroup,
  },
  profiles: {
    label: 'layout.components.navigation.tabs.profiles',
    path: '/profile',
    group: 'OVERVIEW' as NavGroup,
  },
  connections: {
    label: 'layout.components.navigation.tabs.connections',
    path: '/connections',
    group: 'NETWORK' as NavGroup,
  },
  rules: {
    label: 'layout.components.navigation.tabs.rules',
    path: '/rules',
    group: 'NETWORK' as NavGroup,
  },
  logs: {
    label: 'layout.components.navigation.tabs.logs',
    path: '/logs',
    group: 'NETWORK' as NavGroup,
  },
  unlock: {
    label: 'layout.components.navigation.tabs.unlock',
    path: '/unlock',
    group: 'NETWORK' as NavGroup,
  },
  settings: {
    label: 'layout.components.navigation.tabs.settings',
    path: '/settings',
    group: 'SYSTEM' as NavGroup,
  },
} as const
