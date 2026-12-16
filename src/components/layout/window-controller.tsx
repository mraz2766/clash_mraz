import { type PointerEvent, useCallback, useRef } from 'react'

import { useCaptionRegion } from '@/hooks/use-caption-region'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useWindowControls } from '@/hooks/use-window'
import getSystem from '@/utils/get-system'

const RESIZE_HANDLES = [
  { direction: 'North', position: 'north' },
  { direction: 'NorthEast', position: 'north-east' },
  { direction: 'East', position: 'east' },
  { direction: 'SouthEast', position: 'south-east' },
  { direction: 'South', position: 'south' },
  { direction: 'SouthWest', position: 'south-west' },
  { direction: 'West', position: 'west' },
  { direction: 'NorthWest', position: 'north-west' },
] as const

export const WindowResizeHandles = () => {
  const { currentWindow, maximized } = useWindowControls()

  const startResizeDragging = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return

      event.preventDefault()
      const direction = event.currentTarget.dataset.resizeDirection
      const handle = RESIZE_HANDLES.find((item) => item.direction === direction)

      if (handle) {
        void currentWindow
          .startResizeDragging(handle.direction)
          .catch((error) =>
            console.warn('[WindowResizeHandles] 调整窗口大小失败:', error),
          )
      }
    },
    [currentWindow],
  )

  if (getSystem() !== 'linux' || maximized) return null

  return (
    <div
      className="window-resize-handles"
      data-tauri-drag-region="false"
      aria-hidden="true"
    >
      {RESIZE_HANDLES.map(({ direction, position }) => (
        <div
          key={direction}
          className={`window-resize-handle window-resize-handle--${position}`}
          data-resize-direction={direction}
          onPointerDown={startResizeDragging}
        />
      ))}
    </div>
  )
}

// Ten-pixel glyphs on whole pixels, as Windows draws them.
const Glyph = ({ d }: { d: string }) => (
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
    <path d={d} fill="none" stroke="currentColor" strokeWidth="1" />
  </svg>
)

/** Minimise, maximise and close, at the size Windows uses for them. */
export const WindowControls = () => {
  const text = useDesktopText()
  const { maximized, minimize, close, toggleMaximize } = useWindowControls()
  const maximizeRef = useRef<HTMLButtonElement>(null)
  const pointer = useCaptionRegion(
    maximizeRef,
    Boolean(maximized),
    toggleMaximize,
  )

  return (
    <div className="caption-buttons">
      <button
        type="button"
        aria-label={text('最小化', 'Minimize')}
        onClick={() => void minimize()}
      >
        <Glyph d="M0 5.5h10" />
      </button>
      <button
        ref={maximizeRef}
        type="button"
        data-pointer={pointer}
        aria-label={
          maximized ? text('还原', 'Restore') : text('最大化', 'Maximize')
        }
        onClick={() => void toggleMaximize()}
      >
        <Glyph
          d={maximized ? 'M.5 2.5h7v7h-7zM2.5 2.5v-2h7v7h-2' : 'M.5.5h9v9h-9z'}
        />
      </button>
      <button
        type="button"
        className="caption-close"
        aria-label={text('关闭', 'Close')}
        onClick={() => void close()}
      >
        <Glyph d="m0 0 10 10M10 0 0 10" />
      </button>
    </div>
  )
}
