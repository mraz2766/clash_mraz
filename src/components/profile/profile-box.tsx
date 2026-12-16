import { Box, styled } from '@mui/material'

export const ProfileBox = styled(Box)(({ 'aria-selected': selected }) => ({
  position: 'relative',
  display: 'block',
  cursor: 'pointer',
  textAlign: 'left',
  padding: '14px 18px',
  boxSizing: 'border-box',
  width: '100%',
  background: 'var(--surface-card-bg)',
  borderRadius: 'var(--radius-card)',
  color: 'var(--md-text-secondary)',
  boxShadow: selected
    ? 'var(--shadow-card), 0 0 0 1.5px var(--accent)'
    : 'var(--shadow-card), 0 0 0 1px var(--surface-card-border)',
  transition: 'box-shadow var(--md-motion-fast)',
  '&:hover': selected
    ? undefined
    : { boxShadow: 'var(--shadow-card), 0 0 0 1px var(--md-outline)' },
  '& h2': {
    color: 'var(--md-text-primary)',
    fontWeight: 600,
  },
}))
