import { useEffect } from 'react'
import { useNavigate } from 'react-router'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { useClashConfigData } from '@/providers/app-data-context'
import {
  usePrivacyProbeStore,
  compareWebRtc,
} from '@/services/privacy-probe-store'

type Tone = 'success' | 'warning' | 'error' | 'idle'

interface Row {
  key: string
  title: string
  value: string
  tone: Tone
  onClick: () => void
}

// Leak protection and the exit's whereabouts, as reported by the probes.
export const GuardRows = () => {
  const text = useDesktopText()
  const navigate = useNavigate()
  const { clashConfig } = useClashConfigData()
  const {
    status,
    dnsProbe,
    webrtcProbe,
    refreshPrivacyStatus,
    runDnsAndExitIpProbe,
    runWebRtcProbe,
  } = usePrivacyProbeStore()

  const mode = clashConfig?.mode?.toLowerCase() || 'rule'

  useEffect(() => {
    void refreshPrivacyStatus()
  }, [refreshPrivacyStatus])

  const dnsReady =
    Boolean(status?.tunActive) &&
    Boolean(status?.fakeIpEnabled) &&
    Boolean(status?.proxyNameserversOnly) &&
    Boolean(status?.strictTunDns)
  const probed = dnsProbe.result
  const resolvers = probed?.resolvers ?? []
  const dnsDetail = resolvers.length
    ? resolvers.join(', ')
    : (dnsProbe.error ?? undefined)
  const [dnsValue, dnsTone]: [string, Tone] = dnsProbe.pending
    ? [text('探测中', 'Probing'), 'idle']
    : !resolvers.length
      ? [text('未获取到解析器', 'No resolver observed'), 'warning']
      : status?.tunActive && !dnsReady
        ? [text('需检查配置', 'Check config'), 'warning']
        : [
            text(
              `检测到 ${resolvers.length} 个解析器`,
              `Resolvers observed: ${resolvers.length}`,
            ),
            'idle',
          ]

  const rtc = compareWebRtc(webrtcProbe.addresses, probed?.ip)
  const [rtcValue, rtcTone]: [string, Tone] =
    webrtcProbe.pending || dnsProbe.pending
      ? [text('探测中', 'Probing'), 'idle']
      : rtc.kind === 'different'
        ? [
            text(`地址不一致 · ${rtc.ip}`, `Different address · ${rtc.ip}`),
            'warning',
          ]
        : webrtcProbe.label
          ? [webrtcProbe.label, 'warning']
          : rtc.kind === 'match'
            ? [text('与出口地址一致', 'Matches exit address'), 'success']
            : [text('无法比对地址', 'Cannot compare addresses'), 'idle']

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
    <div className="guard-rows">
      {rows.map((row) => (
        <button
          key={row.key}
          type="button"
          className="board-row"
          title={row.key === 'dns' ? dnsDetail : undefined}
          onClick={row.onClick}
        >
          <span>{row.title}</span>
          <span data-tone={row.tone}>{row.value}</span>
        </button>
      ))}
    </div>
  )
}
