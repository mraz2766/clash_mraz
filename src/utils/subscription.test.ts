import { describe, expect, it } from 'vitest'

import { describeSubscription } from './subscription'

const NOW = 1_800_000_000_000
const inDays = (days: number) => NOW / 1000 + days * 86_400

describe('describeSubscription', () => {
  it('treats missing limits as unlimited', () => {
    expect(describeSubscription({ extra: null }, NOW)).toMatchObject({
      total: 0,
      ratio: 0,
      daysLeft: null,
      level: 'ok',
    })
  })

  it('warns near the quota and near the end date', () => {
    const extra = { upload: 1, download: 90, total: 100, expire: inDays(60) }
    expect(describeSubscription({ extra }, NOW).level).toBe('warning')
    expect(
      describeSubscription({ extra: { expire: inDays(5) } }, NOW),
    ).toMatchObject({ daysLeft: 5, level: 'warning', expired: false })
  })

  it('reports an expired or used-up subscription as an error', () => {
    expect(
      describeSubscription({ extra: { expire: inDays(-1) } }, NOW),
    ).toMatchObject({ expired: true, level: 'error' })
    expect(
      describeSubscription({ extra: { download: 120, total: 100 } }, NOW),
    ).toMatchObject({ ratio: 1, level: 'error' })
  })
})
