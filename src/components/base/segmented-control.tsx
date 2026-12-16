import { Box, type SxProps } from '@mui/material'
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

// One of a few choices, as text with the chosen one underlined like a tab.
export const SegmentedControl = <T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  disabled = false,
  sx,
}: Props<T>) => (
  <Box className="choices" role="group" aria-label={ariaLabel} sx={sx}>
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        disabled={disabled}
        aria-pressed={option.value === value}
        onClick={() => {
          if (option.value !== value) onChange(option.value)
        }}
      >
        {option.label}
      </button>
    ))}
  </Box>
)
