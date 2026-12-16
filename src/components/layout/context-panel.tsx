import { ButtonBase } from '@mui/material'
import dayjs from 'dayjs'
import { CircleCheck, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { LightweightTrafficErrorBoundary } from '@/components/shared/traffic-error-boundary'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useMemoryData } from '@/hooks/use-memory-data'
import { useProfiles } from '@/hooks/use-profiles'
import { useSystemProxyState } from '@/hooks/use-system-proxy-state'
import { useSystemState } from '@/hooks/use-system-state'
import { useTrafficData } from '@/hooks/use-traffic-data'
import { useUpdateProfile } from '@/hooks/use-update-profile'
import { useVerge } from '@/hooks/use-verge'
import { useVisibility } from '@/hooks/use-visibility'
import {
  useClashConfigData,
  useProxiesData,
} from '@/providers/app-data-context'
import { usePrivacyProbeStore } from '@/services/privacy-probe-store'
import { requestService } from '@/services/service-request'
import parseTraffic from '@/utils/parse-traffic'
import { describeSubscription } from '@/utils/subscription'

import { ContextGroups } from './context-groups'

const Greeting = () => {
  const text = useDesktopText()
  const visible = useVisibility()
  const [now, setNow] = useState(() => dayjs())
  useEffect(() => {
    if (!visible) return
    const tick = () => setNow(dayjs())
    const timer = window.setInterval(tick, 20_000)
    queueMicrotask(tick)
    return () => window.clearInterval(timer)
  }, [visible])

  const hour = now.hour()
  const greeting =
    hour < 5
      ? text('夜深了', 'Good night')
      : hour < 12
        ? text('早上好', 'Good morning')
        : hour < 18
          ? text('下午好', 'Good afternoon')
          : text('晚上好', 'Good evening')
  return (
    <div className="context-panel__head">
      <div className="context-panel__greeting">{greeting}</div>
      <div className="context-panel__note">{now.format('ddd HH:mm')}</div>
    </div>
  )
}

interface Signal {
  key: string
  tone: 'success' | 'warning' | 'error'
  title: string
  note: string
  onClick?: () => void
}

// Things worth acting on, read from live state. Nothing here is decorative.
const Signals = () => {
  const text = useDesktopText()
  const navigate = useNavigate()
  const { verge } = useVerge()
  const { current } = useProfiles()
  const { indicator: sysproxyOn } = useSystemProxyState()
  const { isTunModeAvailable, isLoading } = useSystemState()
  const { dnsProbe } = usePrivacyProbeStore()
  const { clashConfig } = useClashConfigData()
  const subscription = describeSubscription(current)
  const tunOn = Boolean(verge?.enable_tun_mode && isTunModeAvailable)
  const signals: Signal[] = []

  if (!current) {
    signals.push({
      key: 'profile',
      tone: 'warning',
      title: text('还没有导入订阅', 'No subscription yet'),
      note: text('导入后即可使用节点', 'Import one to get nodes'),
      onClick: () => navigate('/profile'),
    })
  } else if (subscription.level !== 'ok') {
    signals.push({
      key: 'quota',
      tone: subscription.level,
      title: subscription.expired
        ? text('订阅已到期', 'Subscription expired')
        : subscription.ratio >= 0.9
          ? text('订阅流量即将用完', 'Subscription data is running out')
          : text('订阅即将到期', 'Subscription expires soon'),
      note: current.name ?? '',
      onClick: () => navigate('/profile'),
    })
  }
  if (!sysproxyOn && !tunOn) {
    signals.push({
      key: 'entry',
      tone: 'warning',
      title: text('代理入口未开启', 'No proxy entry is on'),
      note: text('应用流量目前没有经过代理', 'Apps are not using the proxy'),
      onClick: () => navigate('/'),
    })
  }
  if (
    dnsProbe.result?.isMainlandCn &&
    clashConfig?.mode?.toLowerCase() !== 'direct'
  ) {
    signals.push({
      key: 'dns',
      tone: 'error',
      title: text('出口仍在国内', 'Exit is still in mainland China'),
      note: dnsProbe.result.ip ?? '',
      onClick: () => navigate('/'),
    })
  }
  if (!isLoading && !isTunModeAvailable) {
    signals.push({
      key: 'tun',
      tone: 'warning',
      title: text('虚拟网卡需要安装服务', 'TUN needs the service'),
      note: text('安装后可接管全部应用流量', 'Then it can carry all traffic'),
      onClick: () =>
        requestService({
          reason: 'tunNeedsService',
          restore: { enable_tun_mode: true },
        }),
    })
  }
  if (signals.length === 0) {
    signals.push({
      key: 'ok',
      tone: 'success',
      title: text('一切正常', 'All good'),
      note: text('没有需要处理的事', 'Nothing needs attention'),
    })
  }

  return (
    <>
      <h2>{text('信号', 'Signals')}</h2>
      {signals.slice(0, 3).map((signal) => {
        const Icon = signal.tone === 'success' ? CircleCheck : TriangleAlert
        return (
          <ButtonBase
            key={signal.key}
            className="context-signal"
            data-tone={signal.tone}
            disabled={!signal.onClick}
            onClick={signal.onClick}
          >
            <Icon size={14} strokeWidth={2.2} />
            <div>
              <b>{signal.title}</b>
              <small>{signal.note}</small>
            </div>
          </ButtonBase>
        )
      })}
    </>
  )
}

const Traffic = () => {
  const { verge } = useVerge()
  const text = useDesktopText()
  const visible = useVisibility()
  const showMemory = verge?.enable_memory_usage ?? true
  const {
    response: { data: traffic },
  } = useTrafficData({ enabled: visible })
  const {
    response: { data: memory },
  } = useMemoryData({ enabled: showMemory && visible })
  return (
    <div className="context-traffic">
      <span title={text('下载速率', 'Download')}>
        ↓ {parseTraffic(traffic?.down || 0).join(' ')}/s
      </span>
      <span title={text('上传速率', 'Upload')}>
        ↑ {parseTraffic(traffic?.up || 0).join(' ')}/s
      </span>
      {showMemory && (
        <span title={text('内核内存', 'Core memory')}>
          {parseTraffic(memory?.inuse || 0).join(' ')}
        </span>
      )}
    </div>
  )
}

const Quota = () => {
  const text = useDesktopText()
  const navigate = useNavigate()
  const { current } = useProfiles()
  const { updating, update } = useUpdateProfile()
  if (!current) return null
  const { ratio, total, used, daysLeft, expired, level } =
    describeSubscription(current)
  const remote = current.type === 'remote'
  return (
    <div className="context-quota">
      <div>
        <b title={current.name}>{current.name}</b>
        <span>
          {expired
            ? text('已到期', 'Expired')
            : daysLeft === null
              ? ''
              : text(`剩余 ${daysLeft} 天`, `${daysLeft}d left`)}
        </span>
      </div>
      {total > 0 && (
        <div className="usage-track">
          <span
            style={{
              width: `${ratio * 100}%`,
              background:
                level === 'ok' ? 'var(--accent)' : `var(--md-${level})`,
            }}
          />
        </div>
      )}
      <div>
        <span>
          {total > 0
            ? `${text('已用', 'Used')} ${parseTraffic(used).join(' ')} / ${parseTraffic(total).join(' ')}`
            : text('不限流量', 'Unlimited')}
        </span>
        <ButtonBase
          disabled={updating}
          onClick={() => (remote ? void update(current) : navigate('/profile'))}
        >
          {updating
            ? text('更新中', 'Syncing')
            : remote
              ? text('更新', 'Sync')
              : text('管理', 'Open')}
        </ButtonBase>
      </div>
    </div>
  )
}

// The middle column: what needs attention, where each group goes and what is
// left of the subscription, the same on every page.
export const ContextPanel = () => {
  const text = useDesktopText()
  // Home already shows live speed in its own cards.
  const onHome = useLocation().pathname === '/'
  const { proxyView } = useProxiesData()
  const { clashConfig } = useClashConfigData()
  const mode = clashConfig?.mode?.toLowerCase()
  const groups =
    mode === 'direct' || !proxyView
      ? []
      : mode === 'global'
        ? proxyView.global
          ? [proxyView.global]
          : []
        : proxyView.groups.filter(({ hidden }) => !hidden)

  return (
    <aside className="shell-panel context-panel">
      <Greeting />
      <Signals />
      {groups.length > 0 && (
        <>
          <h2>{text('代理组', 'Proxy groups')}</h2>
          <ContextGroups groups={groups} />
        </>
      )}
      <div className="context-foot">
        {!onHome && (
          <LightweightTrafficErrorBoundary>
            <Traffic />
          </LightweightTrafficErrorBoundary>
        )}
        <Quota />
      </div>
    </aside>
  )
}
