import { type ReactNode, useLayoutEffect } from 'react'

import { placeNode } from '@/utils/node-region'

import { ExitContext } from './exit-context'
import { useCurrentExit } from './use-current-exit'

/**
 * Shares the current exit and publishes its colour. The stylesheets turn
 * `--exit-hue` into the stage fill and the accent; without an exit both fall
 * back to ink.
 */
export const ExitProvider = ({ children }: { children: ReactNode }) => {
  const exit = useCurrentExit()
  const { takenOver, isDirect, leaf } = exit
  const hue =
    takenOver && !isDirect && leaf
      ? (placeNode(leaf.ref.name).region?.hue ?? '')
      : ''
  useLayoutEffect(() => {
    const root = document.documentElement
    if (hue) {
      root.style.setProperty('--exit-hue', hue)
      root.setAttribute('data-exit', '')
    } else {
      root.style.removeProperty('--exit-hue')
      root.removeAttribute('data-exit')
    }
  }, [hue])
  return <ExitContext value={exit}>{children}</ExitContext>
}
