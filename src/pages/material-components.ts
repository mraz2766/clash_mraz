import type { Components, Theme } from '@mui/material'

import { DesktopTransition } from '@/components/base/desktop-transition'
import { desktopMotion } from '@/lib/motion'

// Desktop component geometry; semantic colours come from the theme tokens.
export const materialComponents: Components<Theme> = {
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: {
      root: {
        borderRadius: 4,
        minHeight: 32,
        paddingInline: 13,
        fontSize: 14,
        lineHeight: 1.45,
        textTransform: 'none',
        fontWeight: 600,
        transition:
          'background-color var(--md-motion-fast), color var(--md-motion-fast), border-color var(--md-motion-fast), opacity var(--md-motion-fast)',
      },
      // Secondary actions are outlined in ink; the accent is for one primary
      // action per page.
      outlined: ({ ownerState }) =>
        ownerState.color === 'primary' || ownerState.color === 'inherit'
          ? {
              color: 'var(--md-text-primary)',
              borderColor: 'var(--md-text-muted)',
              '&:hover': {
                backgroundColor: 'var(--md-hover)',
                borderColor: 'var(--md-text-muted)',
              },
              '&.Mui-disabled': {
                color: 'var(--md-text-muted)',
                borderColor: 'var(--md-outline-soft)',
              },
            }
          : {},
      contained: ({ ownerState }) =>
        ownerState.color === 'primary'
          ? {
              backgroundColor: 'var(--accent)',
              color: 'var(--on-accent)',
              '&:hover': {
                backgroundColor:
                  'color-mix(in srgb, var(--accent) 88%, var(--md-text-primary))',
              },
              '&.Mui-disabled': {
                backgroundColor: 'var(--md-surface-container)',
                color: 'var(--md-text-muted)',
              },
            }
          : {},
      text: {
        '&:hover': { backgroundColor: 'var(--md-hover)' },
      },
    },
  },
  MuiIconButton: {
    styleOverrides: {
      root: {
        borderRadius: 4,
        transition:
          'background-color var(--md-motion-fast), color var(--md-motion-fast)',
      },
    },
  },
  MuiPaper: {
    styleOverrides: {
      root: { backgroundImage: 'none' },
      outlined: {
        borderColor: 'var(--md-outline-soft)',
        borderRadius: 4,
      },
    },
  },
  MuiCard: {
    defaultProps: { variant: 'outlined' },
    styleOverrides: {
      root: {
        borderRadius: 4,
        backgroundColor: 'transparent',
        backgroundImage: 'none',
        borderColor: 'var(--md-outline-soft)',
      },
    },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: {
        borderRadius: 'var(--radius-control)',
      },
      notchedOutline: { borderColor: 'var(--md-outline)' },
    },
  },
  MuiChip: {
    styleOverrides: {
      root: {
        height: 22,
        borderRadius: 4,
        fontSize: 12,
        fontWeight: 500,
      },
      colorDefault: {
        backgroundColor: 'var(--md-surface-container)',
        color: 'var(--md-text-secondary)',
      },
    },
  },
  MuiDialog: {
    defaultProps: { slots: { transition: DesktopTransition } },
    styleOverrides: {
      paper: {
        borderRadius: 8,
        backgroundColor: 'var(--md-surface)',
        backgroundImage: 'none',
        border: '1px solid var(--md-outline-soft)',
        boxShadow: 'var(--shadow-floating)',
      },
    },
  },
  MuiDialogTitle: {
    styleOverrides: {
      root: { fontSize: 16, fontWeight: 600, padding: '20px 24px 12px' },
    },
  },
  MuiDialogActions: {
    styleOverrides: { root: { padding: '16px 24px', gap: 8 } },
  },
  MuiMenu: {
    defaultProps: {
      slots: { transition: DesktopTransition },
      transitionDuration: desktopMotion.fast,
    },
    styleOverrides: {
      paper: {
        borderRadius: 8,
        backgroundImage: 'none',
        border: '1px solid var(--md-outline-soft)',
        boxShadow: 'var(--shadow-floating)',
      },
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: {
        fontSize: 14,
        minHeight: 32,
        margin: '0 4px',
        borderRadius: 4,
      },
    },
  },
  MuiSnackbar: {
    defaultProps: {
      anchorOrigin: { vertical: 'bottom', horizontal: 'right' },
      slots: { transition: DesktopTransition },
    },
  },
  MuiSnackbarContent: {
    styleOverrides: {
      root: {
        borderRadius: 4,
        fontSize: 13,
        boxShadow: 'var(--shadow-floating)',
      },
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: { fontSize: 13, borderColor: 'var(--md-outline)' },
      head: {
        backgroundColor: 'transparent',
        color: 'var(--md-text-secondary)',
        fontWeight: 500,
      },
    },
  },
  MuiTabs: {
    styleOverrides: {
      indicator: {
        transition: 'left var(--md-motion), width var(--md-motion)',
      },
    },
  },
  MuiTab: {
    styleOverrides: { root: { transition: 'color var(--md-motion)' } },
  },
  MuiTooltip: {
    styleOverrides: {
      tooltip: {
        padding: '5px 10px',
        borderRadius: 'var(--radius-control)',
        backgroundColor: 'var(--md-text-primary)',
        color: 'var(--canvas)',
        fontSize: 12,
        fontWeight: 500,
      },
      arrow: { color: 'var(--md-text-primary)' },
    },
  },
  MuiLinearProgress: {
    styleOverrides: {
      root: { borderRadius: 0, backgroundColor: 'var(--track)' },
    },
  },
  MuiCollapse: { defaultProps: { timeout: desktopMotion.standard } },
  MuiListItemButton: {
    styleOverrides: {
      root: {
        borderRadius: 'var(--radius-control)',
        transition: 'background-color var(--md-motion-fast)',
        '&:hover': { backgroundColor: 'var(--md-hover)' },
        '&:active': { backgroundColor: 'var(--md-pressed)' },
        '&.Mui-selected, &.Mui-selected:hover': {
          backgroundColor: 'var(--md-primary-container)',
        },
      },
    },
  },
}
