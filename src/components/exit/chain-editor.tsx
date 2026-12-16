import { Menu, MenuItem } from '@mui/material'
import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ProxyChain } from '@/components/proxy/proxy-chain'
import {
  type ProxyChainItem,
  rebindProxyChainItems,
} from '@/components/proxy/proxy-chain-model'
import { useChainMembers } from '@/components/proxy/use-chain-members'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useGroupDelays } from '@/hooks/use-group-delays'
import { useProxiesData } from '@/providers/app-data-context'
import {
  getRuntimeProxyChainConfig,
  updateProxyChainConfigInRuntime,
} from '@/services/cmds'
import { showNotice } from '@/services/notice-service'
import {
  isInteractableMember,
  type ProxyGroupView,
  type ResolvedProxyMember,
} from '@/types/proxy-view'
import { stripLeadingEmoji } from '@/utils/display'

import { useExit } from './exit-context'
import { RegionBoard } from './region-board'

const SAVED_ITEMS = 'proxy-chain-items'
const SAVED_GROUP = 'proxy-chain-group'
const SAVED_EXIT = 'proxy-chain-exit-node'

const readSavedChain = (): ProxyChainItem[] => {
  try {
    return JSON.parse(localStorage.getItem(SAVED_ITEMS) ?? '[]')
  } catch {
    return []
  }
}

/** The running chain as the core has it; null until it has been read. */
const useRuntimeChain = () => {
  const [config, setConfig] = useState<string | null>(null)
  useEffect(() => {
    const exitNode = localStorage.getItem(SAVED_EXIT)
    if (!exitNode) return
    let disposed = false
    getRuntimeProxyChainConfig(exitNode)
      .then((data) => {
        if (!disposed) setConfig(data || '')
      })
      .catch((error) =>
        console.error('[ChainEditor] 读取链式代理配置失败:', error),
      )
    return () => {
      disposed = true
    }
  }, [])
  return config
}

interface Props {
  mode: string
  onLeave: () => void
}

/** Nodes on the left, the chain they form on the right, in order of travel. */
export const ChainEditor = ({ mode, onLeave }: Props) => {
  const { t } = useTranslation()
  const text = useDesktopText()
  const { proxyView } = useProxiesData()
  const { timeout, group: exitGroup } = useExit()
  const chainConfigData = useRuntimeChain()
  const [menu, setMenu] = useState<HTMLElement | null>(null)

  // Only a group picked by hand can be pointed at the end of a chain.
  const options = useMemo(
    () =>
      mode === 'rule'
        ? (proxyView?.groups ?? []).filter(
            ({ type, hidden }) => type === 'Selector' && !hidden,
          )
        : [],
    [mode, proxyView],
  )
  const [picked, setPicked] = useState(
    () => localStorage.getItem(SAVED_GROUP) ?? exitGroup?.name,
  )
  const selected: ProxyGroupView | undefined =
    options.find(({ name }) => name === picked) ?? options[0]
  const selectedGroup = selected?.name ?? null

  const { group, members } = useChainMembers(mode, selectedGroup)
  const delays = useGroupDelays(group.name)
  const [chain, setChain] = useState(readSavedChain)

  const candidates = useMemo(
    () =>
      members.flatMap(({ member }) =>
        member.kind === 'node' ? [member.node] : [],
      ),
    [members],
  )
  const current = useMemo(
    () =>
      proxyView
        ? rebindProxyChainItems(chain, candidates, proxyView)
        : chain.map((item) => ({
            ...item,
            recordId: undefined,
            delay: undefined,
          })),
    [candidates, chain, proxyView],
  )
  useEffect(() => {
    if (current.length === 0) {
      localStorage.removeItem(SAVED_ITEMS)
      return
    }
    localStorage.setItem(
      SAVED_ITEMS,
      JSON.stringify(
        current.map(({ id, name, type, delay }) => ({ id, name, type, delay })),
      ),
    )
  }, [current])

  const changeGroup = (name: string) => {
    setMenu(null)
    if (name === selectedGroup) return
    setPicked(name)
    // A chain belongs to its group, so moving on starts an empty one.
    updateProxyChainConfigInRuntime(null).catch((error) =>
      showNotice.error(error),
    )
    localStorage.removeItem(SAVED_GROUP)
    localStorage.removeItem(SAVED_EXIT)
    setChain([])
  }

  const add = (member: ResolvedProxyMember) => {
    if (!isInteractableMember(member) || member.kind !== 'node') return
    const { node } = member
    if (current.some(({ recordId }) => recordId === node.recordId)) {
      showNotice.info(t('proxies.page.chain.duplicateNode'))
      return
    }
    setChain([
      ...current,
      {
        id: `${node.name}_${Date.now()}`,
        name: node.name,
        recordId: node.recordId,
        source: node.source,
        type: node.type,
        delay: node.history.at(-1)?.delay,
      },
    ])
  }

  // Nothing is selected while picking: a click adds, it does not switch.
  const board = useMemo(() => ({ ...group, now: undefined }), [group])

  return (
    <div className="chain-editor">
      <div className="board-head">
        <h2>
          {options.length > 1 && selected ? (
            <button
              type="button"
              className="title-menu"
              aria-haspopup="menu"
              onClick={(event) => setMenu(event.currentTarget)}
            >
              {stripLeadingEmoji(selected.name)}
              <ChevronDown size={16} strokeWidth={1.8} />
            </button>
          ) : (
            t('proxies.page.title.chainMode')
          )}
        </h2>
        <div className="board-actions">
          <button
            type="button"
            className="text-button"
            data-strong
            onClick={onLeave}
          >
            {text('退出链式代理', 'Leave chain mode')}
          </button>
        </div>
        <Menu
          anchorEl={menu}
          open={Boolean(menu)}
          onClose={() => setMenu(null)}
          slotProps={{ paper: { sx: { maxHeight: 420 } } }}
        >
          {options.map(({ name }) => (
            <MenuItem
              key={name}
              selected={name === selectedGroup}
              sx={{ gap: 3, justifyContent: 'space-between' }}
              onClick={() => changeGroup(name)}
            >
              {stripLeadingEmoji(name)}
              {name === selectedGroup && <Check size={14} strokeWidth={2} />}
            </MenuItem>
          ))}
        </Menu>
      </div>
      <div className="chain-editor__columns">
        {members.length > 0 ? (
          <RegionBoard
            group={board}
            members={members}
            delays={delays}
            timeout={timeout}
            onSelect={add}
          />
        ) : (
          <p className="board-empty">
            {t('proxies.page.empty.noAvailableGroups')}
          </p>
        )}
        <ProxyChain
          proxyChain={current}
          onUpdateChain={setChain}
          chainConfigData={chainConfigData}
          mode={mode}
          selectedGroup={selectedGroup}
        />
      </div>
    </div>
  )
}
