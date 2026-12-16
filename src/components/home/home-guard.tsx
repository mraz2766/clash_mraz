import { ButtonBase } from '@mui/material'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { useVerge } from '@/hooks/use-verge'
import { useClashConfigData } from '@/providers/app-data-context'
import { usePrivacyProbeStore } from '@/services/privacy-probe-store'

type Tone = 'success' | 'warning' | 'error' | 'idle'

interface Row {
  key: string
  title: string
  value: string
  tone: Tone
  onClick: () => void
}

// Leak protection and the exit's whereabouts, as reported by the probes.
export const HomeGuard = () => {
  const text = useDesktopText()
  const navigate = useNavigate()
  const { verge } = useVerge()
  const { clashConfig } = useClashConfigData()
  const {
    status,
    dnsProbe,
    webrtcProbe,
    refreshPrivacyStatus,
    runDnsAndExitIpProbe,
    runWebRtcProbe,
  } = usePrivacyProbeStore()

  const tunFlag = verge?.enable_tun_mode
  const sysproxyFlag = verge?.enable_system_proxy
  const dnsFlag = verge?.enable_dns_settings
  const mode = clashConfig?.mode?.toLowerCase() || 'rule'

  useEffect(() => {
    void refreshPrivacyStatus()
  }, [tunFlag, sysproxyFlag, dnsFlag, mode, refreshPrivacyStatus])

  const dnsReady =
    Boolean(status?.tunActive) &&
    Boolean(status?.fakeIpEnabled) &&
    Boolean(status?.proxyNameserversOnly) &&
    Boolean(status?.strictTunDns)
  const probed = dnsProbe.result
  const [dnsValue, dnsTone, dnsDetail]: [string, Tone, string?] =
    dnsProbe.pending
      ? [text('探测中', 'Probing'), 'idle']
      : probed
        ? probed.ok && !probed.isMainlandCn
          ? [text('实测 0 泄露', 'No leak found'), 'success', probed.detail]
          : [text('可能泄露', 'Possible leak'), 'error', probed.detail]
        : dnsProbe.error
          ? [text('探测失败', 'Probe failed'), 'warning', dnsProbe.error]
          : status == null
            ? [text('读取中', 'Loading'), 'idle']
            : dnsReady
              ? [text('已就绪', 'Ready'), 'success']
              : status.tunActive
                ? [text('需检查配置', 'Check config'), 'warning']
                : [text('未开虚拟网卡', 'TUN is off'), 'warning']

  const [rtcValue, rtcTone]: [string, Tone] = webrtcProbe.pending
    ? [text('探测中', 'Probing'), 'idle']
    : webrtcProbe.label
      ? [
          webrtcProbe.label,
          webrtcProbe.tone === 'success' ? 'success' : 'warning',
        ]
      : status == null
        ? [text('读取中', 'Loading'), 'idle']
        : status.webrtcPolicyAligned
          ? [text('策略已同步', 'Policy synced'), 'success']
          : status.webrtcGuardEnabled
            ? [text('浏览器未对齐', 'Browser differs'), 'warning']
            : [text('未启用', 'Off'), 'warning']

  const rows: Row[] = [
    {
      key: 'dns',
      title: 'DNS',
      value: dnsValue,
      tone: dnsTone,
      onClick: () => void runDnsAndExitIpProbe(),
    },
    {
      key: 'webrtc',
      title: 'WebRTC',
      value: rtcValue,
      tone: rtcTone,
      onClick: () => void runWebRtcProbe(),
    },
    {
      key: 'direct',
      title: text('国内直连 DoH', 'Direct DoH'),
      value:
        mode === 'global'
          ? text('全局模式跳过', 'Skipped')
          : status?.directDohEnabled
            ? text('已启用', 'On')
            : text('未配置', 'Not set'),
      tone:
        mode === 'global'
          ? 'idle'
          : status?.directDohEnabled
            ? 'success'
            : 'warning',
      onClick: () => navigate('/rules'),
    },
    {
      key: 'rules',
      title: text('分流规则', 'Rules'),
      value: status?.ruleCount
        ? text(`${status.ruleCount} 条`, String(status.ruleCount))
        : '—',
      tone: 'idle',
      onClick: () => navigate('/rules'),
    },
  ]

  return (
    <div className="home-guard">
      <h2>{text('防护', 'Protection')}</h2>
      {rows.map((row) => (
        <ButtonBase
          key={row.key}
          className="home-fact"
          data-tone={row.tone}
          title={row.key === 'dns' ? dnsDetail : undefined}
          onClick={row.onClick}
        >
          <i className="status-dot" />
          <span>{row.title}</span>
          <em>{row.value}</em>
        </ButtonBase>
      ))}
      {probed?.ip && (
        <>
          <h2>{text('出口位置', 'Exit location')}</h2>
          <div className="home-fact">
            <span>{text('地区', 'Region')}</span>
            <em>{probed.country ?? '—'}</em>
          </div>
          <div className="home-fact">
            <span>{text('运营商', 'Network')}</span>
            <em title={probed.isp ?? undefined}>{probed.isp ?? '—'}</em>
          </div>
        </>
      )}
    </div>
  )
}
