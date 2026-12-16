import { styled } from '@mui/material'
import { memo, type ReactNode } from 'react'

// One aligned line per entry: time, level, message. Long messages wrap inside
// their own column so the first two stay scannable.
const Item = styled('div')(({ theme: { palette } }) => ({
  display: 'grid',
  gridTemplateColumns: '104px 60px minmax(0, 1fr)',
  columnGap: 8,
  padding: '5px 8px',
  fontFamily:
    'ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, monospace',
  fontSize: 12,
  lineHeight: 1.55,
  borderBottom: '1px solid var(--md-outline-soft)',
  userSelect: 'text',
  '&:hover': { backgroundColor: 'var(--md-hover)' },
  '& .time, & .type': { color: 'var(--md-text-muted)', whiteSpace: 'nowrap' },
  '& .type[data-type="error"], & .type[data-type="err"]': {
    color: palette.error.main,
  },
  '& .type[data-type="warning"], & .type[data-type="warn"]': {
    color: palette.warning.main,
  },
  '& .data': { color: palette.text.primary, overflowWrap: 'anywhere' },
  '& .highlight': {
    backgroundColor:
      'color-mix(in srgb, var(--latency-medium) 38%, transparent)',
    borderRadius: 2,
  },
}))

interface Props {
  value: ILogItem
  /** Compiled once by the page; global flag required. */
  highlight?: RegExp | null
}

const renderHighlight = (text: string, regex?: RegExp | null): ReactNode => {
  if (!regex || !text) return text

  const elements: ReactNode[] = []
  let lastIndex = 0
  for (const match of text.matchAll(regex)) {
    if (match[0] === '') continue
    if (match.index > lastIndex) {
      elements.push(text.slice(lastIndex, match.index))
    }
    elements.push(
      <span key={`highlight-${match.index}`} className="highlight">
        {match[0]}
      </span>,
    )
    lastIndex = match.index + match[0].length
  }
  if (elements.length === 0) return text
  if (lastIndex < text.length) elements.push(text.slice(lastIndex))
  return elements
}

const LogItem = memo(function LogItem({ value, highlight }: Props) {
  return (
    <Item>
      <span className="time">
        {renderHighlight(value.time || '', highlight)}
      </span>
      <span className="type" data-type={value.type.toLowerCase()}>
        {renderHighlight(value.type, highlight)}
      </span>
      <span className="data">{renderHighlight(value.payload, highlight)}</span>
    </Item>
  )
})

export default LogItem
