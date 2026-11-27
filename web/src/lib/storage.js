import { useCallback, useSyncExternalStore } from 'react'

// Per-browser conveniences only (dismissed cards, "seen" markers). Storage can be missing or
// blocked (private mode), so every access is guarded and the app works without it.
const PREFIX = 'mr.'
const memory = new Map()
const listeners = new Set()

function read(key) {
  try {
    return window.localStorage.getItem(PREFIX + key)
  } catch {
    return memory.get(key) ?? null
  }
}

function write(key, value) {
  memory.set(key, value)
  try {
    window.localStorage.setItem(PREFIX + key, value)
  } catch {
    // Kept in memory for this session instead.
  }
  listeners.forEach((listener) => listener())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// A stored string that re-renders its readers when it changes.
export function useStored(key) {
  const value = useSyncExternalStore(subscribe, () => read(key))
  const set = useCallback((next) => write(key, next), [key])
  return [value, set]
}
