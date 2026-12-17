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
  addresses: string[]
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
  webrtcProbe: { pending: false, addresses: [], label: null, tone: null },
}

const listeners = new Set<() => void>()
const emit = () => {
  for (const listener of listeners) listener()
}

let statusInFlight: Promise<PrivacyGuardStatus | null> | null = null
let dnsInFlight: Promise<DnsProbeResult | null> | null = null
let webrtcInFlight: Promise<WebRtcProbeState> | null = null

let generation = 0
let startupSpeedTestRan = false
let lastExitKey: string | null = null

const isPrivateIpv4 = (ip: string) =>
  /^127\./.test(ip) ||
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip) ||
  /^10\./.test(ip) ||
  /^192\.168\./.test(ip) ||
  /^169\.254\./.test(ip) ||
  /^172\.(1[6-9]|2\d|3[01])\./.test(ip)

const isIpv6 = (ip: string) => ip.includes(':')

const canonical = (ip: string) => {
  if (!isIpv6(ip)) return ip
  try {
    return new URL(`http://[${ip}]`).hostname
  } catch {
    return null
  }
}

export const compareWebRtc = (addresses: string[], exit?: string | null) => {
  if (!exit || !canonical(exit) || !addresses.length)
    return { kind: 'unknown' } as const
  let unknown = false
  for (const ip of addresses) {
    if (isIpv6(ip) !== isIpv6(exit) || !canonical(ip)) unknown = true
    else if (canonical(ip) !== canonical(exit))
      return { kind: 'different', ip } as const
  }
  return unknown ? ({ kind: 'unknown' } as const) : ({ kind: 'match' } as const)
}

const executeWebRtcIceProbe = (
  timeoutMs = 3000,
): Promise<Omit<WebRtcProbeState, 'pending'>> =>
  new Promise((resolve) => {
    if (typeof RTCPeerConnection === 'undefined') {
      resolve({ addresses: [], label: 'WebRTC 不可用', tone: 'warning' })
      return
    }

    let settled = false
    let pc: RTCPeerConnection | null = null
    try {
      pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      })
    } catch {
      resolve({ addresses: [], label: '未获取到公网地址', tone: 'warning' })
      return
    }

    const hosts = new Set<string>()
    const publicAddresses = new Set<string>()

    const finish = (complete = false) => {
      if (settled) return
      settled = true
      try {
        pc?.close()
      } catch {}

      const addresses = [...publicAddresses]
      const leakedLocal = [...hosts].filter((ip) => isPrivateIpv4(ip))
      if (leakedLocal.length > 0) {
        resolve({
          addresses,
          label: `发现内网候选 ${leakedLocal[0]}`,
          tone: 'warning',
        })
        return
      }
      if (addresses.length) {
        resolve({
          addresses,
          label: complete ? null : '探测未完成',
          tone: complete ? null : 'warning',
        })
        return
      }
      resolve({ addresses: [], label: '未获取到公网地址', tone: 'warning' })
    }

    const timer = window.setTimeout(() => finish(), timeoutMs)
    pc.onicecandidate = (event) => {
      if (!event.candidate) {
        window.clearTimeout(timer)
        finish(true)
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
        if (isPrivateIpv4(addr)) {
          hosts.add(addr)
        } else if (
          typ !== 'relay' &&
          (/^\d+\.\d+\.\d+\.\d+$/.test(addr) || /^[23][\da-f]{3}:/i.test(addr))
        ) {
          publicAddresses.add(addr)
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
  const id = generation
  statusInFlight = getPrivacyGuardStatus()
    .then((status) => {
      if (generation !== id) return null
      snapshot = { ...snapshot, status }
      emit()
      return status
    })
    .catch((error) => {
      console.warn('[PrivacyProbe] failed to read guard status:', error)
      return snapshot.status
    })
    .finally(() => {
      if (generation !== id) return
      statusInFlight = null
    })
  return statusInFlight
}

export const runDnsAndExitIpProbe = async () => {
  if (dnsInFlight) return dnsInFlight
  const id = generation
  snapshot = {
    ...snapshot,
    dnsProbe: {
      pending: true,
      result: null,
      error: null,
    },
  }
  emit()

  dnsInFlight = probeDnsLeak()
    .then((result) => {
      if (generation !== id) return null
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
      if (generation !== id) return null
      snapshot = {
        ...snapshot,
        dnsProbe: {
          pending: false,
          result: null,
          error: '探测超时',
        },
      }
      emit()
      return null
    })
    .finally(() => {
      if (generation !== id) return
      dnsInFlight = null
    })
  return dnsInFlight
}

const runWebRtcProbe = async () => {
  if (webrtcInFlight) return webrtcInFlight
  const id = generation
  snapshot = {
    ...snapshot,
    webrtcProbe: { ...snapshot.webrtcProbe, pending: true },
  }
  emit()

  webrtcInFlight = executeWebRtcIceProbe()
    .then((res) => {
      const next: WebRtcProbeState = { pending: false, ...res }
      if (generation !== id) return next
      snapshot = { ...snapshot, webrtcProbe: next }
      emit()
      return next
    })
    .catch(() => {
      const next: WebRtcProbeState = {
        pending: false,
        addresses: [],
        label: '探测失败',
        tone: 'warning',
      }
      if (generation !== id) return next
      snapshot = { ...snapshot, webrtcProbe: next }
      emit()
      return next
    })
    .finally(() => {
      if (generation !== id) return
      webrtcInFlight = null
    })
  return webrtcInFlight
}

export const runPrivacyProbes = () => {
  void refreshPrivacyStatus()
  void runDnsAndExitIpProbe()
  void runWebRtcProbe()
}

let timer: ReturnType<typeof setTimeout> | undefined
export const schedulePrivacyProbes = (key: string, force = false) => {
  if (!force && lastExitKey === key) return
  lastExitKey = key
  generation++
  clearTimeout(timer)
  statusInFlight = null
  dnsInFlight = null
  webrtcInFlight = null
  snapshot = {
    status: null,
    dnsProbe: { pending: Boolean(key), result: null, error: null },
    webrtcProbe: {
      pending: Boolean(key),
      addresses: [],
      label: null,
      tone: null,
    },
  }
  emit()
  if (key) timer = setTimeout(runPrivacyProbes, 450)
}

export const hasRunStartupSpeedTest = () => startupSpeedTestRan

export const markStartupSpeedTestDone = () => {
  startupSpeedTestRan = true
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const getSnapshot = () => snapshot

export const usePrivacyProbeStore = () => ({
  ...useSyncExternalStore(subscribe, getSnapshot, getSnapshot),
  refreshPrivacyStatus,
  runDnsAndExitIpProbe,
  runWebRtcProbe,
})
