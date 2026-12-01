import { styled } from '@mui/material/styles'
import { default as MuiSwitch, SwitchProps } from '@mui/material/Switch'

// Plush rounded pill toggle switch matching the Porcelain-Tactile surface tokens.
export const Switch = styled((props: SwitchProps) => (
  <MuiSwitch
    focusVisibleClassName="Mui-focusVisible"
    disableRipple
    {...props}
  />
))(({ theme }) => ({
  width: 44,
  height: 24,
  padding: 0,
  marginRight: 1,
  overflow: 'visible',
  '& .MuiSwitch-switchBase': {
    padding: 0,
    margin: 3,
    color: '#FFFFFF',
    transitionDuration: '180ms',
    '&:hover': { backgroundColor: 'transparent' },
    '&:hover .MuiSwitch-thumb': { transform: 'scale(1.06)' },
    '&.Mui-checked': {
      transform: 'translateX(20px)',
      color: '#FFFFFF',
      '& + .MuiSwitch-track': {
        backgroundColor: theme.palette.primary.main,
        opacity: 1,
      },
      '&.Mui-disabled + .MuiSwitch-track': {
        opacity: 0.45,
      },
    },
    '&.Mui-focusVisible + .MuiSwitch-track': {
      outline: '2px solid var(--md-primary)',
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
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.22)',
    width: 18,
    height: 18,
    transition: 'transform var(--md-motion)',
  },
  '& .MuiSwitch-track': {
    borderRadius: 12,
    border: 'none',
    boxSizing: 'border-box',
    backgroundColor: 'var(--md-surface-container)',
    opacity: 1,
    transition: theme.transitions.create(['background-color'], {
      duration: 180,
    }),
  },
}))
