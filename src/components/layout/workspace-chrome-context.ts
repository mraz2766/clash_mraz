import { createContext, use } from 'react'

export interface WorkspaceChromeContextValue {
  openCommandPalette: () => void
}

export const WorkspaceChromeContext =
  createContext<WorkspaceChromeContextValue | null>(null)

export const useWorkspaceChrome = () => use(WorkspaceChromeContext)
