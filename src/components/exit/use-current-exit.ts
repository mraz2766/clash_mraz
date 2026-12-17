import { useLockFn } from 'ahooks'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { readGroupTestUrl } from '@/components/proxy/use-head-state'
import { useRuntimeConfig } from '@/hooks/use-clash'
import { useGroupDelayCheck } from '@/hooks/use-group-delay-check'
import { useGroupDelays } from '@/hooks/use-group-delays'
import { useProfiles } from '@/hooks/use-profiles'
import { useProxySelection } from '@/hooks/use-proxy-selection'
import { useSystemProxyState } from '@/hooks/use-system-proxy-state'
import { useSystemState } from '@/hooks/use-system-state'
import { useVerge } from '@/hooks/use-verge'
import {
  useAppRefreshers,
  useClashConfigData,
  useCoreDataStatus,
  useProxiesData,
} from '@/providers/app-data-context'
import delayManager from '@/services/delay'
import {
  hasRunStartupSpeedTest,
  markStartupSpeedTestDone,
  schedulePrivacyProbes,
} from '@/services/privacy-probe-store'
import {
  findCurrentGroupMember,
  isInteractableMember,
  memberDetails,
  type ProxyGroupView,
  type ProxyViewV1,
  resolveMember,
  type ResolvedProxyMember,
} from '@/types/proxy-view'
import { classifyDelay, resolveDelayTimeout } from '@/utils/delay'

import { useFocusedGroup } from './focused-group'

const AUTO_CHECK_DEFAULT_MINUTES = 5
const AUTO_CHECK_FIRST_MS = 100
/** Groups whose node can be chosen by hand. */
const SWITCHABLE = new Set(['Selector', 'URLTest', 'Fallback'])
const PRESETS = new Set(['DIRECT', 'REJECT'])

/** The group ordinary traffic goes through, by name first, then by type. */
const findMainGroup = (groups: ProxyGroupView[]) =>
  groups.find(
    ({ type, name }) =>
      type === 'Selector' && /节点选择|手动|manual|proxy/i.test(name),
  ) ??
  groups.find(({ type }) => type === 'Selector') ??
  groups[0]

/** Follows nested groups down to the node that traffic really leaves from. */
const findLeaf = (view: ProxyViewV1, member: ResolvedProxyMember) => {
  let leaf = member
  const seen = new Set<string>()
  while (leaf.kind === 'group' && !seen.has(leaf.group.name)) {
    seen.add(leaf.group.name)
    const next = findCurrentGroupMember(view, leaf.group)
    if (!next) break
    leaf = next.member
  }
  return leaf
}

/**
 * The exit every page shows: the chosen group and the node it uses. Owns the
 * startup speed test, the periodic latency check and the exit-address probe
 * that follows a node change, so it runs once, in the layout.
 */
export const useCurrentExit = () => {
  const { proxyView } = useProxiesData()
  const { clashConfig } = useClashConfigData()
  const { refreshProxy } = useAppRefreshers()
  const { isCoreDataPending } = useCoreDataStatus()
  const { verge } = useVerge()
  const { current: currentProfile } = useProfiles()
  const { indicator: systemProxyOn } = useSystemProxyState()
  const { isTunModeAvailable } = useSystemState()
  const focused = useFocusedGroup()
  const timeout = resolveDelayTimeout(verge?.default_latency_timeout)

  const mode = clashConfig?.mode?.toLowerCase() || 'rule'
  const isGlobal = mode === 'global'
  const isDirect = mode === 'direct'
  const tunOn = Boolean(verge?.enable_tun_mode && isTunModeAvailable)

  const groups = useMemo(() => {
    if (!proxyView || isDirect) return []
    if (isGlobal) return proxyView.global ? [proxyView.global] : []
    return proxyView.groups.filter(({ hidden }) => !hidden)
  }, [isDirect, isGlobal, proxyView])
  const main = findMainGroup(groups)
  const group = groups.find(({ name }) => name === focused) ?? main ?? null
  const groupName = group?.name ?? ''

  const testUrl = group?.testUrl
  const defaultTestUrl = verge?.default_latency_test
  const profileId = currentProfile?.uid ?? ''
  useEffect(() => {
    if (!groupName) return
    delayManager.setUrl(
      groupName,
      readGroupTestUrl(profileId, groupName) ||
        testUrl ||
        defaultTestUrl?.trim() ||
        '',
    )
  }, [profileId, groupName, testUrl, defaultTestUrl])

  // Subscribed for its updates; the value is read from the manager below.
  useGroupDelays(groupName || null)
  const member = useMemo(
    () =>
      proxyView && group
        ? (findCurrentGroupMember(proxyView, group)?.member ?? null)
        : null,
    [group, proxyView],
  )
  const leaf = useMemo(
    () => (proxyView && member ? findLeaf(proxyView, member) : null),
    [member, proxyView],
  )
  const measured = member ? delayManager.getDelayFix(member, groupName) : -1
  // A running test leaves the last result up instead of blanking it.
  const previous = member ? memberDetails(member)?.history.at(-1)?.delay : 0
  const delay =
    previous && classifyDelay(measured, timeout) === 'testing'
      ? previous
      : measured

  const { handleProxyGroupChange } = useProxySelection({
    // The stage itself shows the change.
    quiet: true,
    onSuccess: refreshProxy,
    onError: refreshProxy,
  })
  const select = (next: ResolvedProxyMember) => {
    if (!group || !SWITCHABLE.has(group.type) || !isInteractableMember(next))
      return
    handleProxyGroupChange(group, { name: next.ref.name })
  }

  const memberRef = useRef(member)
  memberRef.current = member
  const timeoutRef = useRef(timeout)
  timeoutRef.current = timeout
  const memberName = member?.ref.name ?? ''

  const autoCheck = verge?.enable_auto_delay_detection ?? false
  const configuredMinutes = verge?.auto_delay_detection_interval_minutes
  const autoCheckMs =
    (typeof configuredMinutes === 'number' && configuredMinutes > 0
      ? Math.max(1, Math.round(configuredMinutes))
      : AUTO_CHECK_DEFAULT_MINUTES) * 60_000
  useEffect(() => {
    if (!autoCheck || !groupName || !memberName) return
    let disposed = false
    let timer: ReturnType<typeof setTimeout>
    const run = async () => {
      const target = memberRef.current
      if (target && isInteractableMember(target)) {
        try {
          await delayManager.checkDelay(target, groupName, timeoutRef.current)
        } catch (error) {
          console.error('[CurrentExit] 自动检测延迟失败:', error)
        }
        if (disposed) return
        refreshProxy()
      }
      timer = setTimeout(run, autoCheckMs)
    }
    timer = setTimeout(run, AUTO_CHECK_FIRST_MS)
    return () => {
      disposed = true
      clearTimeout(timer)
    }
  }, [autoCheck, autoCheckMs, groupName, memberName, refreshProxy])

  const [testing, setTesting] = useState(false)
  const checkGroupDelay = useGroupDelayCheck()
  const testable = useMemo(
    () =>
      proxyView && group
        ? group.members
            .map((ref) => resolveMember(proxyView, ref))
            .filter(isInteractableMember)
            .filter(({ ref }) => !PRESETS.has(ref.name))
        : [],
    [group, proxyView],
  )
  const testGroup = useLockFn(async (startup = false) => {
    if (testable.length === 0) return
    setTesting(true)
    try {
      await checkGroupDelay(
        testable,
        groupName,
        timeout,
        // Leave room for startup DNS and exit probes.
        startup ? 5 : undefined,
      )
    } catch (error) {
      console.error(`[CurrentExit] 延迟测试出错，组: ${groupName}`, error)
    } finally {
      setTesting(false)
      refreshProxy()
    }
  })

  // One batch on launch, once the proxies have loaded.
  useEffect(() => {
    if (testable.length === 0 || hasRunStartupSpeedTest()) return
    markStartupSpeedTestDone()
    void testGroup(true)
  }, [testGroup, testable])

  // Track the actual main route, even when inspecting another group.
  const { data: runtime } = useRuntimeConfig()
  const current = proxyView && main && findCurrentGroupMember(proxyView, main)
  const route = proxyView && current && findLeaf(proxyView, current.member)
  const exitKey =
    !proxyView || isCoreDataPending
      ? ''
      : JSON.stringify([
          mode,
          currentProfile?.uid,
          main?.name,
          main?.now,
          route?.kind === 'node' ? route.node.recordId : null,
          tunOn,
          systemProxyOn,
          verge?.enable_dns_settings,
          runtime?.dns,
        ])
  useEffect(() => {
    schedulePrivacyProbes(exitKey)
    if (!exitKey) return
    const refresh = () => schedulePrivacyProbes(exitKey, true)
    const network = (
      navigator as Navigator & { connection?: EventTarget & { type?: string } }
    ).connection
    // Bandwidth and RTT estimates also fire change events.
    let type = network?.type
    const onChange = () => {
      if (type === network?.type) return
      type = network?.type
      refresh()
    }
    window.addEventListener('online', refresh)
    network?.addEventListener('change', onChange)
    return () => {
      window.removeEventListener('online', refresh)
      network?.removeEventListener('change', onChange)
    }
  }, [exitKey])

  const runGroupTest = useCallback(() => void testGroup(), [testGroup])

  return {
    isPending: isCoreDataPending,
    mode,
    isDirect,
    /** Whether any traffic is handed to the core at all. */
    takenOver: systemProxyOn || tunOn,
    tunOn,
    groups,
    group,
    /** Whether the shown group carries ordinary traffic, as the probes do. */
    isMain: group !== null && group === main,
    member,
    leaf,
    delay,
    timeout,
    select,
    testing,
    testGroup: runGroupTest,
  }
}

export type CurrentExit = ReturnType<typeof useCurrentExit>
