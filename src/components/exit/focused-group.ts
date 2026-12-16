import { useSyncExternalStore } from 'react'

// The group the exit page shows. It lives outside the page because the stage
// in the title bar follows it everywhere.
const STORAGE_KEY = 'exit-group'
const listeners = new Set<() => void>()
let focused = localStorage.getItem(STORAGE_KEY) ?? ''

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const read = () => focused

export const setFocusedGroup = (name: string) => {
  if (name === focused) return
  focused = name
  localStorage.setItem(STORAGE_KEY, name)
  listeners.forEach((listener) => listener())
}

export const useFocusedGroup = () => useSyncExternalStore(subscribe, read)
