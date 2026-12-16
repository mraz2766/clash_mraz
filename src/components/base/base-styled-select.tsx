import { Select, SelectProps, styled } from '@mui/material'

export const BaseStyledSelect = styled((props: SelectProps<string>) => {
  return (
    <Select
      size="small"
      autoComplete="new-password"
      sx={{
        width: 120,
        height: 34,
        '[role="button"]': { py: 0.65 },
      }}
      {...props}
    />
  )
})({
  background: 'var(--surface-card-bg)',
})
