import { Menu, MenuItem } from '@mui/material'
import { useDebounceFn, useLockFn } from 'ahooks'
import { Check, ChevronDown, Ellipsis } from 'lucide-react'
import {
  lazy,
  type MouseEvent,
  type ReactNode,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

import { BaseLoading, BaseSearchBox, type SearchState } from '@/components/base'
import { ClashModeCard } from '@/components/home/clash-mode-card'
import { ProviderDialog } from '@/components/proxy/provider-dialog'
import { ProxyEmptyState } from '@/components/proxy/proxy-empty-state'
import {
  resolveEmptyListReason,
  resolveProxyListState,
} from '@/components/proxy/proxy-empty-state-model'
import {
  filterSort,
  type ProxySortType,
  resolveOccurrences,
} from '@/components/proxy/use-filter-sort'
import {
  DEFAULT_STATE,
  useHeadStateNew,
} from '@/components/proxy/use-head-state'
import ProxyControlSwitches from '@/components/shared/proxy-control-switches'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useGroupDelays } from '@/hooks/use-group-delays'
import { useProfiles } from '@/hooks/use-profiles'
import { useVerge } from '@/hooks/use-verge'
import { useProxiesData, useSystemData } from '@/providers/app-data-context'
import {
  entry_lightweight_mode,
  updateProxyChainConfigInRuntime,
} from '@/services/cmds'
import delayManager from '@/services/delay'
import { showNotice } from '@/services/notice-service'
import type { ProxyGroupView, ResolvedProxyMember } from '@/types/proxy-view'
import { classifyDelay, DEFAULT_DELAY_URL } from '@/utils/delay'
import { stripLeadingEmoji } from '@/utils/display'

import { ExitAlerts } from './exit-alerts'
import { useExit } from './exit-context'
import { setFocusedGroup } from './focused-group'
import { NodeCard } from './node-card'
import { OtherGroups } from './other-groups'
import { RecentConnections } from './recent-connections'
import { RegionBoard } from './region-board'
import { RouteInspector } from './route-inspector'

const ChainEditor = lazy(() =>
  import('./chain-editor').then((module) => ({ default: module.ChainEditor })),
)

// The group on the board, and the way to the other ones.
const GroupTitle = ({ group }: { group: ProxyGroupView }) => {
  const { groups } = useExit()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const title = stripLeadingEmoji(group.name)
  if (groups.length < 2) return <h2>{title}</h2>
  return (
    <h2>
      <button
        type="button"
        className="title-menu"
        aria-haspopup="menu"
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        {title}
        <ChevronDown size={16} strokeWidth={1.8} />
      </button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        slotProps={{ paper: { sx: { maxHeight: 420 } } }}
      >
        {groups.map(({ name }) => (
          <MenuItem
            key={name}
            selected={name === group.name}
            sx={{ gap: 3, justifyContent: 'space-between' }}
            onClick={() => {
              setAnchor(null)
              setFocusedGroup(name)
            }}
          >
            {stripLeadingEmoji(name)}
            {name === group.name && <Check size={14} strokeWidth={2} />}
          </MenuItem>
        ))}
      </Menu>
    </h2>
  )
}

interface GroupBoardProps {
  group: ProxyGroupView
  /** Menu entries that do not belong to one group. */
  extraItems: (close: () => void) => ReactNode
}

const GroupBoard = ({ group, extraItems }: GroupBoardProps) => {
  const { t } = useTranslation()
  const text = useDesktopText()
  const { proxyView } = useProxiesData()
  const { verge } = useVerge()
  const { timeout, testing, testGroup, select } = useExit()
  const delays = useGroupDelays(group.name)
  const [headStates, setHeadState] = useHeadStateNew()
  const head = headStates[group.name] ?? DEFAULT_STATE
  const patchHead = (patch: Partial<typeof head>) =>
    setHeadState(group.name, patch)

  const [menu, setMenu] = useState<HTMLElement | null>(null)
  const [filtering, setFiltering] = useState(false)
  const [inspected, setInspected] = useState<{
    member: ResolvedProxyMember
    anchor: HTMLElement
  } | null>(null)

  const defaultUrl = verge?.default_latency_test?.trim() || DEFAULT_DELAY_URL
  const { testUrl } = head
  useEffect(() => {
    delayManager.setUrl(
      group.name,
      testUrl.trim() || group.testUrl || defaultUrl,
    )
  }, [defaultUrl, group.name, group.testUrl, testUrl])

  const occurrences = useMemo(
    () => (proxyView ? resolveOccurrences(proxyView, group) : []),
    [group, proxyView],
  )
  const failed = useMemo(
    () =>
      occurrences.filter(({ member }) => {
        const state = classifyDelay(delays.of(member), timeout)
        return state === 'timeout' || state === 'error'
      }).length,
    [delays, occurrences, timeout],
  )
  const members = useMemo(
    () =>
      // Read through the manager, so a settled test has to run this again.
      delays &&
      filterSort(
        occurrences,
        group.name,
        head.filterText,
        head.sortType,
        timeout,
        {
          matchCase: head.filterMatchCase,
          matchWholeWord: head.filterMatchWholeWord,
          useRegularExpression: head.filterUseRegularExpression,
        },
      ),
    [delays, group.name, head, occurrences, timeout],
  )

  const { run: applyFilter, flush } = useDebounceFn(
    (state: SearchState) =>
      patchHead({
        filterText: state.text,
        filterMatchCase: state.matchCase,
        filterMatchWholeWord: state.matchWholeWord,
        filterUseRegularExpression: state.useRegularExpression,
      }),
    { wait: 180 },
  )
  useEffect(() => () => flush(), [flush])

  const showFilter = filtering || head.filterText !== ''
  const showUrl = head.textState === 'url'
  const closeFilter = () => {
    flush()
    patchHead({ filterText: '' })
    setFiltering(false)
  }
  const choose = (run: () => void) => () => {
    setMenu(null)
    run()
  }
  const sorts: [ProxySortType, string][] = [
    [1, t('proxies.page.tooltips.sortDelay')],
    [0, t('proxies.page.tooltips.sortDefault')],
    [2, t('proxies.page.tooltips.sortName')],
  ]

  return (
    <div className="board-group" role="group" aria-label={group.name}>
      <div className="board-head">
        <GroupTitle group={group} />
        <span className="board-count">
          {text(`${occurrences.length} 个`, `${occurrences.length} nodes`)}
          {failed > 0 && text(`，${failed} 个超时`, `, ${failed} timed out`)}
        </span>
        <div className="board-actions">
          <button
            type="button"
            className="text-button"
            aria-pressed={showFilter}
            onClick={() => (showFilter ? closeFilter() : setFiltering(true))}
          >
            {showFilter
              ? text('取消筛选', 'Clear filter')
              : text('筛选', 'Filter')}
          </button>
          <button
            type="button"
            className="text-button"
            data-strong
            disabled={testing}
            onClick={testGroup}
          >
            {testing
              ? text('正在测速', 'Testing')
              : text('全部测速', 'Test all')}
          </button>
          <button
            type="button"
            className="text-button"
            aria-label={text('更多操作', 'More actions')}
            title={text('更多操作', 'More actions')}
            aria-haspopup="menu"
            aria-expanded={Boolean(menu)}
            onClick={(event) => setMenu(event.currentTarget)}
          >
            <Ellipsis size={18} strokeWidth={1.8} />
          </button>
        </div>
        <Menu
          anchorEl={menu}
          open={Boolean(menu)}
          onClose={() => setMenu(null)}
        >
          {sorts.map(([value, label]) => (
            <MenuItem
              key={value}
              selected={head.sortType === value}
              sx={{ gap: 3, justifyContent: 'space-between' }}
              onClick={choose(() => patchHead({ sortType: value }))}
            >
              {label}
              {head.sortType === value && <Check size={14} strokeWidth={2} />}
            </MenuItem>
          ))}
          <MenuItem
            divider
            onClick={choose(() => patchHead({ textState: 'url' }))}
          >
            {t('proxies.page.tooltips.delayCheckUrl')}
          </MenuItem>
          {extraItems(() => setMenu(null))}
        </Menu>
      </div>

      {showFilter && (
        <div className="board-field">
          <BaseSearchBox
            defaultValue={head.filterText}
            matchCase={head.filterMatchCase}
            matchWholeWord={head.filterMatchWholeWord}
            useRegularExpression={head.filterUseRegularExpression}
            placeholder={text('节点名或协议', 'Node name or type')}
            onSearch={(_, state) => applyFilter(state)}
          />
        </div>
      )}
      {showUrl && (
        <div className="board-field">
          <input
            autoFocus
            className="plain-input"
            value={testUrl}
            placeholder={group.testUrl || defaultUrl}
            aria-label={t('proxies.page.placeholders.delayCheckUrl')}
            onChange={(event) => patchHead({ testUrl: event.target.value })}
          />
          <button
            type="button"
            className="text-button"
            onClick={() => patchHead({ textState: null })}
          >
            {t('shared.actions.close')}
          </button>
        </div>
      )}

      {members.length > 0 ? (
        <RegionBoard
          group={group}
          members={members}
          delays={delays}
          timeout={timeout}
          onSelect={select}
          onInspect={(member, anchor) => setInspected({ member, anchor })}
        />
      ) : (
        <p className="board-empty">
          {text('没有符合条件的节点', 'No nodes match')}
        </p>
      )}
      {inspected && (
        <NodeCard
          anchor={inspected.anchor}
          member={inspected.member}
          group={group}
          delays={delays}
          timeout={timeout}
          onSelect={select}
          onClose={() => setInspected(null)}
        />
      )}
    </div>
  )
}

interface Props {
  showModes: boolean
  showToggles: boolean
  children?: ReactNode
}

// Everything that changes the exit, beside the stage that shows it.
export const ExitBoard = ({ showModes, showToggles, children }: Props) => {
  const { t } = useTranslation()
  const text = useDesktopText()
  const { profiles, isLoading: isProfilesLoading } = useProfiles()
  const { proxyView, isProxyViewPending, isProxyViewError } = useProxiesData()
  const { isRunningModePending, runningMode } = useSystemData()
  const { mode, group, groups, timeout, takenOver } = useExit()
  const boardRef = useRef<HTMLDivElement>(null)

  // Editing changes what a click on a node means, so every visit starts
  // outside it.
  const [chaining, setChaining] = useState(false)
  const [inspecting, setInspecting] = useState(false)
  const [providersOpen, setProvidersOpen] = useState(false)

  const leaveChain = useLockFn(async () => {
    // Closing a draft must not rebuild the core or remove subscription dialers.
    if (localStorage.getItem('proxy-chain-exit-node')) {
      try {
        await updateProxyChainConfigInRuntime(null)
        localStorage.removeItem('proxy-chain-group')
        localStorage.removeItem('proxy-chain-exit-node')
      } catch (error) {
        showNotice.error(error)
        return
      }
    }
    setChaining(false)
  })

  const hasProviders =
    (proxyView?.providers.length ?? 0) > 0 ||
    proxyView?.providerState === 'unavailable'
  const extraItems = (close: () => void) => {
    const choose = (run: () => void) => () => {
      close()
      run()
    }
    return [
      <MenuItem key="chain" onClick={choose(() => setChaining(true))}>
        {t('proxies.page.actions.toggleChain')}
      </MenuItem>,
      hasProviders && (
        <MenuItem
          key="providers"
          disabled={proxyView?.providerState === 'unavailable'}
          onClick={choose(() => setProvidersOpen(true))}
        >
          {t('proxies.page.provider.title')}
        </MenuItem>
      ),
      <MenuItem key="route" onClick={choose(() => setInspecting(true))}>
        {text('查网站走哪个出口', 'Check a site’s route')}
      </MenuItem>,
      <MenuItem
        key="light"
        onClick={choose(() => void entry_lightweight_mode())}
      >
        {t('home.page.tooltips.lightweightMode')}
      </MenuItem>,
    ]
  }

  const listState = resolveProxyListState({
    mode,
    profiles,
    isProfilesPending: !profiles && isProfilesLoading,
    isProxyViewPending,
    isRunningModePending,
  })
  const nodes = () => {
    switch (listState.kind) {
      case 'direct':
        return (
          <p className="board-empty">
            {text(
              '直连模式下所有流量都不经过节点。切回规则或全局后可以选节点。',
              'In direct mode nothing goes through a node. Switch to rule or global mode to pick one.',
            )}
          </p>
        )
      case 'loading':
        return <BaseLoading />
      case 'empty':
        return <ProxyEmptyState reason={listState.reason} />
      case 'render':
        if (chaining)
          return (
            <Suspense fallback={<BaseLoading />}>
              <ChainEditor mode={mode} onLeave={() => void leaveChain()} />
            </Suspense>
          )
        return group ? (
          <GroupBoard key={group.name} group={group} extraItems={extraItems} />
        ) : (
          <ProxyEmptyState
            reason={resolveEmptyListReason({ runningMode, isProxyViewError })}
          />
        )
    }
  }

  const onContextMenu = (event: MouseEvent) => event.stopPropagation()

  return (
    <div ref={boardRef} className="exit-board" onContextMenu={onContextMenu}>
      <div className="board-controls">
        {showModes && <ClashModeCard />}
        {showToggles && (
          <div className="board-toggles">
            <ProxyControlSwitches
              variant="compact"
              label={t('settings.sections.system.toggles.tunMode')}
              onError={(error) => showNotice.error(error)}
            />
            <ProxyControlSwitches
              variant="compact"
              onError={(error) => showNotice.error(error)}
            />
          </div>
        )}
      </div>
      {nodes()}
      <ExitAlerts />
      {listState.kind === 'render' && !chaining && group && (
        <OtherGroups
          groups={groups}
          current={group.name}
          timeout={timeout}
          onOpen={() =>
            boardRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
          }
        />
      )}
      {takenOver && <RecentConnections />}
      {children}
      <RouteInspector open={inspecting} onClose={() => setInspecting(false)} />
      <ProviderDialog
        open={providersOpen}
        onClose={() => setProvidersOpen(false)}
      />
    </div>
  )
}
