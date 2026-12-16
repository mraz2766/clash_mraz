interface SubscriptionSource {
  extra?: {
    upload?: number
    download?: number
    total?: number
    expire?: number
  } | null
}

const DAY_MS = 86_400_000

/** Usage and expiry of a subscription, with one level for how urgent it is. */
export const describeSubscription = (
  profile: SubscriptionSource | null | undefined,
  now = Date.now(),
) => {
  const extra = profile?.extra
  const total = extra?.total ?? 0
  const used = (extra?.upload ?? 0) + (extra?.download ?? 0)
  const ratio = total > 0 ? Math.min(1, used / total) : 0
  const daysLeft = extra?.expire
    ? Math.ceil((extra.expire * 1000 - now) / DAY_MS)
    : null
  const expired = daysLeft !== null && daysLeft <= 0
  const level: 'ok' | 'warning' | 'error' =
    expired || ratio >= 0.97
      ? 'error'
      : ratio >= 0.9 || (daysLeft !== null && daysLeft <= 7)
        ? 'warning'
        : 'ok'
  return { total, used, ratio, daysLeft, expired, level }
}
