import { useEffect, useMemo, useRef } from 'react'

import { useRuntimeConfig } from '@/hooks/use-clash'
import { useVerge } from '@/hooks/use-verge'
import { useProxiesData } from '@/providers/app-data-context'
import delayManager from '@/services/delay'
import {
  isInteractableMember,
  selectGlobalChainNodes,
  selectRuleChainMembers,
  type ProxyGroupView,
} from '@/types/proxy-view'
import { debugLog } from '@/utils/debug'
import { resolveDelayTimeout } from '@/utils/delay'

import type { ResolvedMemberOccurrence } from './use-filter-sort'

type RuntimeConfigWithProxySequence = IConfigData & { proxies?: unknown }

const CHAIN_DELAY_GROUP = 'chain-mode'

const VIRTUAL_GROUP: ProxyGroupView = {
  name: CHAIN_DELAY_GROUP,
  type: 'Selector',
  alive: true,
  udp: false,
  xudp: false,
  tfo: false,
  mptcp: false,
  smux: false,
  history: [],
  members: [],
}

/** Nodes that can join a proxy chain, tested once when the list appears. */
export const useChainMembers = (mode: string, selectedGroup: string | null) => {
  const { proxyView } = useProxiesData()
  const { verge } = useVerge()
  const timeout = resolveDelayTimeout(verge?.default_latency_timeout)
  const { data: runtimeConfig } = useRuntimeConfig(true)
  const runtimeProxies = (
    runtimeConfig as RuntimeConfigWithProxySequence | null
  )?.proxies

  const group = useMemo(
    () =>
      (mode === 'rule'
        ? proxyView?.groups.find(({ name }) => name === selectedGroup)
        : undefined) ?? VIRTUAL_GROUP,
    [mode, proxyView, selectedGroup],
  )

  const members = useMemo<ResolvedMemberOccurrence[]>(() => {
    if (!proxyView) return []
    if (mode === 'rule' && selectedGroup) {
      return selectRuleChainMembers(proxyView, selectedGroup)
    }
    if (!runtimeConfig) return []
    return selectGlobalChainNodes(proxyView, runtimeProxies).map(
      (node, memberIndex) => ({
        memberIndex,
        member: {
          kind: 'node' as const,
          ref: {
            kind: 'node' as const,
            name: node.name,
            recordId: node.recordId,
          },
          node,
        },
      }),
    )
  }, [mode, proxyView, runtimeConfig, runtimeProxies, selectedGroup])

  const membersRef = useRef(members)
  membersRef.current = members
  // Test again only when the nodes themselves change, not on every refresh.
  const membersKey = members
    .map(({ member }) => {
      if (member.kind !== 'node') return `${member.kind}:${member.ref.name}`
      const { source } = member.node
      return source.kind === 'provider'
        ? `provider:${source.providerName}:${source.proxyName}`
        : `core:${source.proxyName}`
    })
    .join('\u0000')

  useEffect(() => {
    if (!membersKey) return
    const interactable = membersRef.current
      .map(({ member }) => member)
      .filter(isInteractableMember)
    if (interactable.length === 0) return
    const handle = setTimeout(() => {
      debugLog(`[ChainMode] 开始计算 ${interactable.length} 个节点的延迟`)
      void delayManager.checkListDelay(interactable, group.name, timeout)
    }, 100)
    return () => clearTimeout(handle)
  }, [group.name, membersKey, timeout])

  return { group, members }
}
