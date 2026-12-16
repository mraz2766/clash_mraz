import { WarningRounded } from '@mui/icons-material'
import { Button, ButtonBase, Menu, MenuItem } from '@mui/material'
import { useLockFn } from 'ahooks'
import { Check, ChevronDown, Link2, Zap } from 'lucide-react'
import { useCallback, useEffect, useReducer, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BasePage, TooltipIcon } from '@/components/base'
import {
  setFocusedGroup,
  useFocusedGroup,
} from '@/components/proxy/focused-group'
import { ProviderButton } from '@/components/proxy/provider-button'
import { ProxyGroups } from '@/components/proxy/proxy-groups'
import { ModeControl } from '@/components/shared/mode-control'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useGroupDelayCheck } from '@/hooks/use-group-delay-check'
import { useVerge } from '@/hooks/use-verge'
import {
  useAppRefreshers,
  useClashConfigData,
  useProxiesData,
} from '@/providers/app-data-context'
import {
  getRuntimeProxyChainConfig,
  patchClashMode,
  updateProxyChainConfigInRuntime,
} from '@/services/cmds'
import { showNotice } from '@/services/notice-service'
import {
  isInteractableMember,
  type ProxyGroupView,
  resolveMember,
} from '@/types/proxy-view'
import { resolveDelayTimeout } from '@/utils/delay'
import { stripLeadingEmoji } from '@/utils/display'

const MODES = ['rule', 'global', 'direct'] as const
type Mode = (typeof MODES)[number]
const MODE_SET = new Set<string>(MODES)
const isMode = (value: unknown): value is Mode =>
  typeof value === 'string' && MODE_SET.has(value)

// The page title names the open group and switches to another one, so groups
// stay reachable when the context panel is hidden.
const GroupTitle = ({
  group,
  groups,
}: {
  group: ProxyGroupView
  groups: ProxyGroupView[]
}) => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  if (groups.length < 2) return <>{stripLeadingEmoji(group.name)}</>
  return (
    <>
      <ButtonBase
        className="title-menu"
        aria-haspopup="menu"
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <span>{stripLeadingEmoji(group.name)}</span>
        <ChevronDown size={18} strokeWidth={2.2} />
      </ButtonBase>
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
            {name === group.name && <Check size={14} strokeWidth={2.4} />}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}

const GROUP_KIND: Record<string, [zh: string, en: string]> = {
  Selector: ['手动选择', 'Manual'],
  URLTest: ['自动选择', 'Automatic'],
  Fallback: ['故障转移', 'Fallback'],
  LoadBalance: ['负载均衡', 'Load balance'],
}

const ProxyPage = () => {
  const { t } = useTranslation()
  const text = useDesktopText()
  const { verge } = useVerge()
  const { proxyView } = useProxiesData()
  const focused = useFocusedGroup()

  // Editing changes the meaning of a node click. Only enter it explicitly on this visit.
  const [isChainMode, setIsChainMode] = useState(false)

  const [chainConfigData, dispatchChainConfigData] = useReducer(
    (_: string | null, action: string | null) => action,
    null as string | null,
  )

  const { clashConfig } = useClashConfigData()
  const { refreshClashConfig, refreshProxy } = useAppRefreshers()

  const updateChainConfigData = useCallback((value: string | null) => {
    dispatchChainConfigData(value)
  }, [])

  const normalizedMode = clashConfig?.mode?.toLowerCase()
  const curMode = isMode(normalizedMode) ? normalizedMode : undefined
  const groups =
    curMode === 'global'
      ? proxyView?.global
        ? [proxyView.global]
        : []
      : (proxyView?.groups ?? []).filter(({ hidden }) => !hidden)
  const group =
    curMode === 'direct'
      ? null
      : (groups.find(({ name }) => name === focused) ?? groups[0] ?? null)

  const [testingGroup, setTestingGroup] = useState<string | null>(null)
  const checkGroupDelay = useGroupDelayCheck()
  const testGroup = useLockFn(async () => {
    if (!proxyView || !group) return
    setTestingGroup(group.name)
    try {
      await checkGroupDelay(
        group.members
          .map((member) => resolveMember(proxyView, member))
          .filter(isInteractableMember),
        group.name,
        resolveDelayTimeout(verge?.default_latency_timeout),
      )
    } catch (error) {
      console.error(`[ProxyPage] 延迟测试出错，组: ${group.name}`, error)
    } finally {
      setTestingGroup(null)
      refreshProxy()
    }
  })

  const onChangeMode = useLockFn(async (mode: Mode) => {
    try {
      // patchClashMode 在后端 PATCH 失败时会 reject，需提示用户而非静默失败
      await patchClashMode(mode)
      refreshClashConfig()
    } catch (error) {
      showNotice.error(error)
    }
  })

  const onToggleChainMode = useLockFn(async () => {
    // Closing a draft must not rebuild the core or remove subscription dialers.
    if (isChainMode && localStorage.getItem('proxy-chain-exit-node')) {
      try {
        await updateProxyChainConfigInRuntime(null)
        localStorage.removeItem('proxy-chain-group')
        localStorage.removeItem('proxy-chain-exit-node')
      } catch (error) {
        showNotice.error(error)
        return
      }
    }
    setIsChainMode(!isChainMode)
  })

  // 当开启链式代理模式时，获取配置数据
  useEffect(() => {
    if (!isChainMode) {
      updateChainConfigData(null)
      return
    }

    let cancelled = false

    const fetchChainConfig = async () => {
      try {
        const exitNode = localStorage.getItem('proxy-chain-exit-node')

        if (!exitNode) {
          if (!cancelled) {
            updateChainConfigData('')
          }
          return
        }

        const configData = await getRuntimeProxyChainConfig(exitNode)
        if (!cancelled) {
          updateChainConfigData(configData || '')
        }
      } catch (error) {
        console.error('Failed to get runtime proxy chain config:', error)
        if (!cancelled) {
          updateChainConfigData('')
        }
      }
    }

    fetchChainConfig()

    return () => {
      cancelled = true
    }
  }, [isChainMode, updateChainConfigData])

  useEffect(() => {
    if (normalizedMode && !isMode(normalizedMode)) {
      onChangeMode('rule')
    }
  }, [normalizedMode, onChangeMode])

  return (
    <BasePage
      full
      contentStyle={{ height: '100%' }}
      title={
        isChainMode ? (
          <>
            {t('proxies.page.title.chainMode')}
            <TooltipIcon
              title={t('proxies.page.chain.warning')}
              icon={WarningRounded}
              color="warning"
              sx={{ p: 0.25, ml: 0.75 }}
            />
          </>
        ) : group ? (
          <GroupTitle group={group} groups={groups} />
        ) : (
          t('proxies.page.title.default')
        )
      }
      subtitle={
        !isChainMode && group
          ? [
              text(...(GROUP_KIND[group.type] ?? [group.type, group.type])),
              group.now && `${text('当前', 'now')} ${group.now}`,
            ]
              .filter(Boolean)
              .join(' · ')
          : undefined
      }
      header={
        <>
          <ProviderButton />
          <ModeControl value={curMode} onChange={onChangeMode} />
          <Button
            variant="outlined"
            className="chain-toggle"
            aria-pressed={isChainMode}
            onClick={onToggleChainMode}
            startIcon={<Link2 size={14} strokeWidth={2.2} />}
          >
            {t('proxies.page.actions.toggleChain')}
          </Button>
          {!isChainMode && group && (
            <Button
              variant="contained"
              startIcon={<Zap size={14} strokeWidth={2.2} />}
              disabled={testingGroup !== null}
              onClick={() => void testGroup()}
            >
              {testingGroup
                ? text('测速中', 'Testing')
                : text('测速全组', 'Test group')}
            </Button>
          )}
        </>
      }
    >
      <ProxyGroups
        mode={curMode ?? 'rule'}
        group={group}
        isChainMode={isChainMode}
        chainConfigData={chainConfigData}
      />
    </BasePage>
  )
}

export default ProxyPage
