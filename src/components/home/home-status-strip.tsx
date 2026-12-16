import { Box, ButtonBase, Typography } from '@mui/material'
import { Gauge, Layers, ShieldCheck, Video } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { useVerge } from '@/hooks/use-verge'
import { useClashConfigData } from '@/providers/app-data-context'
import { usePrivacyProbeStore } from '@/services/privacy-probe-store'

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

  const dnsToneState = dnsProbe.pending
    ? null
    : dnsProbe.result
      ? !dnsProbe.result.ok || dnsProbe.result.isMainlandCn
        ? 'error'
        : 'success'
      : dnsProbe.error
        ? 'warning'
        : null

  const dnsToneKey =
    dnsToneState === 'success'
      ? 'green'
      : dnsToneState === 'error'
        ? 'red'
        : dnsToneState === 'warning'
          ? 'amber'
          : dnsReady
            ? 'blue'
            : 'amber'
  const dnsSub = dnsProbe.pending
    ? text('正在探测…', 'Probing…')
    : (dnsProbe.result?.detail ??
      dnsProbe.error ??
      (status == null
        ? text('读取配置中…', 'Checking…')
        : dnsReady
          ? text('配置就绪 · 点此实测', 'Ready · Click to probe')
          : !status.tunActive
            ? text('非 TUN 存在风险', 'Non-TUN risk')
            : text('需检查 DNS 配置', 'Check DNS config')))

  const rtcToneKey =
    webrtcProbe.tone === 'success'
      ? 'green'
      : webrtcProbe.tone === 'warning'
        ? 'amber'
        : status?.webrtcPolicyAligned
          ? 'violet'
          : 'amber'
  const rtcSub = webrtcProbe.pending
    ? text('正在探测…', 'Probing…')
    : (webrtcProbe.label ??
      (status == null
        ? text('读取策略中…', 'Checking…')
        : status.webrtcPolicyAligned
          ? text('策略已同步 · 点此实测', 'Policy synced · Click to probe')
          : status.webrtcGuardEnabled
            ? text('浏览器策略未对齐', 'Browser policy drift')
            : text('WebRTC 保护未启用', 'Guard disabled')))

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
        dnsToneState === 'success'
          ? 'var(--accent-green)'
          : dnsToneState === 'error'
            ? 'var(--accent-red)'
            : 'var(--md-text-muted)',
      onClick: () => void runDnsAndExitIpProbe(),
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
      onClick: () => void runWebRtcProbe(),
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
      tone: toneColors(
        status == null ? 'muted' : mode === 'rule' ? 'green' : 'amber',
      ),
      subColor: 'var(--md-text-muted)',
      onClick: () => navigate('/rules'),
    },
  ]

  return (
    <Box
      className="home-status"
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0, 1fr))',
          sm: 'repeat(4, minmax(0, 1fr))',
        },
        '& > * + *': {
          borderLeft: { xs: 0, sm: '1px solid var(--md-outline-soft)' },
        },
      }}
    >
      {cards.map((card) => {
        const IconComp = card.icon
        return (
          <ButtonBase
            key={card.key}
            onClick={card.onClick}
            sx={{
              px: 1.75,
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
                position: 'relative',
                width: 16,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                color: 'var(--md-text-muted)',
                '&::after': {
                  content: '""',
                  position: 'absolute',
                  right: -3,
                  bottom: -2,
                  width: 6,
                  height: 6,
                  borderRadius: '999px',
                  bgcolor: card.tone.fg,
                  boxShadow: '0 0 0 2px var(--md-surface)',
                },
              }}
            >
              <IconComp size={15} strokeWidth={1.85} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                noWrap
                sx={{
                  fontSize: 12,
                  fontWeight: 500,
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
