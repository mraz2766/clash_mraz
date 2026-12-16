import { Box, ButtonBase, Menu, MenuItem, Tooltip } from '@mui/material'
import {
  Check,
  ChevronDown,
  Copy,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { usePrivacyProbeStore } from '@/services/privacy-probe-store'
import { memberDetails } from '@/types/proxy-view'
import { classifyDelay } from '@/utils/delay'
import { stripLeadingEmoji } from '@/utils/display'

import type { CurrentExit } from './use-current-exit'

// Exit address from the last probe: click to copy, or to retry when missing.
const ExitAddress = ({ isDirectMode }: { isDirectMode: boolean }) => {
  const text = useDesktopText()
  const { dnsProbe, runDnsAndExitIpProbe } = usePrivacyProbeStore()
  const [copied, setCopied] = useState(false)
  const { ip, countryCode, isMainlandCn } = dnsProbe.result ?? {}

  if (!ip) {
    return (
      <ButtonBase
        className="exit-ip"
        disabled={dnsProbe.pending}
        onClick={() => void runDnsAndExitIpProbe()}
      >
        {dnsProbe.pending
          ? text('探测出口 IP…', 'Detecting exit IP…')
          : text('出口 IP 未获取，重试', 'No exit IP, retry')}
      </ButtonBase>
    )
  }
  return (
    <>
      <Tooltip
        title={
          copied ? text('已复制', 'Copied') : text('点击复制', 'Click to copy')
        }
      >
        <ButtonBase
          className="exit-ip exit-ip--mono"
          onClick={() => {
            void navigator.clipboard?.writeText(ip).then(() => {
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1400)
            })
          }}
        >
          {ip}
          {copied ? (
            <Check size={11} strokeWidth={2.4} />
          ) : (
            <Copy size={11} strokeWidth={2} />
          )}
        </ButtonBase>
      </Tooltip>
      {countryCode && (
        <span
          className="exit-chip"
          data-tone={isMainlandCn && !isDirectMode ? 'warning' : undefined}
        >
          {countryCode}
        </span>
      )}
      <Tooltip title={text('刷新出口 IP', 'Refresh exit IP')}>
        <ButtonBase
          className="exit-ip"
          disabled={dnsProbe.pending}
          aria-label={text('刷新出口 IP', 'Refresh exit IP')}
          onClick={() => void runDnsAndExitIpProbe()}
        >
          <RefreshCw
            size={11}
            strokeWidth={2.2}
            style={
              dnsProbe.pending
                ? { animation: 'workspace-spin 1s linear infinite' }
                : undefined
            }
          />
        </ButtonBase>
      </Tooltip>
    </>
  )
}

interface Props {
  exit: CurrentExit
  /** The system proxy and TUN switches, kept at the top right. */
  toggles?: ReactNode
}

export const ExitHeader = ({ exit, toggles }: Props) => {
  const text = useDesktopText()
  const { t } = useTranslation()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const { isDirectMode, groups, groupName, nodeName, member, pending } = exit

  const state = isDirectMode
    ? 'untested'
    : classifyDelay(exit.delay, exit.timeout)
  const [tone, label, Icon] =
    state === 'measured'
      ? (['success', text('在线', 'Online'), ShieldCheck] as const)
      : state === 'timeout' || state === 'error'
        ? (['error', text('无响应', 'No response'), ShieldAlert] as const)
        : ([
            'idle',
            isDirectMode
              ? text('直连模式', 'Direct mode')
              : state === 'testing'
                ? text('检测中', 'Checking')
                : text('未测速', 'Not tested'),
            ShieldQuestion,
          ] as const)
  const type = member && !isDirectMode ? memberDetails(member)?.type : undefined

  return (
    <div className="home-exit">
      <div className="exit-badge" data-tone={tone}>
        <Icon size={22} strokeWidth={2} />
      </div>
      <div className="exit-main">
        <ButtonBase
          className="exit-group"
          disabled={groups.length < 2}
          aria-haspopup="menu"
          onClick={(event) => setAnchor(event.currentTarget)}
        >
          {isDirectMode
            ? text('当前出口 · 直连', 'Current exit · Direct')
            : `${text('当前出口', 'Current exit')} · ${stripLeadingEmoji(groupName || '-')}`}
          {groups.length > 1 && <ChevronDown size={13} strokeWidth={2.4} />}
        </ButtonBase>
        <h1 title={nodeName}>
          {exit.isCoreDataPending
            ? '—'
            : nodeName || t('home.components.currentProxy.labels.noActiveNode')}
        </h1>
        <div className="exit-meta">
          {pending ? (
            <span role="status">
              {text('正在切换至', 'Switching to')} {pending.proxyName}
            </span>
          ) : (
            <>
              <span className="exit-state" data-tone={tone}>
                <i className="status-dot" />
                {label}
              </span>
              <ExitAddress isDirectMode={isDirectMode} />
              {type && <span className="exit-chip">{type}</span>}
            </>
          )}
        </div>
      </div>
      {toggles && <div className="exit-toggles">{toggles}</div>}

      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
      >
        {groups.map((group) => (
          <MenuItem
            key={group.name}
            selected={group.name === groupName}
            onClick={() => {
              setAnchor(null)
              exit.selectGroup(group.name)
            }}
            sx={{ gap: 2 }}
          >
            <Box component="span" sx={{ flex: 1 }}>
              {stripLeadingEmoji(group.name)}
            </Box>
            {group.name === groupName && <Check size={14} strokeWidth={2.4} />}
          </MenuItem>
        ))}
      </Menu>
    </div>
  )
}
