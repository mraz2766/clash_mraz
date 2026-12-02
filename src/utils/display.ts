export type GroupIconKind = 'sliders' | 'refresh' | 'globe'

export type LatencyTier = 'fast' | 'good' | 'medium' | 'slow' | 'idle'

/** Strip leading decorative emojis/symbols from proxy group names for clean UI rendering. */
export const stripLeadingEmoji = (name: string): string => {
  const cleaned = name
    .replace(
      /^[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F\u200D\s]+/u,
      '',
    )
    .trim()
  return cleaned || name.trim()
}

export const getGroupIconKind = (
  name: string,
  type?: string,
): GroupIconKind => {
  if (type === 'URLTest' || /自动|auto|urltest/i.test(name)) {
    return 'refresh'
  }
  if (/媒体|media|global|国际|国外/i.test(name)) {
    return 'globe'
  }
  return 'sliders'
}

export const getLatencyTier = (delay: number): LatencyTier => {
  if (!Number.isFinite(delay) || delay <= 0 || delay >= 100000) {
    return 'idle'
  }
  if (delay <= 65) return 'fast'
  if (delay <= 105) return 'good'
  if (delay <= 150) return 'medium'
  return 'slow'
}
