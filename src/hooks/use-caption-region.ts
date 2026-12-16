import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { type RefObject, useEffect, useState } from 'react'

import getSystem from '@/utils/get-system'

type PointerReport = 'enter' | 'leave' | 'down' | 'up'

const place = (region: object | null) =>
  invoke<void>('set_caption_region', { region }).catch((error) =>
    console.warn('[CaptionRegion] 无法放置贴靠布局区域:', error),
  )

/**
 * Hands the maximise button to Windows, so hovering it offers the snap layouts.
 * The system then keeps the pointer to itself; this returns what it reports,
 * for the page to draw hover and press states.
 */
export const useCaptionRegion = (
  button: RefObject<HTMLElement | null>,
  maximized: boolean,
  onClick: () => void,
) => {
  const [pointer, setPointer] = useState<'idle' | 'hover' | 'press'>('idle')

  useEffect(() => {
    if (getSystem() !== 'windows' || !isTauri()) return
    const update = () => {
      const rect = button.current?.getBoundingClientRect()
      if (!rect) return
      const scale = window.devicePixelRatio
      // The top edge keeps resizing the window, as in other Windows apps.
      const inset = maximized ? 0 : 4
      void place({
        x: Math.round(rect.left * scale),
        y: Math.round((rect.top + inset) * scale),
        width: Math.round(rect.width * scale),
        height: Math.round((rect.height - inset) * scale),
      })
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [button, maximized])

  useEffect(() => {
    if (getSystem() !== 'windows' || !isTauri()) return
    // Only when the caption buttons go away, not on every move.
    return () => void place(null)
  }, [])

  useEffect(() => {
    if (getSystem() !== 'windows' || !isTauri()) return
    let pressed = false
    const unlisten = listen<PointerReport>(
      'caption://maximize',
      ({ payload }) => {
        if (payload === 'up' && pressed) onClick()
        pressed = payload === 'down'
        setPointer(
          payload === 'leave' ? 'idle' : payload === 'down' ? 'press' : 'hover',
        )
      },
    )
    return () => {
      void unlisten.then((stop) => stop())
    }
  }, [onClick])

  return pointer
}
