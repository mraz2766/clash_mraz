import { Button, Popover, Stack, Typography } from '@mui/material'
import { ChevronRight, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { useToggleTun } from '@/hooks/use-toggle-tun'
import { showNotice } from '@/services/notice-service'
import {
  compareWebRtc,
  runPrivacyProbes,
  usePrivacyProbeStore,
} from '@/services/privacy-probe-store'

import { useExit } from './exit-context'

export const PrivacyWarning = () => {
  const text = useDesktopText()
  const { tunOn } = useExit()
  const { status, dnsProbe, webrtcProbe } = usePrivacyProbeStore()
  const toggleTun = useToggleTun()
  const navigate = useNavigate()
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const close = () => setAnchor(null)
  const dns = tunOn && status?.tunActive && !status.strictTunDns
  const rtc = compareWebRtc(webrtcProbe.addresses, dnsProbe.result?.ip)
  if (
    dnsProbe.pending ||
    webrtcProbe.pending ||
    (!dns && rtc.kind !== 'different')
  ) {
    if (anchor) close()
    return null
  }
  const title = dns
    ? rtc.kind === 'different'
      ? text('DNS 和 WebRTC 需检查', 'Check DNS and WebRTC')
      : text('DNS 配置需检查', 'Check DNS settings')
    : text('WebRTC 地址与出口不同', 'WebRTC address differs from exit')
  return (
    <>
      <button
        type="button"
        className="stage-warning"
        aria-expanded={Boolean(anchor)}
        aria-haspopup="dialog"
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <TriangleAlert size={15} aria-hidden />
        <span>{title}</span>
        <ChevronRight size={14} aria-hidden />
      </button>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <Stack
          role="dialog"
          aria-label={title}
          spacing={1.25}
          sx={{ p: 2, width: 320, maxWidth: '80vw', overflowWrap: 'anywhere' }}
        >
          <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
          {dns && (
            <Typography variant="body2">
              {text(
                '虚拟网卡未同时启用严格路由和 DNS 劫持。部分解析可能绕过代理，请检查这两项设置。',
                'Check strict routing and DNS hijacking in TUN settings. Some queries may bypass the proxy.',
              )}
            </Typography>
          )}
          {rtc.kind === 'different' && (
            <Typography variant="body2">
              {text('代理出口', 'Proxy exit')} · {dnsProbe.result?.ip}
              <br />
              {text('应用内 WebRTC', 'In-app WebRTC')} · {rtc.ip}
              <br />
              {text(
                '地址不同可能与分流有关，不能据此确认真实 IP 泄露。',
                'Different routes can produce different addresses. This alone does not confirm a leak.',
              )}
            </Typography>
          )}
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              onClick={() => {
                close()
                runPrivacyProbes()
              }}
            >
              {text('重新检测', 'Check again')}
            </Button>
            {tunOn ? (
              <Button
                size="small"
                onClick={() => {
                  close()
                  navigate('/settings')
                }}
              >
                {text('检查设置', 'Settings')}
              </Button>
            ) : (
              <Button
                size="small"
                onClick={() => {
                  close()
                  void toggleTun(true).catch((error) => showNotice.error(error))
                }}
              >
                {text('开启虚拟网卡', 'Turn on TUN')}
              </Button>
            )}
          </Stack>
        </Stack>
      </Popover>
    </>
  )
}
