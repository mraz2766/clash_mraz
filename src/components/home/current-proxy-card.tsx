/* eslint-disable @eslint-react/set-state-in-effect */
import {
  Box,
  ButtonBase,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
} from '@mui/material'
import { useLockFn } from 'ahooks'
import {
  Check,
  ChevronDown,
  Copy,
  Globe,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react'
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import type { ProxySortType } from '@/components/proxy/use-filter-sort'
import { readGroupTestUrl } from '@/components/proxy/use-head-state'
import { LatencyMeter } from '@/components/shared/latency-meter'
import { useDesktopText } from '@/hooks/use-desktop-text'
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
  usePrivacyProbeStore,
} from '@/services/privacy-probe-store'
import {
  findCurrentGroupMember,
  getRecord,
  isInteractableMember,
  memberDetails,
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
import {
  getGroupIconKind,
  type GroupIconKind,
  stripLeadingEmoji,
} from '@/utils/display'

import { RouteInspector } from './route-inspector'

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

const GroupKindIcon = ({
  kind,
  size = 13,
}: {
  kind: GroupIconKind
  size?: number
}) => {
  if (kind === 'refresh') return <RefreshCw size={size} strokeWidth={1.8} />
  if (kind === 'globe') return <Globe size={size} strokeWidth={1.8} />
  return <SlidersHorizontal size={size} strokeWidth={1.8} />
}

// Reachability of the current exit, taken from its last latency test.
const ExitState = ({ delay, timeout }: { delay: number; timeout?: number }) => {
  const text = useDesktopText()
  const state = classifyDelay(delay, timeout)
  const [label, color] =
    state === 'measured'
      ? [text('在线', 'Online'), 'var(--accent-green)']
      : state === 'testing'
        ? [text('检测中', 'Checking'), 'var(--md-text-muted)']
        : state === 'untested'
          ? [text('未测速', 'Not tested'), 'var(--md-text-muted)']
          : [text('无响应', 'No response'), 'var(--accent-red)']
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.6,
        fontSize: 11.5,
        color: 'var(--md-text-muted)',
      }}
    >
      <Box
        component="span"
        style={{ background: color }}
        sx={{ width: 6, height: 6, borderRadius: '999px' }}
      />
      {label}
    </Box>
  )
}

interface Props {
  /** Rendered to the right of the current exit (the connection toggles). */
  aside?: ReactNode
  /** Rendered directly below the exit header (Option B underline mode bar). */
  modeBar?: ReactNode
  /** Rendered on the right side of the underline mode bar. */
  modeTrailing?: ReactNode
  /** Subscription row, rendered below the node list. */
  profileCard?: ReactNode
  /** Registers the batch speed-test trigger for the unified top bar. */
  onRegisterSpeedTest?: (fn: (() => void) | null) => void
  /** Notifies parent when batch speed testing starts/finishes. */
  onTestingChange?: (testing: boolean) => void
  /** Rendered between the exit+mode header and the node list. */
  children?: ReactNode
}

const ExitIpPill = ({ isDirectMode }: { isDirectMode: boolean }) => {
  const text = useDesktopText()
  const { dnsProbe, runDnsAndExitIpProbe } = usePrivacyProbeStore()
  const [copied, setCopied] = useState(false)

  const ip = dnsProbe.result?.ip
  const countryCode = dnsProbe.result?.countryCode
  const country = dnsProbe.result?.country
  const isp = dnsProbe.result?.isp
  const isMainlandCn = Boolean(dnsProbe.result?.isMainlandCn)

  const warnCn = isMainlandCn && !isDirectMode
  const pillBg = warnCn
    ? 'var(--accent-amber-soft)'
    : 'var(--md-surface-subtle)'
  const pillColor = warnCn ? 'var(--accent-amber)' : 'text.secondary'

  const handleCopy = () => {
    if (!ip) return
    void navigator.clipboard?.writeText(ip).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    })
  }

  if (dnsProbe.pending && !ip) {
    return (
      <Box
        component="span"
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.6,
          px: 1,
          py: 0.25,
          borderRadius: '999px',
          fontSize: 11.5,
          border: '1px solid var(--md-outline)',
          bgcolor: 'var(--md-surface)',
          color: 'var(--md-text-muted)',
          flexShrink: 0,
        }}
      >
        <Globe size={11} strokeWidth={1.9} />
        <span>{text('探测出口 IP…', 'Detecting IP…')}</span>
      </Box>
    )
  }

  if (!ip) {
    return (
      <ButtonBase
        onClick={() => void runDnsAndExitIpProbe()}
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.6,
          px: 1,
          py: 0.25,
          borderRadius: '999px',
          fontSize: 11.5,
          border: '1px solid var(--md-outline)',
          bgcolor: 'var(--md-surface)',
          color: 'var(--md-text-muted)',
          flexShrink: 0,
          '&:hover': { color: 'text.primary', bgcolor: 'var(--md-hover)' },
        }}
      >
        <Globe size={11} strokeWidth={1.9} />
        <span>
          {text('出口 IP 未获取 · 重试', 'Exit IP unavailable · Retry')}
        </span>
      </ButtonBase>
    )
  }

  const tooltipTitle = [country, isp].filter(Boolean).join(' · ') || ip

  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        borderRadius: '999px',
        border: '1px solid var(--md-outline)',
        bgcolor: pillBg,
        color: pillColor,
        fontSize: 11.5,
        fontWeight: 500,
        fontVariantNumeric: 'tabular-nums',
        flexShrink: 0,
        overflow: 'hidden',
      }}
    >
      <Tooltip
        title={
          copied
            ? text('已复制出口 IP', 'Copied')
            : `${tooltipTitle} (${text('点击复制', 'Click to copy')})`
        }
      >
        <ButtonBase
          onClick={handleCopy}
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.6,
            pl: 1,
            pr: 0.65,
            py: 0.25,
            fontSize: 11.5,
            fontWeight: 500,
            color: 'inherit',
            '&:hover': { bgcolor: 'var(--md-hover)' },
          }}
        >
          <Globe size={11} strokeWidth={1.9} />
          <span>
            {copied
              ? text('已复制', 'Copied')
              : countryCode
                ? `${countryCode} · ${ip}`
                : ip}
          </span>
          {!copied && (
            <Copy size={10} strokeWidth={1.8} style={{ opacity: 0.6 }} />
          )}
        </ButtonBase>
      </Tooltip>
      <Tooltip title={text('刷新出口 IP', 'Refresh exit IP')}>
        <ButtonBase
          onClick={() => void runDnsAndExitIpProbe()}
          disabled={dnsProbe.pending}
          aria-label={text('刷新出口 IP', 'Refresh exit IP')}
          sx={{
            px: 0.65,
            py: 0.25,
            color: 'var(--md-text-muted)',
            borderLeft: '1px solid var(--md-outline-soft)',
            '&:hover': { color: 'text.primary', bgcolor: 'var(--md-hover)' },
          }}
        >
          <RefreshCw
            size={10.5}
            strokeWidth={2}
            style={
              dnsProbe.pending
                ? { animation: 'workspace-spin 1s linear infinite' }
                : undefined
            }
          />
        </ButtonBase>
      </Tooltip>
    </Box>
  )
}

export const CurrentProxyCard = ({
  aside,
  modeBar,
  modeTrailing,
  profileCard,
  onRegisterSpeedTest,
  onTestingChange,
  children,
}: Props) => {
  const text = useDesktopText()
  const pending = useProxySelectionStatus()
  const { t } = useTranslation()
  const navigate = useNavigate()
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
  const [groupMenuAnchor, setGroupMenuAnchor] = useState<HTMLElement | null>(
    null,
  )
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
      setGroupMenuAnchor(null)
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
        `[CurrentProxyCard] 自动延迟检测跳过，组: ${groupName}, 节点: ${proxyName} 未找到`,
      )
      return
    }

    autoCheckInProgressRef.current = true

    const timeout = latestTimeoutRef.current

    try {
      debugLog(
        `[CurrentProxyCard] 自动检测当前节点延迟，组: ${groupName}, 节点: ${proxyName}`,
      )
      await delayManager.checkDelay(proxyMember, groupName, timeout)
    } catch (error) {
      console.error(
        `[CurrentProxyCard] 自动检测当前节点延迟失败，组: ${groupName}, 节点: ${proxyName}`,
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
  useEffect(() => {
    onTestingChange?.(testing)
  }, [testing, onTestingChange])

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
        console.error(
          `[CurrentProxyCard] 延迟测试出错，组: ${groupName}`,
          error,
        )
      } finally {
        setTesting(false)
      }
    }

    refreshProxy()
  })

  useEffect(() => {
    onRegisterSpeedTest?.(() => {
      void handleCheckDelay()
    })
    return () => onRegisterSpeedTest?.(null)
  }, [handleCheckDelay, onRegisterSpeedTest])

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

  const canPickGroup =
    !isGlobalMode && !isDirectMode && selectableGroups.length > 1

  const cleanGroupName = stripLeadingEmoji(selectedGroupName || '-')
  const groupKind = getGroupIconKind(
    selectedGroupName || '',
    selectedGroup?.type,
  )

  const caption = isDirectMode
    ? text('当前出口 · 直连', 'Current exit · Direct')
    : `${text('当前出口', 'Current exit')} · ${cleanGroupName}`

  const linkSx = {
    fontSize: 12,
    color: 'var(--md-text-muted)',
    borderRadius: 'var(--radius-xs)',
    px: 0.75,
    py: 0.35,
    '&:hover': { color: 'text.primary', bgcolor: 'var(--md-hover)' },
  } as const

  return (
    <Box
      className="home-exit"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      {/* Option B: Editorial Exit Header + Attached Underline Mode Bar */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2.5,
            // The switches drop below the exit before its name is cut off.
            flexWrap: 'wrap',
          }}
        >
          <Box sx={{ minWidth: 0, flex: '1 1 340px' }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                mb: 0.5,
                flexWrap: 'wrap',
              }}
            >
              <ButtonBase
                disabled={!canPickGroup}
                onClick={(event) => setGroupMenuAnchor(event.currentTarget)}
                aria-haspopup="menu"
                sx={{
                  ...linkSx,
                  ml: -0.75,
                  gap: 0.65,
                  color: 'text.secondary',
                  '&.Mui-disabled': { color: 'var(--md-text-muted)' },
                }}
              >
                <GroupKindIcon kind={groupKind} size={13} />
                <span>{caption}</span>
                {canPickGroup && <ChevronDown size={13} strokeWidth={2} />}
              </ButtonBase>
              {currentMember && !isDirectMode && (
                <ExitState
                  delay={currentDelay}
                  timeout={defaultLatencyTimeout}
                />
              )}
            </Box>

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 1,
                minWidth: 0,
              }}
            >
              <Typography
                noWrap
                sx={{
                  fontSize: 26,
                  fontWeight: 600,
                  lineHeight: 1.2,
                  letterSpacing: '-0.02em',
                  color: isCoreDataPending
                    ? 'var(--md-text-muted)'
                    : 'text.primary',
                }}
              >
                {isCoreDataPending
                  ? '—'
                  : selectedProxyName ||
                    t('home.components.currentProxy.labels.noActiveNode')}
              </Typography>
              {pending ? (
                <Typography
                  role="status"
                  sx={{ fontSize: 12, color: 'var(--md-text-muted)' }}
                >
                  {text('正在切换至', 'Switching to')} {pending.proxyName}
                </Typography>
              ) : (
                <>
                  {currentMember && !isDirectMode && (
                    <LatencyMeter
                      delay={currentDelay}
                      timeout={defaultLatencyTimeout}
                      trackWidth={0}
                    />
                  )}
                  <ExitIpPill isDirectMode={isDirectMode} />
                </>
              )}
            </Box>
          </Box>

          {aside && (
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 1,
                flexShrink: 0,
              }}
            >
              {aside}
            </Box>
          )}
        </Box>

        {modeBar}
        {!modeBar && modeTrailing && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            {modeTrailing}
          </Box>
        )}
      </Box>

      {children}

      {quickSwitchOptions.length > 0 && (
        <Box
          component="section"
          aria-label={text('节点', 'Nodes')}
          className="surface-card"
          sx={{ overflow: 'hidden' }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              px: 2,
              py: 1.25,
            }}
          >
            <Typography
              sx={{ fontSize: 12, fontWeight: 600, color: 'text.primary' }}
            >
              {text('节点', 'Nodes')}
            </Typography>
            <Box sx={{ flex: 1 }} />
            <ButtonBase sx={linkSx} onClick={() => navigate('/proxies')}>
              {text('全部节点', 'All nodes')} →
            </ButtonBase>
          </Box>
          <Box>
            {quickSwitchOptions.map((option) => {
              const isSelected = option.value === selectedValue
              const optionDelay = delayManager.getDelayFix(
                option.member,
                selectedGroupName,
              )
              const details = memberDetails(option.member)

              return (
                <ButtonBase
                  key={option.value}
                  onClick={() => handleProxyChange(option.value)}
                  aria-pressed={isSelected}
                  sx={{
                    display: 'flex',
                    width: '100%',
                    alignItems: 'center',
                    gap: 1.25,
                    px: 2,
                    height: 38,
                    borderTop: '1px solid var(--md-outline-soft)',
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    bgcolor: 'transparent',
                    boxShadow: isSelected
                      ? 'inset 2px 0 0 var(--accent-blue)'
                      : 'none',
                    transition: 'background-color var(--md-motion-fast)',
                    '&:hover': { bgcolor: 'var(--md-hover)' },
                  }}
                >
                  <Typography
                    noWrap
                    sx={{
                      flex: 1,
                      minWidth: 0,
                      fontSize: 13,
                      fontWeight: isSelected ? 600 : 400,
                      color: isSelected ? 'text.primary' : 'text.secondary',
                    }}
                  >
                    {option.name}
                    {details?.type && (
                      <Box
                        component="span"
                        sx={{
                          ml: 1.25,
                          fontSize: 11,
                          fontWeight: 400,
                          color: 'var(--md-text-muted)',
                        }}
                      >
                        {details.type}
                      </Box>
                    )}
                  </Typography>
                  {isSelected && (
                    <Box
                      component="span"
                      sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 0.4,
                        fontSize: 11.5,
                        color: 'var(--md-text-muted)',
                        flexShrink: 0,
                      }}
                    >
                      <Check size={11} strokeWidth={2.5} />
                      <span>{text('当前出口', 'Active')}</span>
                    </Box>
                  )}
                  <LatencyMeter
                    delay={optionDelay}
                    timeout={defaultLatencyTimeout}
                    trackWidth={120}
                  />
                </ButtonBase>
              )
            })}
          </Box>
          <Box
            sx={{
              px: 2,
              pb: 1.25,
              borderTop: '1px solid var(--md-outline-soft)',
            }}
          >
            <RouteInspector />
          </Box>
        </Box>
      )}

      {profileCard}

      <Menu
        anchorEl={groupMenuAnchor}
        open={Boolean(groupMenuAnchor)}
        onClose={() => setGroupMenuAnchor(null)}
      >
        {selectableGroups.map((group) => {
          const isCurrent = group.name === selectedGroupName
          const kind = getGroupIconKind(group.name, group.type)
          return (
            <MenuItem
              key={group.name}
              selected={isCurrent}
              onClick={() => handleGroupSelect(group.name)}
              sx={{ gap: 1, fontSize: 13 }}
            >
              <GroupKindIcon kind={kind} size={14} />
              <Box component="span" sx={{ flex: 1 }}>
                {stripLeadingEmoji(group.name)}
              </Box>
              {isCurrent && <Check size={14} strokeWidth={2.2} />}
            </MenuItem>
          )
        })}
      </Menu>
    </Box>
  )
}
