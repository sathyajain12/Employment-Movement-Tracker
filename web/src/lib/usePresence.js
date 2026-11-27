import { useEffect, useState } from 'react'

const EMPTY = []

// Keeps items that just left the list on screen for `ms`, flagged `leaving`, in their old
// position, so they can fade out and the gap can close instead of the rows below jumping.
// Pass the query's own array (stable between renders), not a fresh `?? []`.
export function usePresence(items = EMPTY, getKey, ms = 200) {
  const [previous, setPrevious] = useState(items)
  const [leaving, setLeaving] = useState(EMPTY)

  // Compared during render (React's "previous props" pattern), so there is no extra frame
  // in which the removed item has already vanished.
  if (items !== previous) {
    const keys = new Set(items.map(getKey))
    const gone = previous
      .map((item, index) => ({ key: getKey(item), item, index }))
      .filter((entry) => !keys.has(entry.key))
    setPrevious(items)
    if (gone.length) setLeaving((list) => [...list.filter((entry) => !keys.has(entry.key)), ...gone])
  }

  useEffect(() => {
    if (leaving.length === 0) return
    const timer = setTimeout(() => setLeaving(EMPTY), ms)
    return () => clearTimeout(timer)
  }, [leaving, ms])

  const merged = items.map((item) => ({ key: getKey(item), item, leaving: false }))
  for (const entry of [...leaving].sort((a, b) => a.index - b.index)) {
    merged.splice(Math.min(entry.index, merged.length), 0, { ...entry, leaving: true })
  }
  return merged
}
