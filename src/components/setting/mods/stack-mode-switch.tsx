import { Button, ButtonGroup } from '@mui/material'
import { compareVersions, validate } from 'compare-versions'

import { useClash } from '@/hooks/use-clash'

interface Props {
  value?: string
  onChange?: (value: string) => void
}

const STACKS = [
  { value: 'system', label: 'System' },
  { value: 'gvisor', label: 'gVisor' },
  { value: 'mixed', label: 'Mixed' },
  { value: 'mips', label: 'Mips' },
]

// Older cores reject a config that names this stack.
const MIPS_MIN_CORE = '1.19.31'

const supportsMips = (coreVersion?: string) => {
  const version = /v?(\d+\.\d+\.\d+)/.exec(coreVersion ?? '')?.[1]
  if (version && validate(version)) {
    return compareVersions(version, MIPS_MIN_CORE) >= 0
  }
  // Alpha builds carry a commit hash instead of a version and track the latest code.
  return /alpha/i.test(coreVersion ?? '')
}

export const StackModeSwitch = ({ value, onChange }: Props) => {
  const { version } = useClash()
  const current = value?.toLowerCase()
  // Keep a configured stack visible even if the running core is too old for it.
  const stacks = STACKS.filter(
    (stack) =>
      stack.value !== 'mips' || current === 'mips' || supportsMips(version),
  )

  return (
    <ButtonGroup size="small" sx={{ my: '4px' }}>
      {stacks.map((stack) => (
        <Button
          key={stack.value}
          variant={current === stack.value ? 'contained' : 'outlined'}
          onClick={() => onChange?.(stack.value)}
        >
          {stack.label}
        </Button>
      ))}
    </ButtonGroup>
  )
}
