import { styled } from '@mui/material/styles'
import { default as MuiSwitch, SwitchProps } from '@mui/material/Switch'

// The Windows toggle: an outlined track whose knob widens while pressed.
export const Switch = styled((props: SwitchProps) => (
  <MuiSwitch
    focusVisibleClassName="Mui-focusVisible"
    disableRipple
    {...props}
  />
))({
  flex: 'none',
  width: 40,
  height: 20,
  padding: 0,
  marginRight: 1,
  overflow: 'visible',
  '& .MuiSwitch-switchBase': {
    padding: 0,
    margin: 4,
    color: 'var(--md-text-secondary)',
    transition: 'transform var(--md-motion)',
    '&:hover': { backgroundColor: 'transparent' },
    '&.Mui-checked': {
      transform: 'translateX(20px)',
      color: '#fff',
      '& + .MuiSwitch-track': {
        backgroundColor: 'var(--stage)',
        borderColor: 'var(--stage)',
        opacity: 1,
      },
    },
    '&.Mui-focusVisible + .MuiSwitch-track': {
      outline: '2px solid var(--accent-ring)',
      outlineOffset: 2,
    },
    '&.Mui-disabled': { color: 'var(--md-text-muted)' },
    '&.Mui-disabled + .MuiSwitch-track': { opacity: 0.45 },
  },
  '& .MuiSwitch-thumb': {
    width: 12,
    height: 12,
    borderRadius: 6,
    boxShadow: 'none',
    transition: 'width var(--md-motion-fast)',
  },
  '&:active .MuiSwitch-switchBase:not(.Mui-disabled) .MuiSwitch-thumb': {
    width: 16,
  },
  '&:active .Mui-checked:not(.Mui-disabled)': {
    transform: 'translateX(16px)',
  },
  '& .MuiSwitch-track': {
    boxSizing: 'border-box',
    borderRadius: 10,
    border: '1px solid var(--md-text-muted)',
    backgroundColor: 'transparent',
    opacity: 1,
    transition:
      'background-color var(--md-motion-fast), border-color var(--md-motion-fast)',
  },
  // The stage fills are dark inks; a light edge keeps them visible at night.
  ':root[data-theme="dark"] & .Mui-checked + .MuiSwitch-track': {
    borderColor: 'rgba(255, 255, 255, 0.45) !important',
  },
})
