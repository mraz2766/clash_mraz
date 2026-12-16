import { useDesktopText } from '@/hooks/use-desktop-text'
import { useGroupsDelays } from '@/hooks/use-group-delays'
import { useIconCache } from '@/hooks/use-icon-cache'
import { useNodeTitle } from '@/hooks/use-node-title'
import { useVerge } from '@/hooks/use-verge'
import { useProxiesData } from '@/providers/app-data-context'
import { findCurrentGroupMember, type ProxyGroupView } from '@/types/proxy-view'
import { classifyDelay } from '@/utils/delay'
import { stripLeadingEmoji } from '@/utils/display'

import { setFocusedGroup } from './focused-group'

const GroupIcon = ({ group }: { group: ProxyGroupView }) => {
  const cached = useIconCache({
    icon: group.icon,
    cacheKey: group.name.replaceAll(' ', ''),
    enabled: true,
  })
  const icon = group.icon?.trim() ?? ''
  const src = icon.startsWith('<svg')
    ? `data:image/svg+xml;base64,${btoa(icon)}`
    : icon.startsWith('http')
      ? cached || icon
      : icon
  return <img src={src} alt="" />
}

const hasIcon = (group: ProxyGroupView) =>
  /^(http|data|<svg)/.test(group.icon?.trim() ?? '')

interface Props {
  groups: ProxyGroupView[]
  current: string
  timeout: number
  onOpen: () => void
}

// Where the remaining groups send their traffic. Picking one puts it on the
// board and the stage.
export const OtherGroups = ({ groups, current, timeout, onOpen }: Props) => {
  const text = useDesktopText()
  const title = useNodeTitle()
  const { verge } = useVerge()
  const { proxyView } = useProxiesData()
  const others = groups.filter(({ name }) => name !== current)
  const delays = useGroupsDelays(others.map(({ name }) => name))
  const showIcons = verge?.enable_group_icon ?? true
  if (others.length === 0 || !proxyView) return null
  return (
    <section className="board-rows">
      <header>
        <h2>{text('其他代理组', 'Other groups')}</h2>
      </header>
      {others.map((group) => {
        const member = findCurrentGroupMember(proxyView, group)?.member
        const delay = member ? (delays.get(group.name)?.of(member) ?? -1) : -1
        const state = classifyDelay(delay, timeout)
        const failed = state === 'timeout' || state === 'error'
        return (
          <button
            key={group.name}
            type="button"
            className="board-row"
            onClick={() => {
              setFocusedGroup(group.name)
              onOpen()
            }}
          >
            <span>
              {showIcons && hasIcon(group) && <GroupIcon group={group} />}
              {stripLeadingEmoji(group.name)}
            </span>
            <span>{group.now ? title(group.now) : group.type}</span>
            <span
              data-quiet={!failed || undefined}
              data-failed={failed || undefined}
            >
              {state === 'measured'
                ? `${delay} ${text('毫秒', 'ms')}`
                : failed
                  ? text('超时', 'Timeout')
                  : ''}
            </span>
          </button>
        )
      })}
    </section>
  )
}
