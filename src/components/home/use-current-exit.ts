/* eslint-disable @eslint-react/set-state-in-effect */
import { useLockFn } from 'ahooks'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { ProxySortType } from '@/components/proxy/use-filter-sort'
import { readGroupTestUrl } from '@/components/proxy/use-head-state'
import { useGroupDelayCheck } from '@/hooks/use-group-delay-check'
import { useGroupDelays } from '@/hooks/use-group-delays'
import { useProfiles } from '@/hooks/use-profiles'
import { useProxySelection } from '@/hooks/use-proxy-selection'
import { useProxySelectionStatus } from '@/hooks/use-proxy-selection-status'
import { useVerge } from '@/hooks/use-verge'
import {
  useAppRefreshers,
  useClashConfigData,
  useCoreDataStatus,
  useProxiesData,
} from '@/providers/app-data-context'
import delayManager from '@/services/delay'
import {
  getLastExitKey,
  hasRunStartupSpeedTest,
  markStartupSpeedTestDone,
  runDnsAndExitIpProbe,
  setLastExitKey,
} from '@/services/privacy-probe-store'
import {
  findCurrentGroupMember,
  getRecord,
  isInteractableMember,
  resolveMember,
  type ProxyGroupView,
  type ResolvedProxyMember,
} from '@/types/proxy-view'
import { debugLog } from '@/utils/debug'
import {
  classifyDelay,
  compareByDelay,
  resolveDelayTimeout,
} from '@/utils/delay'

const STORAGE_KEY_GROUP = 'clash-verge-selected-proxy-group'
const STORAGE_KEY_SORT_TYPE = 'clash-verge-proxy-sort-type'

const AUTO_CHECK_DEFAULT_INTERVAL_MINUTES = 5
const AUTO_CHECK_INITIAL_DELAY_MS = 100
const QUICK_SWITCH_LIMIT = 6

interface ProxyOption {
  memberIndex: number
  member: ResolvedProxyMember
  value: string
  name: string
  disabled: boolean
}

const optionValue = (memberIndex: number, member: ResolvedProxyMember) =>
  `${memberIndex}:${
    member.kind === 'node' ? member.node.recordId : member.ref.name
  }`

const sortProxyOptions = (
  options: ProxyOption[],
  sortType: ProxySortType,
  delayOf: (member: ResolvedProxyMember) => number,
  latencyTimeout?: number,
) => {
  if (sortType === 0) return options
  if (sortType === 2) {
    return [...options].sort((a, b) => a.name.localeCompare(b.name))
  }

  return options
    .map((option) => ({ option, delay: delayOf(option.member) }))
    .sort((a, b) => {
      const byDelay = compareByDelay(a.delay, b.delay, latencyTimeout)
      return byDelay || a.option.name.localeCompare(b.option.name)
    })
    .map(({ option }) => option)
}

/**
 * The exit the home page shows: the chosen group, its current node and the
 * nodes offered for a quick switch. Owns the startup speed test, the periodic
 * latency check and the exit-IP probe that follows a node change.
 */
export const useCurrentExit = () => {
  const pending = useProxySelectionStatus()
  const { proxyView } = useProxiesData()
  const { clashConfig } = useClashConfigData()
  const { refreshProxy } = useAppRefreshers()
  const { isCoreDataPending } = useCoreDataStatus()
  const { verge } = useVerge()
  const { current: currentProfile } = useProfiles()
  const autoDelayEnabled = verge?.enable_auto_delay_detection ?? false
  const defaultLatencyTimeout = resolveDelayTimeout(
    verge?.default_latency_timeout,
  )
  const autoDelayIntervalMs = useMemo(() => {
    const rawInterval = verge?.auto_delay_detection_interval_minutes
    const intervalMinutes =
      typeof rawInterval === 'number' && rawInterval > 0
        ? rawInterval
        : AUTO_CHECK_DEFAULT_INTERVAL_MINUTES
    return Math.max(1, Math.round(intervalMinutes)) * 60 * 1000
  }, [verge?.auto_delay_detection_interval_minutes])
  const currentProfileId = currentProfile?.uid || null

  const getProfileStorageKey = useCallback(
    (baseKey: string) =>
      currentProfileId ? `${baseKey}:${currentProfileId}` : baseKey,
    [currentProfileId],
  )

  const readProfileScopedItem = useCallback(
    (baseKey: string) => {
      if (typeof window === 'undefined') return null
      const profileKey = getProfileStorageKey(baseKey)
      const profileValue = localStorage.getItem(profileKey)
      if (profileValue != null) {
        return profileValue
      }

      if (profileKey !== baseKey) {
        const legacyValue = localStorage.getItem(baseKey)
        if (legacyValue != null) {
          localStorage.removeItem(baseKey)
          localStorage.setItem(profileKey, legacyValue)
          return legacyValue
        }
      }

      return null
    },
    [getProfileStorageKey],
  )

  const writeProfileScopedItem = useCallback(
    (baseKey: string, value: string) => {
      if (typeof window === 'undefined') return
      const profileKey = getProfileStorageKey(baseKey)
      localStorage.setItem(profileKey, value)
      if (profileKey !== baseKey) {
        localStorage.removeItem(baseKey)
      }
    },
    [getProfileStorageKey],
  )

  const { handleSelectChange } = useProxySelection({
    onSuccess: () => {
      refreshProxy()
    },
    onError: (error) => {
      console.error('代理切换失败', error)
      refreshProxy()
    },
  })

  const mode = clashConfig?.mode?.toLowerCase() || 'rule'
  const isGlobalMode = mode === 'global'
  const isDirectMode = mode === 'direct'

  const [sortType] = useState<ProxySortType>(() => {
    const savedSortType = localStorage.getItem(STORAGE_KEY_SORT_TYPE)
    return savedSortType ? (Number(savedSortType) as ProxySortType) : 0
  })

  const [selectedGroupName, setSelectedGroupName] = useState('')
  const delays = useGroupDelays(selectedGroupName || null)

  const autoCheckInProgressRef = useRef(false)
  const latestTimeoutRef = useRef(defaultLatencyTimeout)
  const latestProxyMemberRef = useRef<ResolvedProxyMember | null>(null)

  useEffect(() => {
    latestTimeoutRef.current = defaultLatencyTimeout
  }, [defaultLatencyTimeout])

  const selectableGroups = useMemo(() => {
    if (!proxyView) return []
    return proxyView.groups.filter(
      (group) =>
        !group.hidden &&
        (group.type === 'Selector' || group.type === 'URLTest'),
    )
  }, [proxyView])

  const selectedGroup = useMemo<ProxyGroupView | null>(() => {
    if (!proxyView || isDirectMode) return null
    if (isGlobalMode) return proxyView.global
    return (
      selectableGroups.find(({ name }) => name === selectedGroupName) ?? null
    )
  }, [
    isDirectMode,
    isGlobalMode,
    proxyView,
    selectableGroups,
    selectedGroupName,
  ])

  const testUrl = selectedGroup?.testUrl
  const defaultTestUrl = verge?.default_latency_test
  useEffect(() => {
    if (!selectedGroupName || isDirectMode) return
    delayManager.setUrl(
      selectedGroupName,
      readGroupTestUrl(currentProfileId ?? '', selectedGroupName) ||
        testUrl ||
        defaultTestUrl?.trim() ||
        '',
    )
  }, [
    currentProfileId,
    selectedGroupName,
    isDirectMode,
    testUrl,
    defaultTestUrl,
  ])

  const optionsForGroup = useCallback(
    (group: ProxyGroupView | null): ProxyOption[] =>
      proxyView && group
        ? group.members.map((memberRef, memberIndex) => {
            const member = resolveMember(proxyView, memberRef)
            return {
              memberIndex,
              member,
              value: optionValue(memberIndex, member),
              name: member.ref.name,
              disabled: !isInteractableMember(member),
            }
          })
        : [],
    [proxyView],
  )

  const unsortedProxyOptions = useMemo(
    () => optionsForGroup(selectedGroup),
    [optionsForGroup, selectedGroup],
  )

  useEffect(() => {
    if (!proxyView) return
    if (isDirectMode) {
      setSelectedGroupName('DIRECT')
      return
    }
    if (isGlobalMode) {
      setSelectedGroupName(proxyView.global?.name ?? 'GLOBAL')
      return
    }

    const savedGroup = readProfileScopedItem(STORAGE_KEY_GROUP)
    const primaryGroup =
      selectableGroups.find(
        (group) =>
          group.type === 'Selector' && /节点选择|手动|manual/i.test(group.name),
      ) ??
      selectableGroups.find((group) => group.type === 'Selector') ??
      selectableGroups[0]
    const nextGroup = selectableGroups.some(
      ({ name }) => name === selectedGroupName,
    )
      ? selectedGroupName
      : selectableGroups.some(({ name }) => name === savedGroup)
        ? savedGroup!
        : (primaryGroup?.name ?? '')
    if (nextGroup !== selectedGroupName) {
      setSelectedGroupName(nextGroup)
      if (nextGroup) writeProfileScopedItem(STORAGE_KEY_GROUP, nextGroup)
    }
  }, [
    isDirectMode,
    isGlobalMode,
    proxyView,
    readProfileScopedItem,
    selectableGroups,
    selectedGroupName,
    writeProfileScopedItem,
  ])

  const currentOption = useMemo(() => {
    if (!proxyView) return undefined
    if (isDirectMode) {
      const node =
        proxyView.direct == null
          ? undefined
          : getRecord(proxyView, proxyView.direct)
      return node
        ? ({
            memberIndex: 0,
            member: {
              kind: 'node',
              ref: { kind: 'node', name: node.name, recordId: node.recordId },
              node,
            },
          } satisfies Pick<ProxyOption, 'memberIndex' | 'member'>)
        : undefined
    }
    return selectedGroup
      ? findCurrentGroupMember(proxyView, selectedGroup)
      : undefined
  }, [isDirectMode, proxyView, selectedGroup])

  latestProxyMemberRef.current = currentOption?.member ?? null

  const handleGroupSelect = useCallback(
    (groupName: string) => {
      if (isGlobalMode || isDirectMode) return
      setSelectedGroupName(groupName)
      writeProfileScopedItem(STORAGE_KEY_GROUP, groupName)
    },
    [isDirectMode, isGlobalMode, writeProfileScopedItem],
  )

  const handleProxyChange = useCallback(
    (value: string) => {
      if (isDirectMode) return
      const option = unsortedProxyOptions.find(
        (candidate) => candidate.value === value,
      )
      if (!selectedGroup || !option || !isInteractableMember(option.member)) {
        return
      }
      const previousProxy = selectedGroup.now
      const nextName = option.member.ref.name
      // The profile selection is the durable source across core restarts and run modes.
      handleSelectChange(
        selectedGroup.name,
        previousProxy,
        selectedGroup.fixed,
      )({
        target: { value: nextName },
      })
    },
    [handleSelectChange, isDirectMode, selectedGroup, unsortedProxyOptions],
  )

  const currentMember = currentOption?.member
  const selectedProxyName = currentMember?.ref.name ?? ''

  const currentDelay =
    currentMember && selectedGroupName
      ? delayManager.getDelayFix(currentMember, selectedGroupName)
      : -1

  const checkCurrentProxyDelay = useCallback(async () => {
    if (autoCheckInProgressRef.current) return
    if (isDirectMode) return

    const groupName = selectedGroupName
    const proxyName = selectedProxyName

    if (!groupName || !proxyName) return

    const proxyMember = latestProxyMemberRef.current
    if (!proxyMember || !isInteractableMember(proxyMember)) {
      debugLog(
        `[CurrentExit] 自动延迟检测跳过，组: ${groupName}, 节点: ${proxyName} 未找到`,
      )
      return
    }

    autoCheckInProgressRef.current = true

    const timeout = latestTimeoutRef.current

    try {
      debugLog(
        `[CurrentExit] 自动检测当前节点延迟，组: ${groupName}, 节点: ${proxyName}`,
      )
      await delayManager.checkDelay(proxyMember, groupName, timeout)
    } catch (error) {
      console.error(
        `[CurrentExit] 自动检测当前节点延迟失败，组: ${groupName}, 节点: ${proxyName}`,
        error,
      )
    } finally {
      autoCheckInProgressRef.current = false
      refreshProxy()
    }
  }, [isDirectMode, refreshProxy, selectedGroupName, selectedProxyName])

  useEffect(() => {
    if (isDirectMode) return
    if (!autoDelayEnabled) return
    if (!selectedGroupName || !selectedProxyName) return

    let disposed = false
    let intervalTimer: ReturnType<typeof setTimeout> | null = null
    let initialTimer: ReturnType<typeof setTimeout> | null = null

    const runAndSchedule = async () => {
      if (disposed) return
      await checkCurrentProxyDelay()
      if (disposed) return
      intervalTimer = setTimeout(runAndSchedule, autoDelayIntervalMs)
    }

    initialTimer = setTimeout(async () => {
      await checkCurrentProxyDelay()
      if (disposed) return
      intervalTimer = setTimeout(runAndSchedule, autoDelayIntervalMs)
    }, AUTO_CHECK_INITIAL_DELAY_MS)

    return () => {
      disposed = true
      if (initialTimer) clearTimeout(initialTimer)
      if (intervalTimer) clearTimeout(intervalTimer)
    }
  }, [
    checkCurrentProxyDelay,
    autoDelayIntervalMs,
    isDirectMode,
    selectedGroupName,
    selectedProxyName,
    autoDelayEnabled,
  ])

  const [testing, setTesting] = useState(false)
  const checkGroupDelay = useGroupDelayCheck()
  const handleCheckDelay = useLockFn(async (startup = false) => {
    const groupName = selectedGroupName
    if (!groupName || isDirectMode) return

    const interactable = unsortedProxyOptions
      .map(({ member }) => member)
      .filter(isInteractableMember)
      .filter(({ ref }) => ref.name !== 'DIRECT' && ref.name !== 'REJECT')

    if (interactable.length > 0) {
      setTesting(true)
      try {
        await checkGroupDelay(
          interactable,
          groupName,
          defaultLatencyTimeout,
          // Leave room for startup DNS and exit probes.
          startup ? 5 : undefined,
        )
      } catch (error) {
        console.error(`[CurrentExit] 延迟测试出错，组: ${groupName}`, error)
      } finally {
        setTesting(false)
      }
    }

    refreshProxy()
  })

  // Auto-run batch latency test once on initial launch when proxies finish loading.
  useEffect(() => {
    if (
      isDirectMode ||
      !selectedGroupName ||
      unsortedProxyOptions.length === 0
    ) {
      return
    }
    if (hasRunStartupSpeedTest()) return
    const hasTestable = unsortedProxyOptions.some(
      ({ member }) =>
        isInteractableMember(member) &&
        member.ref.name !== 'DIRECT' &&
        member.ref.name !== 'REJECT',
    )
    if (!hasTestable) return
    markStartupSpeedTestDone()
    void handleCheckDelay(true)
  }, [handleCheckDelay, isDirectMode, selectedGroupName, unsortedProxyOptions])

  // Refresh Exit IP when the active exit node or mode actually changes after launch.
  const exitKey =
    proxyView && selectedGroupName
      ? `${mode}:${selectedGroupName}:${isDirectMode ? 'DIRECT' : selectedProxyName}`
      : ''
  useEffect(() => {
    if (!exitKey) return
    const prevKey = getLastExitKey()
    if (!prevKey) {
      setLastExitKey(exitKey)
      return
    }
    if (prevKey === exitKey) return
    setLastExitKey(exitKey)
    const timer = window.setTimeout(() => {
      void runDnsAndExitIpProbe()
    }, 450)
    return () => window.clearTimeout(timer)
  }, [exitKey])

  const proxyOptions = useMemo(
    () =>
      isDirectMode
        ? []
        : sortProxyOptions(
            unsortedProxyOptions,
            sortType,
            delays.of,
            defaultLatencyTimeout,
          ),
    [
      delays,
      isDirectMode,
      unsortedProxyOptions,
      sortType,
      defaultLatencyTimeout,
    ],
  )

  const quickSwitchOptions = useMemo(() => {
    if (isDirectMode) return []
    return proxyOptions
      .filter(
        (opt) =>
          !opt.disabled && opt.name !== 'DIRECT' && opt.name !== 'REJECT',
      )
      .slice(0, QUICK_SWITCH_LIMIT)
  }, [isDirectMode, proxyOptions])

  const selectedValue = currentOption
    ? optionValue(currentOption.memberIndex, currentOption.member)
    : ''

  // Delays of the nodes measured so far, to place the current one among them.
  const measured = useMemo(
    () =>
      isDirectMode
        ? []
        : unsortedProxyOptions
            .map(({ member }) => delays.of(member))
            .filter(
              (delay) =>
                classifyDelay(delay, defaultLatencyTimeout) === 'measured',
            ),
    [defaultLatencyTimeout, delays, isDirectMode, unsortedProxyOptions],
  )
  const isFastest =
    measured.length > 1 &&
    currentDelay > 0 &&
    currentDelay <= Math.min(...measured)

  return {
    pending,
    isCoreDataPending,
    isDirectMode,
    group: selectedGroup,
    groupName: selectedGroupName,
    groups: isGlobalMode || isDirectMode ? [] : selectableGroups,
    selectGroup: handleGroupSelect,
    nodeName: selectedProxyName,
    member: currentMember,
    delay: currentDelay,
    timeout: defaultLatencyTimeout,
    isFastest,
    nodeCount: unsortedProxyOptions.length,
    nodes: quickSwitchOptions,
    selectedValue,
    selectNode: handleProxyChange,
    testing,
    testGroup: handleCheckDelay,
  }
}

export type CurrentExit = ReturnType<typeof useCurrentExit>
