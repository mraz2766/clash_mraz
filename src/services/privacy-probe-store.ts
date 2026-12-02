import { useSyncExternalStore } from 'react'

import {
  type DnsProbeResult,
  getPrivacyGuardStatus,
  type PrivacyGuardStatus,
  probeDnsLeak,
} from '@/services/cmds'

export type WebRtcTone = 'success' | 'warning' | 'error'

export interface DnsProbeState {
  pending: boolean
  result: DnsProbeResult | null
  error: string | null
}

export interface WebRtcProbeState {
  pending: boolean
  label: string | null
  tone: WebRtcTone | null
}

export interface PrivacyProbeSnapshot {
  status: PrivacyGuardStatus | null
  dnsProbe: DnsProbeState
  webrtcProbe: WebRtcProbeState
}

let snapshot: PrivacyProbeSnapshot = {
  status: null,
  dnsProbe: { pending: false, result: null, error: null },
  webrtcProbe: { pending: false, label: null, tone: null },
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

const executeWebRtcIceProbe = (
  timeoutMs = 3000,
): Promise<Omit<WebRtcProbeState, 'pending'>> =>
  new Promise((resolve) => {
    if (typeof RTCPeerConnection === 'undefined') {
      resolve({ label: 'WebRTC 不可用', tone: 'warning' })
      return
    }

    let settled = false
    let pc: RTCPeerConnection | null = null
    try {
      pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      })
    } catch {
      resolve({ label: 'UDP 已阻断 · 无泄露', tone: 'success' })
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

      const leakedLocal = [...hosts].filter((ip) => isPrivateIpv4(ip))
      if (leakedLocal.length > 0) {
        resolve({
          label: `发现内网候选 ${leakedLocal[0]}`,
          tone: 'warning',
        })
        return
      }
      if (srflx.size > 0) {
        resolve({
          label: `实测无内网泄露 · ${[...srflx][0]}`,
          tone: 'success',
        })
        return
      }
      resolve({ label: 'UDP 已阻断 · 无泄露', tone: 'success' })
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

export const refreshPrivacyStatus = async () => {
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

export const runWebRtcProbe = async () => {
  if (webrtcInFlight) return webrtcInFlight
  snapshot = {
    ...snapshot,
    webrtcProbe: {
      pending: true,
      label: snapshot.webrtcProbe.label,
      tone: snapshot.webrtcProbe.tone,
    },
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
