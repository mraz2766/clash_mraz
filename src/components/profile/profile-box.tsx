import { Box, styled } from '@mui/material'

export const ProfileBox = styled(Box)(({ 'aria-selected': selected }) => ({
  position: 'relative',
  display: 'block',
  cursor: 'pointer',
  textAlign: 'left',
  padding: '14px 18px',
  boxSizing: 'border-box',
  width: '100%',
  borderRadius: 4,
  color: 'var(--md-text-secondary)',
  boxShadow: selected
    ? 'inset 0 0 0 2px var(--accent)'
    : 'inset 0 0 0 1px var(--md-outline-soft)',
  transition: 'background-color var(--md-motion-fast)',
  '&:hover': { backgroundColor: 'var(--md-hover)' },
  '& h2': {
    color: 'var(--md-text-primary)',
    fontWeight: 600,
  },
}))
