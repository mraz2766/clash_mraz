import { delayProxyByName } from 'tauri-plugin-mihomo-api'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('tauri-plugin-mihomo-api', () => ({
  delayProxyByName: vi.fn(async () => ({ delay: 120 })),
  healthcheckNodeInProvider: vi.fn(async () => ({ delay: 120 })),
}))

import type { InteractableProxyMember } from '@/types/proxy-view'

import delayManager, { GROUP_KEY_SEPARATOR } from './delay'

const node = (name: string, type = 'Tuic'): InteractableProxyMember => ({
  kind: 'node',
  ref: { kind: 'node', name, recordId: `r:${name}` },
  node: {
    recordId: `r:${name}`,
    name,
    type,
    alive: true,
    udp: true,
    xudp: false,
    tfo: false,
    mptcp: false,
    smux: false,
    history: [],
    source: { kind: 'core', proxyName: name },
  },
})

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

let settles = 0
let unsubscribe: () => void

beforeEach(() => {
  settles = 0
  unsubscribe = delayManager.addGroupListener('g', () => {
    settles += 1
  })
})

/** Delay per node name, the same on every attempt. */
const answerWith = (delays: Record<string, number>) =>
  vi
    .mocked(delayProxyByName)
    .mockImplementation(async (name) => ({ delay: delays[name] ?? 120 }))

afterEach(() => {
  unsubscribe()
  answerWith({})
  vi.useRealTimers()
})

describe('latency probes', () => {
  test('shares identical probes and releases the deadline when they finish', async () => {
    vi.useFakeTimers()
    const probe = vi.mocked(delayProxyByName).mockClear()
    const check = (group: string) =>
      delayManager.checkDelay(node('shared'), group, 5000)
    delayManager.setUrl('custom', 'https://example.com/check')
    const results = Promise.all([check('one'), check('two'), check('custom')])
    await vi.advanceTimersByTimeAsync(500)
    expect((await results).map((r) => r.delay)).toEqual([120, 120, 120])
    expect(probe).toHaveBeenCalledTimes(2)
    expect(probe).toHaveBeenCalledWith(
      'shared',
      'https://www.gstatic.com/generate_204',
      5000,
    )
    expect(probe).toHaveBeenCalledWith(
      'shared',
      'https://example.com/check',
      5000,
    )
    expect(vi.getTimerCount()).toBe(0)
  })

  test('retries a stalled probe once before reporting it', async () => {
    vi.useFakeTimers()
    const probe = vi
      .mocked(delayProxyByName)
      .mockClear()
      .mockImplementationOnce(() => new Promise(() => {}))
    const result = delayManager.checkDelay(node('slow'), 'g', 1000)
    await vi.advanceTimersByTimeAsync(1500)
    expect((await result).delay).toBe(120)
    expect(probe).toHaveBeenCalledTimes(2)
  })

  test('reports a timeout when the retry stalls too', async () => {
    vi.useFakeTimers()
    const probe = vi
      .mocked(delayProxyByName)
      .mockClear()
      .mockImplementation(() => new Promise(() => {}))
    const result = delayManager.checkDelay(node('dead'), 'g', 1000)
    await vi.advanceTimersByTimeAsync(2000)
    expect((await result).delay).toBe(0)
    expect(probe).toHaveBeenCalledTimes(2)
  })

  test('a retrying node hands its batch slot to the next one', async () => {
    vi.useFakeTimers()
    const order: string[] = []
    vi.mocked(delayProxyByName).mockImplementation(async (name) => {
      order.push(name)
      return name === 'dead' ? new Promise(() => {}) : { delay: 80 }
    })
    const batch = delayManager.checkListDelay(
      [node('dead'), node('next')],
      'g',
      1000,
      1,
    )
    // The first attempt ends at 1000ms; the retry would hold the slot to 2000ms.
    await vi.advanceTimersByTimeAsync(1250)
    expect(order).toContain('next')
    await vi.runAllTimersAsync()
    await batch
    expect(order.filter((name) => name === 'dead')).toHaveLength(2)
    expect(order.filter((name) => name === 'next')).toHaveLength(1)
  })
})

describe('group delay completion', () => {
  test.each([
    ['all UDP time out', [node('a'), node('b', 'TUIC')], [0, 5000], 2, true],
    [
      'TCP succeeds',
      [node('a', 'WireGuard'), node('b', 'Hysteria2'), node('c', 'Http')],
      [0, 5001, 75],
      2,
      true,
    ],
    ['one UDP succeeds', [node('a'), node('b', 'Hysteria')], [0, 75], 2, false],
    ['one error', [node('a'), node('b')], [0, 1e6], 2, false],
    [
      'only TCP with UDP relay',
      [node('a', 'Trojan'), node('b', 'Vless')],
      [0, 0],
      0,
      false,
    ],
    ['one UDP node', [node('a')], [0], 1, false],
    ['repeated node', [node('a'), node('a')], [0, 0], 1, false],
    ['empty group', [], [], 0, false],
  ] as const)(
    'checks only distinct UDP transports for the modem hint: %s',
    async (_, members, delays, udpCount, allUdpTimedOut) => {
      vi.useFakeTimers()
      answerWith(
        Object.fromEntries(
          members.map(({ ref }, index) => [ref.name, delays[index]]),
        ),
      )
      const result = delayManager.checkListDelay([...members], 'g', 5000, 1)
      await vi.runAllTimersAsync()
      expect(await result).toMatchObject({ udpCount, allUdpTimedOut })
    },
  )

  test('only flags a TUIC batch when every connection fails', async () => {
    vi.useFakeTimers()
    const batch = async (type: string, delay: number) => {
      answerWith({ a: 0, b: delay })
      const result = delayManager.checkListDelay(
        [node('a'), node('b', type)],
        'g',
        5000,
      )
      await vi.runAllTimersAsync()
      return (await result).allTuicFailed
    }
    expect(await batch('TUIC', 5000)).toBe(true)
    expect(await batch('Tuic', 150)).toBe(false)
    expect(await batch('Http', 0)).toBe(false)
  })

  test('notifies once after a batch settles', async () => {
    const proxies = Array.from({ length: 6 }, (_, index) => node(`n${index}`))

    await delayManager.checkListDelay(proxies, 'g', 5000, 2)
    await flush()

    expect(settles).toBe(1)
  })

  test('notifies only listeners for the completed group', async () => {
    let other = 0
    const stop = delayManager.addGroupListener('other', () => {
      other += 1
    })

    await delayManager.checkDelay(node('a'), 'g', 5000)
    await flush()

    expect(settles).toBe(1)
    expect(other).toBe(0)
    stop()
  })

  test('settles in a set that includes group names with spaces', async () => {
    const key = ['AI 服务', 'g'].join(GROUP_KEY_SEPARATOR)
    const before = delayManager.groupsDelays(key)
    expect([...before.keys()]).toEqual(['AI 服务', 'g'])

    await delayManager.checkDelay(node('a'), 'AI 服务', 5000)

    const after = delayManager.groupsDelays(key)
    expect(after.get('AI 服务')).not.toBe(before.get('AI 服务'))
    expect(after.get('g')).toBe(before.get('g'))
  })
})
