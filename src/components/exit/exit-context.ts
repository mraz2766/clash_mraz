import { createContext, use } from 'react'

import type { CurrentExit } from './use-current-exit'

export const ExitContext = createContext<CurrentExit | null>(null)

export const useExit = () => {
  const exit = use(ExitContext)
  if (!exit) throw new Error('useExit must be used within ExitProvider')
  return exit
}
