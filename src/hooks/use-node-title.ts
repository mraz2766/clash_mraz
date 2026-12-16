import { useDesktopText } from '@/hooks/use-desktop-text'
import { nodeTitle } from '@/utils/node-region'

/** Names a node the way the stage does: place first, in the interface language. */
export const useNodeTitle = () => {
  const text = useDesktopText()
  return (name: string) => text(nodeTitle(name, true), nodeTitle(name, false))
}
