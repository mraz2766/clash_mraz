/* eslint-disable @eslint-react/set-state-in-effect */
import { CheckRounded, ExpandMoreRounded } from '@mui/icons-material'
import { Box, ButtonBase, Menu, MenuItem, Typography } from '@mui/material'
import { useLockFn } from 'ahooks'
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
import { useDesktopText } from '@/hooks/use-desktop-text'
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
  findCurrentGroupMember,
  getRecord,
  isInteractableMember,
  resolveMember,
  type ProxyGroupView,
  type ResolvedProxyMember,
} from '@/types/proxy-view'
import { debugLog } from '@/utils/debug'
import { compareByDelay, DEFAULT_DELAY_TIMEOUT } from '@/utils/delay'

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

  const effectiveTimeout =
    typeof latencyTimeout === 'number' && latencyTimeout > 0
      ? latencyTimeout
      : DEFAULT_DELAY_TIMEOUT

  return options
    .map((option) => ({ option, delay: delayOf(option.member) }))
    .sort((a, b) => {
      const byDelay = compareByDelay(a.delay, b.delay, effectiveTimeout)
      return byDelay || a.option.name.localeCompare(b.option.name)
    })
    .map(({ option }) => option)
}

/**
 * Latency stays muted while healthy; only slow or failed nodes take colour,
 * so the panel is grey unless something needs attention.
 */
export const DelayText = ({
  delay,
  timeout,
}: {
  delay: number
  timeout?: number
}) => {
  const color = delayManager.formatDelayColor(delay, timeout)
  const label = delayManager.formatDelay(delay, timeout)
  const tone =
    color === 'error.main'
      ? 'error.main'
      : color === 'warning.main'
        ? 'warning.main'
        : 'var(--md-text-muted)'
  return (
    <Typography
      component="span"
      sx={{
        fontSize: 12,
        color: tone,
        fontVariantNumeric: 'tabular-nums',
        flexShrink: 0,
      }}
    >
      {/^\d+$/.test(label) ? `${label} ms` : label}
    </Typography>
  )
}

interface Props {
  /** Rendered to the right of the current exit (the connection toggles). */
  aside?: ReactNode
  /** Rendered between the current exit and the quick-switch list. */
  children?: ReactNode
}

export const CurrentProxyCard = ({ aside, children }: Props) => {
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
  const defaultLatencyTimeout = verge?.default_latency_timeout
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
  const latestTimeoutRef = useRef<number>(
    verge?.default_latency_timeout || 10000,
  )
  const latestProxyMemberRef = useRef<ResolvedProxyMember | null>(null)

  useEffect(() => {
    latestTimeoutRef.current = verge?.default_latency_timeout || 10000
  }, [verge?.default_latency_timeout])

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
    const primaryKeywords = ['auto', 'select', 'proxy', '节点选择', '自动选择']
    const primaryGroup =
      selectableGroups.find((group) =>
        primaryKeywords.some((keyword) =>
          group.name.toLowerCase().includes(keyword.toLowerCase()),
        ),
      ) ?? selectableGroups[0]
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

    const timeout = latestTimeoutRef.current || 10000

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
  const handleCheckDelay = useLockFn(async () => {
    const groupName = selectedGroupName
    if (!groupName || isDirectMode) return

    const timeout = verge?.default_latency_timeout || 10000

    const interactable = unsortedProxyOptions
      .map(({ member }) => member)
      .filter(isInteractableMember)
      .filter(({ ref }) => ref.name !== 'DIRECT' && ref.name !== 'REJECT')

    if (interactable.length > 0) {
      setTesting(true)
      try {
        await delayManager.checkListDelay(interactable, groupName, timeout)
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

  const caption = isDirectMode
    ? text('当前出口 · 直连', 'Current exit · Direct')
    : `${text('当前出口', 'Current exit')} · ${selectedGroupName || '-'}`

  const linkSx = {
    fontSize: 12,
    color: 'var(--md-text-muted)',
    borderRadius: 'var(--radius-xs)',
    px: 0.5,
    '&:hover': { color: 'text.primary' },
  } as const

  return (
    <Box className="home-exit">
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 3,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <ButtonBase
            disabled={!canPickGroup}
            onClick={(event) => setGroupMenuAnchor(event.currentTarget)}
            aria-haspopup="menu"
            sx={{
              ...linkSx,
              ml: -0.5,
              mb: 0.5,
              gap: 0.25,
              '&.Mui-disabled': { color: 'var(--md-text-muted)' },
            }}
          >
            {caption}
            {canPickGroup && <ExpandMoreRounded sx={{ fontSize: 16 }} />}
          </ButtonBase>
          <Typography
            noWrap
            sx={{
              fontSize: 24,
              fontWeight: 600,
              lineHeight: 1.25,
              letterSpacing: '-0.3px',
              color: isCoreDataPending ? 'var(--md-text-muted)' : undefined,
            }}
          >
            {isCoreDataPending
              ? '—'
              : selectedProxyName ||
                t('home.components.currentProxy.labels.noActiveNode')}
          </Typography>
          <Box sx={{ mt: 0.25, minHeight: 18 }}>
            {pending ? (
              <Typography
                role="status"
                sx={{ fontSize: 12, color: 'var(--md-text-muted)' }}
              >
                {text('正在切换至', 'Switching to')} {pending.proxyName}
              </Typography>
            ) : (
              currentMember &&
              !isDirectMode && (
                <DelayText
                  delay={currentDelay}
                  timeout={defaultLatencyTimeout}
                />
              )
            )}
          </Box>
        </Box>
        {aside && (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 1.25,
              flexShrink: 0,
            }}
          >
            {aside}
          </Box>
        )}
      </Box>

      {children}

      {quickSwitchOptions.length > 0 && (
        <Box component="section" aria-label={text('快速切换', 'Quick switch')}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              mb: 0.5,
            }}
          >
            <Typography sx={{ fontSize: 12, color: 'var(--md-text-muted)' }}>
              {text('快速切换', 'Quick switch')}
            </Typography>
            <Box sx={{ flex: 1 }} />
            <ButtonBase
              sx={linkSx}
              onClick={handleCheckDelay}
              disabled={testing}
            >
              {testing ? text('测速中…', 'Testing…') : text('测速', 'Test')}
            </ButtonBase>
            <ButtonBase sx={linkSx} onClick={() => navigate('/proxies')}>
              {text('全部节点', 'All nodes')} →
            </ButtonBase>
          </Box>
          <Box sx={{ mx: -1.25 }}>
            {quickSwitchOptions.map((option) => {
              const isSelected = option.value === selectedValue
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
                    px: 1.25,
                    height: 34,
                    borderRadius: 'var(--radius-control)',
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    bgcolor: isSelected ? 'var(--md-hover)' : 'transparent',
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
                      fontWeight: isSelected ? 500 : 400,
                      color: isSelected ? 'text.primary' : 'text.secondary',
                    }}
                  >
                    {option.name}
                  </Typography>
                  {isSelected && (
                    <CheckRounded
                      sx={{ fontSize: 15, color: 'text.primary' }}
                    />
                  )}
                  <Box sx={{ width: 64, textAlign: 'right' }}>
                    <DelayText
                      delay={delayManager.getDelayFix(
                        option.member,
                        selectedGroupName,
                      )}
                      timeout={defaultLatencyTimeout}
                    />
                  </Box>
                </ButtonBase>
              )
            })}
          </Box>
          <RouteInspector />
        </Box>
      )}

      <Menu
        anchorEl={groupMenuAnchor}
        open={Boolean(groupMenuAnchor)}
        onClose={() => setGroupMenuAnchor(null)}
      >
        {selectableGroups.map((group) => (
          <MenuItem
            key={group.name}
            selected={group.name === selectedGroupName}
            onClick={() => handleGroupSelect(group.name)}
          >
            {group.name}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  )
}
