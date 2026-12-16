import { SegmentedControl } from '@/components/base/segmented-control'
import { useDesktopText } from '@/hooks/use-desktop-text'

type ThemeStyle = NonNullable<IVergeConfig['theme_style']>

interface Props {
  value?: ThemeStyle
  onChange?: (value: ThemeStyle) => void
}

// Colour gives every page its own accent; Classic keeps one throughout.
export const ThemeStyleSwitch = ({ value, onChange }: Props) => {
  const text = useDesktopText()
  return (
    <SegmentedControl
      value={value}
      sx={{ my: '4px' }}
      ariaLabel={text('界面风格', 'Interface style')}
      options={[
        { value: 'color', label: text('彩色', 'Colour') },
        { value: 'classic', label: text('经典', 'Classic') },
      ]}
      onChange={(next) => onChange?.(next)}
    />
  )
}
