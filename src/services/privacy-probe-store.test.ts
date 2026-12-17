import { afterEach, expect, it, vi } from 'vitest'

import { probeDnsLeak, type DnsProbeResult } from '@/services/cmds'

import {
  compareWebRtc,
  schedulePrivacyProbes,
  getSnapshot,
  runDnsAndExitIpProbe,
} from './privacy-probe-store'

vi.mock('@/services/cmds', () => ({
  probeDnsLeak: vi.fn(),
  getPrivacyGuardStatus: vi.fn(async () => null),
}))
afterEach(() => {
  schedulePrivacyProbes('')
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

it('checks every candidate and normalizes IPv6', () => {
  expect(compareWebRtc(['192.0.2.1', '192.0.2.2'], '192.0.2.1')).toEqual({
    kind: 'different',
    ip: '192.0.2.2',
  })
  expect(compareWebRtc(['2001:db8:0::1'], '2001:db8::1').kind).toBe('match')
})
it('does not treat missing or incomparable evidence as a match', () => {
  expect(compareWebRtc([], '192.0.2.1').kind).toBe('unknown')
  expect(compareWebRtc(['192.0.2.1'], null).kind).toBe('unknown')
  expect(compareWebRtc(['2001:db8::1'], '192.0.2.1').kind).toBe('unknown')
})
const result = (ip: string): DnsProbeResult => ({
  ip,
  ok: true,
  country: null,
  countryCode: null,
  isp: null,
  isMainlandCn: false,
  detail: '',
  resolvers: [],
})
it('debounces changes and discards delayed responses from a previous route', async () => {
  vi.useFakeTimers()
  const old = new Promise<DnsProbeResult>((resolve) => {
    setTimeout(() => resolve(result('192.0.2.1')), 500)
  })
  vi.mocked(probeDnsLeak)
    .mockReturnValueOnce(old)
    .mockResolvedValueOnce(result('192.0.2.2'))
  const stale = runDnsAndExitIpProbe()
  schedulePrivacyProbes('a')
  schedulePrivacyProbes('b')
  await vi.advanceTimersByTimeAsync(450)
  await vi.advanceTimersByTimeAsync(50)
  await stale
  expect(probeDnsLeak).toHaveBeenCalledTimes(2)
  expect(getSnapshot().dnsProbe.result?.ip).toBe('192.0.2.2')
  vi.mocked(probeDnsLeak).mockRejectedValueOnce(new Error())
  await runDnsAndExitIpProbe()
  expect(getSnapshot().dnsProbe.result).toBeNull()
})
it('does not report a timed out ICE probe as safe', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal(
    'RTCPeerConnection',
    class {
      createDataChannel() {}
      createOffer() {
        return new Promise(() => {})
      }
      close() {}
    },
  )
  vi.mocked(probeDnsLeak).mockResolvedValueOnce(result('192.0.2.2'))
  schedulePrivacyProbes('timeout')
  await vi.advanceTimersByTimeAsync(3450)
  expect(getSnapshot().webrtcProbe).toMatchObject({
    pending: false,
    tone: 'warning',
  })
})
