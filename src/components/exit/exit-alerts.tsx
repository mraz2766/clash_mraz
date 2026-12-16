import { useEffect } from 'react'
import { useNavigate } from 'react-router'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { useProfiles } from '@/hooks/use-profiles'
import { useToggleTun } from '@/hooks/use-toggle-tun'
import { useUpdateProfile } from '@/hooks/use-update-profile'
import { useVerge } from '@/hooks/use-verge'
import { showNotice } from '@/services/notice-service'
import {
  usePrivacyProbeStore,
  webRtcExposes,
} from '@/services/privacy-probe-store'
import { describeSubscription } from '@/utils/subscription'

import { useExit } from './exit-context'

interface Alert {
  key: string
  tone: 'warning' | 'error'
  title: string
  note: string
  action: string
  run: () => void
}

/**
 * Only what puts the user at risk, each with the one thing that fixes it. With
 * nothing wrong there is nothing here.
 */
export const ExitAlerts = () => {
  const text = useDesktopText()
  const navigate = useNavigate()
  const { takenOver, tunOn, isDirect, mode } = useExit()
  const { current } = useProfiles()
  const { updating, update } = useUpdateProfile()
  const toggleTun = useToggleTun()
  const { verge } = useVerge()
  const {
    status,
    dnsProbe,
    webrtcProbe,
    refreshPrivacyStatus,
    runDnsAndExitIpProbe,
  } = usePrivacyProbeStore()
  const dnsSettings = verge?.enable_dns_settings
  useEffect(() => {
    void refreshPrivacyStatus()
  }, [takenOver, tunOn, dnsSettings, mode, refreshPrivacyStatus])

  const alerts: Alert[] = []
  const probed = dnsProbe.result
  const proxied = takenOver && !isDirect
  if (proxied && probed?.isMainlandCn && !dnsProbe.pending)
    alerts.push({
      key: 'mainland',
      tone: 'error',
      title: text('出口还在国内', 'The exit is still in mainland China'),
      note: text(
        `检测到的地址是 ${probed.ip ?? '未知'}，节点可能没有生效`,
        `The detected address is ${probed.ip ?? 'unknown'}; the node may not be working`,
      ),
      action: text('重新检测', 'Check again'),
      run: () => void runDnsAndExitIpProbe(),
    })
  // The browser policy already keeps Chrome and Edge from showing it.
  const guarded = status?.webrtcGuardEnabled && status.webrtcPolicyAligned
  if (
    proxied &&
    !tunOn &&
    !guarded &&
    !webrtcProbe.pending &&
    !dnsProbe.pending &&
    webRtcExposes(webrtcProbe.publicIp, probed?.ip)
  )
    alerts.push({
      key: 'webrtc',
      tone: 'warning',
      title: text(
        '网页通话可能看到你的真实地址',
        'Web calls may reveal your real address',
      ),
      note: text(
        `WebRTC 检测到 ${webrtcProbe.publicIp}，和当前出口不同`,
        `WebRTC shows ${webrtcProbe.publicIp}, which is not the exit`,
      ),
      action: text('开启虚拟网卡', 'Turn on TUN'),
      run: () => void toggleTun(true).catch((error) => showNotice.error(error)),
    })
  const subscription = describeSubscription(current)
  if (current && subscription.level !== 'ok')
    alerts.push({
      key: 'quota',
      tone: subscription.level,
      title: subscription.expired
        ? text('订阅已经到期', 'The subscription has expired')
        : subscription.ratio >= 0.9
          ? text('订阅流量快用完了', 'The subscription is almost used up')
          : text(
              `订阅还有 ${subscription.daysLeft} 天到期`,
              `The subscription expires in ${subscription.daysLeft} days`,
            ),
      note: current.name ?? '',
      action: updating
        ? text('更新中', 'Updating')
        : current.type === 'remote'
          ? text('更新订阅', 'Update')
          : text('查看订阅', 'Open'),
      run: () =>
        current.type === 'remote' ? void update(current) : navigate('/profile'),
    })

  return alerts.slice(0, 2).map((alert) => (
    <div key={alert.key} className="exit-alert" data-tone={alert.tone}>
      <p role="status">
        <b>{alert.title}</b>
        <span>{alert.note}</span>
      </p>
      <button type="button" className="plain-button" onClick={alert.run}>
        {alert.action}
      </button>
    </div>
  ))
}
