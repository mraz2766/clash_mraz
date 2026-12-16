import { lazy, Suspense, useMemo, useState } from 'react'

import { BaseEmpty, BaseLoading } from '@/components/base'
import { useProfiles } from '@/hooks/use-profiles'
import { useProxiesData, useSystemData } from '@/providers/app-data-context'
import type { ProxyGroupView } from '@/types/proxy-view'

import { GroupView } from './group-view'
import { ProxyEmptyState } from './proxy-empty-state'
import {
  resolveEmptyListReason,
  resolveProxyListState,
} from './proxy-empty-state-model'

const ProxyGroupsChain = lazy(() =>
  import('./proxy-groups-chain').then((m) => ({
    default: m.ProxyGroupsChain,
  })),
)

interface Props {
  mode: string
  /** The group to show outside chain mode. */
  group: ProxyGroupView | null
  isChainMode?: boolean
  chainConfigData?: string | null
}

const ChainView = ({
  mode,
  chainConfigData,
}: Pick<Props, 'mode' | 'chainConfigData'>) => {
  const { proxyView } = useProxiesData()
  const [selected, setSelected] = useState<string | null>(null)
  const groups = useMemo(
    () =>
      (proxyView?.groups ?? []).filter(
        ({ type }) => type === 'Selector' || type === 'URLTest',
      ),
    [proxyView?.groups],
  )
  return (
    <Suspense fallback={<BaseLoading />}>
      <ProxyGroupsChain
        mode={mode}
        chainConfigData={chainConfigData}
        availableGroups={groups}
        activeSelectedGroup={
          selected ?? (mode === 'rule' ? (groups[0]?.name ?? null) : null)
        }
        onGroupSelect={setSelected}
      />
    </Suspense>
  )
}

export const ProxyGroups = ({
  mode,
  group,
  isChainMode = false,
  chainConfigData,
}: Props) => {
  const { profiles, isLoading: isProfilesLoading } = useProfiles()
  const { isProxyViewPending, isProxyViewError } = useProxiesData()
  const { isRunningModePending, runningMode } = useSystemData()

  const listState = resolveProxyListState({
    mode,
    profiles,
    isProfilesPending: !profiles && isProfilesLoading,
    isProxyViewPending,
    isRunningModePending,
  })

  switch (listState.kind) {
    case 'direct':
      return <BaseEmpty textKey="proxies.page.messages.directMode" />
    case 'loading':
      return <BaseLoading />
    case 'empty':
      return <ProxyEmptyState reason={listState.reason} />
    case 'render':
      if (isChainMode)
        return <ChainView mode={mode} chainConfigData={chainConfigData} />
      return group ? (
        <GroupView key={group.name} group={group} />
      ) : (
        <ProxyEmptyState
          reason={resolveEmptyListReason({ runningMode, isProxyViewError })}
        />
      )
  }
}
