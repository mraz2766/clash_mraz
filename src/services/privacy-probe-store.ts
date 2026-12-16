import { useSyncExternalStore } from 'react'

import {
  type DnsProbeResult,
  getPrivacyGuardStatus,
  type PrivacyGuardStatus,
  probeDnsLeak,
} from '@/services/cmds'

type WebRtcTone = 'success' | 'warning' | 'error'

interface DnsProbeState {
  pending: boolean
  result: DnsProbeResult | null
  error: string | null
}

interface WebRtcProbeState {
  pending: boolean
  /** The address a STUN server saw, or null when UDP did not get out. */
  publicIp: string | null
  label: string | null
  tone: WebRtcTone | null
}

interface PrivacyProbeSnapshot {
  status: PrivacyGuardStatus | null
  dnsProbe: DnsProbeState
  webrtcProbe: WebRtcProbeState
}

let snapshot: PrivacyProbeSnapshot = {
  status: null,
  dnsProbe: { pending: false, result: null, error: null },
  webrtcProbe: { pending: false, publicIp: null, label: null, tone: null },
}

const listeners = new Set<() => void>()
const emit = () => {
  listeners.forEach((listener) => listener())
}

let statusInFlight: Promise<PrivacyGuardStatus | null> | null = null
let dnsInFlight: Promise<DnsProbeResult | null> | null = null
let webrtcInFlight: Promise<WebRtcProbeState> | null = null

let startupPrivacyProbed = false
let startupSpeedTestRan = false
let lastExitKey: string | null = null

const isPrivateIpv4 = (ip: string) =>
  /^10\./.test(ip) ||
  /^192\.168\./.test(ip) ||
  /^169\.254\./.test(ip) ||
  /^172\.(1[6-9]|2\d|3[01])\./.test(ip)

const isIpv6 = (ip: string) => ip.includes(':')

/**
 * Whether web calls reveal an address other than the exit. Addresses of
 * different families cannot be compared, so those stay unreported.
 */
export const webRtcExposes = (
  publicIp: string | null | undefined,
  exitIp: string | null | undefined,
) =>
  Boolean(
    publicIp &&
      exitIp &&
      isIpv6(publicIp) === isIpv6(exitIp) &&
      publicIp !== exitIp,
  )

const executeWebRtcIceProbe = (
  timeoutMs = 3000,
): Promise<Omit<WebRtcProbeState, 'pending'>> =>
  new Promise((resolve) => {
    if (typeof RTCPeerConnection === 'undefined') {
      resolve({ publicIp: null, label: 'WebRTC 不可用', tone: 'warning' })
      return
    }

    let settled = false
    let pc: RTCPeerConnection | null = null
    try {
      pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      })
    } catch {
      resolve({ publicIp: null, label: 'UDP 已阻断 · 无泄露', tone: 'success' })
      return
    }

    const hosts = new Set<string>()
    const srflx = new Set<string>()

    const finish = () => {
      if (settled) return
      settled = true
      try {
        pc?.close()
      } catch {}

      const publicIp = [...srflx][0] ?? null
      const leakedLocal = [...hosts].filter((ip) => isPrivateIpv4(ip))
      if (leakedLocal.length > 0) {
        resolve({
          publicIp,
          label: `发现内网候选 ${leakedLocal[0]}`,
          tone: 'warning',
        })
        return
      }
      if (publicIp) {
        resolve({
          publicIp,
          label: `实测无内网泄露 · ${publicIp}`,
          tone: 'success',
        })
        return
      }
      resolve({ publicIp: null, label: 'UDP 已阻断 · 无泄露', tone: 'success' })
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
        .then((offer) => pc?.setLocalDescription(offer))
        .catch(() => {
          window.clearTimeout(timer)
          finish()
        })
    } catch {
      window.clearTimeout(timer)
      finish()
    }
  })

const refreshPrivacyStatus = async () => {
  if (statusInFlight) return statusInFlight
  statusInFlight = getPrivacyGuardStatus()
    .then((status) => {
      snapshot = { ...snapshot, status }
      emit()
      return status
    })
    .catch((error) => {
      console.warn('[PrivacyProbe] failed to read guard status:', error)
      return snapshot.status
    })
    .finally(() => {
      statusInFlight = null
    })
  return statusInFlight
}

export const runDnsAndExitIpProbe = async () => {
  if (dnsInFlight) return dnsInFlight
  snapshot = {
    ...snapshot,
    dnsProbe: {
      pending: true,
      result: snapshot.dnsProbe.result,
      error: null,
    },
  }
  emit()

  dnsInFlight = probeDnsLeak()
    .then((result) => {
      snapshot = {
        ...snapshot,
        dnsProbe: {
          pending: false,
          result,
          error: result.ok ? null : result.detail,
        },
      }
      emit()
      return result
    })
    .catch(() => {
      snapshot = {
        ...snapshot,
        dnsProbe: {
          pending: false,
          result: snapshot.dnsProbe.result,
          error: '探测超时',
        },
      }
      emit()
      return null
    })
    .finally(() => {
      dnsInFlight = null
    })
  return dnsInFlight
}

const runWebRtcProbe = async () => {
  if (webrtcInFlight) return webrtcInFlight
  snapshot = {
    ...snapshot,
    webrtcProbe: { ...snapshot.webrtcProbe, pending: true },
  }
  emit()

  webrtcInFlight = executeWebRtcIceProbe()
    .then((res) => {
      const next: WebRtcProbeState = { pending: false, ...res }
      snapshot = { ...snapshot, webrtcProbe: next }
      emit()
      return next
    })
    .catch(() => {
      const next: WebRtcProbeState = {
        pending: false,
        publicIp: null,
        label: '探测失败',
        tone: 'warning',
      }
      snapshot = { ...snapshot, webrtcProbe: next }
      emit()
      return next
    })
    .finally(() => {
      webrtcInFlight = null
    })
  return webrtcInFlight
}

export const ensureStartupPrivacyProbes = () => {
  if (startupPrivacyProbed) return
  startupPrivacyProbed = true
  void refreshPrivacyStatus()
  void runDnsAndExitIpProbe()
  void runWebRtcProbe()
}

export const hasRunStartupSpeedTest = () => startupSpeedTestRan

export const markStartupSpeedTestDone = () => {
  startupSpeedTestRan = true
}

export const getLastExitKey = () => lastExitKey

export const setLastExitKey = (key: string) => {
  lastExitKey = key
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getSnapshot = () => snapshot

export const usePrivacyProbeStore = () => ({
  ...useSyncExternalStore(subscribe, getSnapshot, getSnapshot),
  refreshPrivacyStatus,
  runDnsAndExitIpProbe,
  runWebRtcProbe,
})
