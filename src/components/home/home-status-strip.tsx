import { Box, ButtonBase, Typography } from '@mui/material'
import { Gauge, Layers, ShieldCheck, Video } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { useVerge } from '@/hooks/use-verge'
import { useClashConfigData } from '@/providers/app-data-context'
import {
  getPrivacyGuardStatus,
  probeDnsLeak,
  type PrivacyGuardStatus,
} from '@/services/cmds'

interface ProbeState {
  pending: boolean
  label: string | null
  tone: 'success' | 'warning' | 'error' | null
}

const isPrivateIpv4 = (ip: string) =>
  /^10\./.test(ip) ||
  /^192\.168\./.test(ip) ||
  /^169\.254\./.test(ip) ||
  /^172\.(1[6-9]|2\d|3[01])\./.test(ip)

const runWebRtcIceProbe = (timeoutMs = 3000): Promise<ProbeState> =>
  new Promise((resolve) => {
    if (typeof RTCPeerConnection === 'undefined') {
      resolve({
        pending: false,
        label: 'WebRTC 不可用',
        tone: 'warning',
      })
      return
    }

    let settled = false
    const hosts = new Set<string>()
    const srflx = new Set<string>()
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    })

    const finish = () => {
      if (settled) return
      settled = true
      try {
        pc.close()
      } catch {}

      const leakedLocal = [...hosts].filter((ip) => isPrivateIpv4(ip))
      if (leakedLocal.length > 0) {
        resolve({
          pending: false,
          label: `发现内网候选 ${leakedLocal[0]}`,
          tone: 'warning',
        })
        return
      }
      if (srflx.size > 0) {
        resolve({
          pending: false,
          label: `实测无内网泄露 · ${[...srflx][0]}`,
          tone: 'success',
        })
        return
      }
      resolve({
        pending: false,
        label: 'UDP 已阻断 · 无泄露',
        tone: 'success',
      })
    }

    const timer = window.setTimeout(finish, timeoutMs)
    pc.onicecandidate = (event) => {
      if (!event.candidate) {
        window.clearTimeout(timer)
        finish()
        return
      }
      const line = event.candidate.candidate || ''
      const match =
        /candidate:\S+\s+\d+\s+\S+\s+\d+\s+([^\s]+)\s+\d+\s+typ\s+(host|srflx|relay)/i.exec(
          line,
        )
      if (match) {
        const addr = match[1]
        const typ = match[2].toLowerCase()
        if (typ === 'host' && /^\d+\.\d+\.\d+\.\d+$/.test(addr)) {
          hosts.add(addr)
        } else if (typ === 'srflx') {
          srflx.add(addr)
        }
      }
    }

    try {
      pc.createDataChannel('probe')
      void pc
        .createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .catch(() => {
          window.clearTimeout(timer)
          finish()
        })
    } catch {
      window.clearTimeout(timer)
      finish()
    }
  })

const toneColors = (
  tone: 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'muted',
) => {
  switch (tone) {
    case 'blue':
      return { bg: 'var(--accent-blue-soft)', fg: 'var(--accent-blue)' }
    case 'green':
      return { bg: 'var(--accent-green-soft)', fg: 'var(--accent-green)' }
    case 'amber':
      return { bg: 'var(--accent-amber-soft)', fg: 'var(--accent-amber)' }
    case 'red':
      return { bg: 'var(--accent-red-soft)', fg: 'var(--accent-red)' }
    case 'violet':
      return { bg: 'var(--accent-violet-soft)', fg: 'var(--accent-violet)' }
    default:
      return { bg: 'var(--md-surface-subtle)', fg: 'var(--md-text-muted)' }
  }
}

export const HomeStatusStrip = () => {
  const text = useDesktopText()
  const navigate = useNavigate()
  const { verge } = useVerge()
  const { clashConfig } = useClashConfigData()
  const mountedRef = useRef(true)

  const [status, setStatus] = useState<PrivacyGuardStatus | null>(null)
  const [dnsProbe, setDnsProbe] = useState<ProbeState>({
    pending: false,
    label: null,
    tone: null,
  })
  const [webrtcProbe, setWebrtcProbe] = useState<ProbeState>({
    pending: false,
    label: null,
    tone: null,
  })

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const tunFlag = verge?.enable_tun_mode
  const sysproxyFlag = verge?.enable_system_proxy
  const dnsFlag = verge?.enable_dns_settings
  const mode = clashConfig?.mode?.toLowerCase() || 'rule'

  useEffect(() => {
    let active = true
    getPrivacyGuardStatus()
      .then((res) => {
        if (!active || !mountedRef.current) return
        setStatus(res)
        setDnsProbe({ pending: false, label: null, tone: null })
        setWebrtcProbe({ pending: false, label: null, tone: null })
      })
      .catch((error) => {
        console.warn(
          '[HomeStatusStrip] failed to inspect privacy status:',
          error,
        )
      })
    return () => {
      active = false
    }
  }, [tunFlag, sysproxyFlag, dnsFlag, mode])

  const handleProbeDns = useCallback(async () => {
    if (dnsProbe.pending) return
    setDnsProbe({
      pending: true,
      label: text('正在探测…', 'Probing…'),
      tone: null,
    })
    try {
      const res = await probeDnsLeak()
      if (!mountedRef.current) return
      setDnsProbe({
        pending: false,
        label: res.detail,
        tone: !res.ok || res.isMainlandCn ? 'error' : 'success',
      })
    } catch {
      if (!mountedRef.current) return
      setDnsProbe({
        pending: false,
        label: text('探测超时', 'Probe timed out'),
        tone: 'warning',
      })
    }
  }, [dnsProbe.pending, text])

  const handleProbeWebRtc = useCallback(async () => {
    if (webrtcProbe.pending) return
    setWebrtcProbe({
      pending: true,
      label: text('正在探测…', 'Probing…'),
      tone: null,
    })
    const res = await runWebRtcIceProbe()
    if (!mountedRef.current) return
    setWebrtcProbe(res)
  }, [text, webrtcProbe.pending])

  const dnsReady =
    Boolean(status?.tunActive) &&
    Boolean(status?.fakeIpEnabled) &&
    Boolean(status?.proxyNameserversOnly) &&
    Boolean(status?.strictTunDns)

  const dnsToneKey =
    dnsProbe.tone === 'success'
      ? 'green'
      : dnsProbe.tone === 'error'
        ? 'red'
        : dnsProbe.tone === 'warning'
          ? 'amber'
          : dnsReady
            ? 'blue'
            : 'amber'
  const dnsSub =
    dnsProbe.label ??
    (status == null
      ? text('读取配置中…', 'Checking…')
      : dnsReady
        ? text('配置就绪 · 点此实测', 'Ready · Click to probe')
        : !status.tunActive
          ? text('非 TUN 存在风险', 'Non-TUN risk')
          : text('需检查 DNS 配置', 'Check DNS config'))

  const rtcToneKey =
    webrtcProbe.tone === 'success'
      ? 'green'
      : webrtcProbe.tone === 'warning'
        ? 'amber'
        : status?.webrtcPolicyAligned
          ? 'violet'
          : 'amber'
  const rtcSub =
    webrtcProbe.label ??
    (status == null
      ? text('读取策略中…', 'Checking…')
      : status.webrtcPolicyAligned
        ? text('策略已同步 · 点此实测', 'Policy synced · Click to probe')
        : status.webrtcGuardEnabled
          ? text('浏览器策略未对齐', 'Browser policy drift')
          : text('WebRTC 保护未启用', 'Guard disabled'))

  const directEnabled = Boolean(status?.directDohEnabled) && mode !== 'global'
  const cnToneKey =
    mode === 'global' ? 'muted' : directEnabled ? 'green' : 'amber'
  const cnSub =
    mode === 'global'
      ? text('全局模式已跳过', 'Skipped in global')
      : directEnabled
        ? text('直连 DoH 已启用', 'Direct DoH active')
        : text('未配置直连 DoH', 'No direct DoH')

  const modeName =
    mode === 'global'
      ? text('全局代理', 'Global')
      : mode === 'direct'
        ? text('全部直连', 'Direct')
        : text('规则分流', 'Rule')
  const ruleText = status?.ruleCount
    ? `${modeName} · ${status.ruleCount}${text(' 条', ' rules')}`
    : modeName

  const cards = [
    {
      key: 'dns',
      title: text('DNS 防泄露', 'DNS Guard'),
      subtitle: dnsSub,
      icon: ShieldCheck,
      tone: toneColors(dnsToneKey),
      subColor:
        dnsProbe.tone === 'success'
          ? 'var(--accent-green)'
          : dnsProbe.tone === 'error'
            ? 'var(--accent-red)'
            : 'var(--md-text-muted)',
      onClick: () => void handleProbeDns(),
    },
    {
      key: 'webrtc',
      title: text('WebRTC 防泄露', 'WebRTC Guard'),
      subtitle: rtcSub,
      icon: Video,
      tone: toneColors(rtcToneKey),
      subColor:
        webrtcProbe.tone === 'success'
          ? 'var(--accent-green)'
          : 'var(--md-text-muted)',
      onClick: () => void handleProbeWebRtc(),
    },
    {
      key: 'direct',
      title: text('国内直连加速', 'Direct CN DNS'),
      subtitle: cnSub,
      icon: Gauge,
      tone: toneColors(cnToneKey),
      subColor: 'var(--md-text-muted)',
      onClick: () => navigate('/rules'),
    },
    {
      key: 'rules',
      title: text('分流引擎', 'Routing Engine'),
      subtitle: ruleText,
      icon: Layers,
      tone: toneColors('amber'),
      subColor: 'var(--md-text-muted)',
      onClick: () => navigate('/rules'),
    },
  ]

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0, 1fr))',
          sm: 'repeat(4, minmax(0, 1fr))',
        },
        gap: 1.25,
      }}
    >
      {cards.map((card) => {
        const IconComp = card.icon
        return (
          <ButtonBase
            key={card.key}
            onClick={card.onClick}
            className="surface-card"
            sx={{
              px: 1.5,
              py: 1.25,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-start',
              gap: 1.25,
              textAlign: 'left',
              transition: 'background-color var(--md-motion-fast)',
              '&:hover': { bgcolor: 'var(--md-hover)' },
            }}
          >
            <Box
              sx={{
                width: 28,
                height: 28,
                borderRadius: '999px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                bgcolor: card.tone.bg,
                color: card.tone.fg,
              }}
            >
              <IconComp size={15} strokeWidth={1.85} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                noWrap
                sx={{
                  fontSize: 12,
                  fontWeight: 600,
                  lineHeight: 1.3,
                  color: 'text.primary',
                }}
              >
                {card.title}
              </Typography>
              <Typography
                noWrap
                sx={{
                  fontSize: 11,
                  lineHeight: 1.35,
                  color: card.subColor,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {card.subtitle}
              </Typography>
            </Box>
          </ButtonBase>
        )
      })}
    </Box>
  )
}
