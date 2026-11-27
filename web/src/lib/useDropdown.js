import { useEffect, useId, useRef, useState } from 'react'

// Open/close state for a button-triggered menu or panel. Focuses the first item on open;
// closes on Escape (returning focus to the button) or on a click outside.
export function useDropdown() {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const root = useRef(null)
  const button = useRef(null)
  const firstItem = useRef(null)

  useEffect(() => {
    if (!open) return
    firstItem.current?.focus()
    const onPointer = (e) => { if (!root.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Destructure the refs (const { root, button, firstItem } = useDropdown()) and attach them
  // with ref={...}; the button also needs aria-expanded={open} and aria-controls={panelId}.
  const toggle = () => setOpen((o) => !o)
  return { open, setOpen, toggle, root, button, firstItem, panelId }
}
