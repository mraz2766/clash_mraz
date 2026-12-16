import { expect, it, vi } from 'vitest'

vi.mock('@/services/cmds', () => ({}))

const { webRtcExposes } = await import('./privacy-probe-store')

it('reports a public address that is not the exit', () => {
  expect(webRtcExposes('203.0.113.24', '198.51.100.24')).toBe(true)
  expect(webRtcExposes('198.51.100.24', '198.51.100.24')).toBe(false)
})

it('stays quiet when there is nothing to compare', () => {
  expect(webRtcExposes(null, '198.51.100.24')).toBe(false)
  expect(webRtcExposes('203.0.113.24', null)).toBe(false)
  expect(webRtcExposes('2001:db8::1', '198.51.100.24')).toBe(false)
})
