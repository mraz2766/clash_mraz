import { styled } from '@mui/material'
import { memo } from 'react'
import type { Rule } from 'tauri-plugin-mihomo-api'

import { stripLeadingEmoji } from '@/utils/display'

import { ruleTypeName } from './rule-type'

// Header and rows share one grid so the columns line up.
const Row = styled('div')({
  display: 'grid',
  gridTemplateColumns: '48px minmax(0, 1fr) 132px 160px',
  columnGap: 16,
  alignItems: 'center',
  minHeight: 38,
  padding: '6px 12px 6px 0',
  boxSizing: 'border-box',
  fontSize: 13,
  lineHeight: 1.5,
  borderBottom: '1px solid var(--md-outline-soft)',
  '&.rule-row:hover': { backgroundColor: 'var(--md-hover)' },
  '&.rule-header': {
    flexShrink: 0,
    minHeight: 32,
    // The list below reserves the same 8px for its scrollbar.
    paddingRight: 20,
    fontSize: 12,
    color: 'var(--md-text-muted)',
    borderBottomColor: 'var(--md-outline)',
  },
  '& .rule-line': {
    textAlign: 'right',
    fontSize: 12,
    color: 'var(--md-text-muted)',
    fontVariantNumeric: 'tabular-nums',
  },
  '& .rule-payload': { userSelect: 'text', overflowWrap: 'anywhere' },
  '& .rule-type': { fontSize: 12, color: 'var(--md-text-muted)' },
  '& .rule-policy': { overflowWrap: 'anywhere' },
})

const policyColor = (policy: string) => {
  if (policy.startsWith('REJECT')) return 'var(--accent-red)'
  if (policy === 'DIRECT') return 'var(--md-text-muted)'
  return 'var(--md-text-primary)'
}

interface HeaderProps {
  labels: [line: string, match: string, type: string, policy: string]
}

export const RuleHeader = ({
  labels: [line, match, type, policy],
}: HeaderProps) => (
  <Row className="rule-header">
    <span className="rule-line">{line}</span>
    <span>{match}</span>
    <span>{type}</span>
    <span>{policy}</span>
  </Row>
)

interface Props {
  value: Rule & { lineNo: number }
}

const RuleItem = memo(function RuleItem({ value }: Props) {
  return (
    <Row className="rule-row">
      <span className="rule-line">{value.lineNo}</span>
      <span className="rule-payload" title={value.payload || undefined}>
        {value.payload || '—'}
      </span>
      <span className="rule-type">{ruleTypeName(value.type)}</span>
      <span className="rule-policy" style={{ color: policyColor(value.proxy) }}>
        {stripLeadingEmoji(value.proxy)}
      </span>
    </Row>
  )
})

export default RuleItem
