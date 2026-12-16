import { styled } from '@mui/material/styles'
import { default as MuiSwitch, SwitchProps } from '@mui/material/Switch'

// Rounded toggle: the track fills with the page accent when on.
export const Switch = styled((props: SwitchProps) => (
  <MuiSwitch
    focusVisibleClassName="Mui-focusVisible"
    disableRipple
    {...props}
  />
))(({ theme }) => ({
  width: 40,
  height: 24,
  padding: 0,
  marginRight: 1,
  overflow: 'visible',
  '& .MuiSwitch-switchBase': {
    padding: 0,
    margin: 2,
    color: '#FFFFFF',
    transitionDuration: '180ms',
    '&:hover': { backgroundColor: 'transparent' },
    '&.Mui-checked': {
      transform: 'translateX(16px)',
      color: '#FFFFFF',
      '& + .MuiSwitch-track': {
        backgroundColor: 'var(--accent)',
        opacity: 1,
      },
      '&.Mui-disabled + .MuiSwitch-track': {
        opacity: 0.45,
      },
    },
    '&.Mui-focusVisible + .MuiSwitch-track': {
      outline: '2px solid var(--accent-ring)',
      outlineOffset: 2,
    },
    '&.Mui-disabled': {
      color: 'rgba(255, 255, 255, 0.72)',
    },
    '&.Mui-disabled + .MuiSwitch-track': {
      opacity: 0.45,
    },
  },
  '& .MuiSwitch-thumb': {
    boxSizing: 'border-box',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.2)',
    width: 20,
    height: 20,
    transition: 'transform var(--md-motion)',
  },
  '& .MuiSwitch-track': {
    borderRadius: 12,
    border: 'none',
    boxSizing: 'border-box',
    backgroundColor:
      'color-mix(in srgb, var(--md-text-muted) 32%, transparent)',
    opacity: 1,
    transition: theme.transitions.create(['background-color'], {
      duration: 180,
    }),
  },
}))
