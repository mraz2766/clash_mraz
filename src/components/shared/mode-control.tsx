import {
  Box,
  ButtonBase,
  ToggleButton,
  ToggleButtonGroup,
  type SxProps,
} from '@mui/material'
import { ArrowRight, Globe, ListFilter } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { SegmentedControl } from '@/components/base/segmented-control'

const MODES = ['rule', 'global', 'direct'] as const
type ClashMode = (typeof MODES)[number]

const MODE_ICON: Record<ClashMode, typeof ListFilter> = {
  rule: ListFilter,
  global: Globe,
  direct: ArrowRight,
}

export const ModeControl = ({
  value,
  onChange,
  disabled = false,
  variant = 'segmented',
  trailing,
}: {
  value?: string
  onChange: (mode: ClashMode) => void
  disabled?: boolean
  variant?: 'segmented' | 'underline'
  trailing?: ReactNode
}) => {
  const { t } = useTranslation()
  const activeMode = MODES.find((mode) => mode === value)

  if (variant === 'underline') {
    return (
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          borderBottom: '1px solid var(--md-outline)',
        }}
      >
        <Box
          role="group"
          aria-label={t('home.page.settings.cards.proxyMode')}
          sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}
        >
          {MODES.map((mode) => {
            const isActive = activeMode === mode
            const IconComp = MODE_ICON[mode]
            return (
              <ButtonBase
                key={mode}
                disabled={disabled}
                aria-pressed={isActive}
                onClick={() => {
                  if (!disabled) onChange(mode)
                }}
                sx={{
                  pb: 1.25,
                  mb: '-1px',
                  gap: 0.75,
                  fontSize: 13,
                  fontWeight: isActive ? 600 : 400,
                  color: isActive ? 'text.primary' : 'var(--md-text-muted)',
                  borderBottom: isActive
                    ? '2px solid var(--accent-blue)'
                    : '2px solid transparent',
                  transition:
                    'color var(--md-motion-fast), border-color var(--md-motion-fast)',
                  '&:hover': { color: 'text.primary' },
                }}
              >
                <IconComp
                  size={14}
                  strokeWidth={1.8}
                  style={{
                    color: isActive
                      ? 'var(--accent-blue)'
                      : 'var(--md-text-muted)',
                  }}
                />
                <span>{t(`proxies.page.modes.${mode}`)}</span>
              </ButtonBase>
            )
          })}
        </Box>
        {trailing && (
          <Box
            sx={{
              pb: 1.25,
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
            }}
          >
            {trailing}
          </Box>
        )}
      </Box>
    )
  }

  return (
    <SegmentedControl
      value={activeMode}
      disabled={disabled}
      ariaLabel={t('home.page.settings.cards.proxyMode')}
      options={MODES.map((mode) => ({
        value: mode,
        label: t(`proxies.page.modes.${mode}`),
      }))}
      onChange={onChange}
    />
  )
}

export type { ToggleButton, ToggleButtonGroup, SxProps }
