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

// Past this a node is simply slow; a longer track would flatten the useful range.
const LATENCY_TRACK_MAX = 300

/** Share of the latency track to fill, with a floor so fast nodes stay visible. */
export const latencyRatio = (delay: number): number =>
  Math.min(1, Math.max(0.06, delay / LATENCY_TRACK_MAX))
