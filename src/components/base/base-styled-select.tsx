import { Select, type SelectProps } from '@mui/material'

export const BaseStyledSelect = (props: SelectProps<string>) => (
  <Select
    size="small"
    autoComplete="new-password"
    sx={{ width: 120, height: 34, '[role="button"]': { py: 0.65 } }}
    {...props}
  />
)
