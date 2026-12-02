import { styled } from '@mui/material/styles'
import { default as MuiSwitch, SwitchProps } from '@mui/material/Switch'

// Compact toggle on the quiet neutral palette; the checked thumb takes the
// primary contrast colour so it stays visible on the light dark-mode track.
export const Switch = styled((props: SwitchProps) => (
  <MuiSwitch
    focusVisibleClassName="Mui-focusVisible"
    disableRipple
    {...props}
  />
))(({ theme }) => ({
  width: 34,
  height: 20,
  padding: 0,
  marginRight: 1,
  overflow: 'visible',
  '& .MuiSwitch-switchBase': {
    padding: 0,
    margin: 3,
    color: '#FFFFFF',
    transitionDuration: '180ms',
    '&:hover': { backgroundColor: 'transparent' },
    '&.Mui-checked': {
      transform: 'translateX(14px)',
      color: theme.palette.primary.contrastText,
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
    boxShadow: '0 0 0 0.5px rgba(0, 0, 0, 0.08)',
    width: 14,
    height: 14,
    transition: 'transform var(--md-motion)',
  },
  '& .MuiSwitch-track': {
    borderRadius: 10,
    border: 'none',
    boxSizing: 'border-box',
    backgroundColor: 'var(--md-surface-container)',
    opacity: 1,
    transition: theme.transitions.create(['background-color'], {
      duration: 180,
    }),
  },
}))
