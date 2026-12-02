import { ToggleButton, ToggleButtonGroup, type SxProps } from '@mui/material'
import type { ReactNode } from 'react'

interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
}

interface Props<T extends string> {
  value: T | null | undefined
  options: readonly SegmentedOption<T>[]
  onChange: (value: T) => void
  ariaLabel?: string
  disabled?: boolean
  sx?: SxProps
}

// Quiet text tabs: the selected option is simply darker and heavier, with no
// surface, border or moving thumb competing for attention.
export const SegmentedControl = <T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  disabled = false,
  sx,
}: Props<T>) => (
  <ToggleButtonGroup
    className="workspace-segmented"
    exclusive
    size="small"
    value={value ?? null}
    disabled={disabled}
    aria-label={ariaLabel}
    sx={sx}
    onChange={(_, next: T | null) => {
      if (next) onChange(next)
    }}
  >
    {options.map((option) => (
      <ToggleButton key={option.value} value={option.value}>
        {option.label}
      </ToggleButton>
    ))}
  </ToggleButtonGroup>
)
