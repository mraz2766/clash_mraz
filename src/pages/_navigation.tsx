import {
  ArrowLeftRight,
  Gauge,
  Layers,
  LayoutDashboard,
  ListFilter,
  type LucideIcon,
  ScrollText,
  Settings,
  Waypoints,
} from 'lucide-react'
import type { ComponentType } from 'react'

import {
  ConnectionsPage,
  LogsPage,
  ProfilePage,
  ProxyPage,
  RulesPage,
  SettingPage,
  UnlockPage,
} from './_lazy-pages'
import { type NavGroup, navigationItems } from './_navigation-meta'
import HomePage from './home'

type NavigationItem = {
  label: (typeof navigationItems)[keyof typeof navigationItems]['label']
  path: string
  group: NavGroup
  icon: LucideIcon
  Component: ComponentType
}

export const navItems: NavigationItem[] = [
  {
    ...navigationItems.home,
    icon: LayoutDashboard,
    Component: HomePage,
  },
  {
    ...navigationItems.proxies,
    icon: Waypoints,
    Component: ProxyPage,
  },
  {
    ...navigationItems.profiles,
    icon: Layers,
    Component: ProfilePage,
  },
  {
    ...navigationItems.connections,
    icon: ArrowLeftRight,
    Component: ConnectionsPage,
  },
  {
    ...navigationItems.rules,
    icon: ListFilter,
    Component: RulesPage,
  },
  {
    ...navigationItems.logs,
    icon: ScrollText,
    Component: LogsPage,
  },
  {
    ...navigationItems.unlock,
    icon: Gauge,
    Component: UnlockPage,
  },
  {
    ...navigationItems.settings,
    icon: Settings,
    Component: SettingPage,
  },
]
