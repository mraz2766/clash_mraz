import {
  ArrowUpRight,
  FileStack,
  Globe,
  Home,
  ListFilter,
  ScrollText,
  Settings,
  ShieldCheck,
} from 'lucide-react'
import { type ComponentType, type ReactNode } from 'react'

import ConnectionsSvg from '@/assets/image/itemicon/connections.svg?react'
import HomeSvg from '@/assets/image/itemicon/home.svg?react'
import LogsSvg from '@/assets/image/itemicon/logs.svg?react'
import ProfilesSvg from '@/assets/image/itemicon/profiles.svg?react'
import ProxiesSvg from '@/assets/image/itemicon/proxies.svg?react'
import RulesSvg from '@/assets/image/itemicon/rules.svg?react'
import SettingsSvg from '@/assets/image/itemicon/settings.svg?react'
import UnlockSvg from '@/assets/image/itemicon/unlock.svg?react'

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
  icon: ReactNode[]
  Component: ComponentType
}

export const navItems: NavigationItem[] = [
  {
    ...navigationItems.home,
    icon: [
      <Home key="lucide" size={16} strokeWidth={1.75} />,
      <HomeSvg key="svg" />,
    ],
    Component: HomePage,
  },
  {
    ...navigationItems.proxies,
    icon: [
      <Globe key="lucide" size={16} strokeWidth={1.75} />,
      <ProxiesSvg key="svg" />,
    ],
    Component: ProxyPage,
  },
  {
    ...navigationItems.profiles,
    icon: [
      <FileStack key="lucide" size={16} strokeWidth={1.75} />,
      <ProfilesSvg key="svg" />,
    ],
    Component: ProfilePage,
  },
  {
    ...navigationItems.connections,
    icon: [
      <ArrowUpRight key="lucide" size={16} strokeWidth={1.75} />,
      <ConnectionsSvg key="svg" />,
    ],
    Component: ConnectionsPage,
  },
  {
    ...navigationItems.rules,
    icon: [
      <ListFilter key="lucide" size={16} strokeWidth={1.75} />,
      <RulesSvg key="svg" />,
    ],
    Component: RulesPage,
  },
  {
    ...navigationItems.logs,
    icon: [
      <ScrollText key="lucide" size={16} strokeWidth={1.75} />,
      <LogsSvg key="svg" />,
    ],
    Component: LogsPage,
  },
  {
    ...navigationItems.unlock,
    icon: [
      <ShieldCheck key="lucide" size={16} strokeWidth={1.75} />,
      <UnlockSvg key="svg" />,
    ],
    Component: UnlockPage,
  },
  {
    ...navigationItems.settings,
    icon: [
      <Settings key="lucide" size={16} strokeWidth={1.75} />,
      <SettingsSvg key="svg" />,
    ],
    Component: SettingPage,
  },
]
