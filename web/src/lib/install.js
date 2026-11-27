import { useSyncExternalStore } from 'react'

// Chrome/Edge (Android and desktop) fire `beforeinstallprompt` once, early; keep it so an
// "Install app" button can show the browser's install dialog later. iPhone Safari has no
// such event: people use Share → Add to Home Screen, so we only show a hint there.
let deferredPrompt = null
let installed = false
const listeners = new Set()
const emit = () => listeners.forEach((listener) => listener())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event
    emit()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    deferredPrompt = null
    emit()
  })
}

const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true)

const isIos = () =>
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

function snapshot() {
  if (installed || isStandalone()) return 'installed'
  if (deferredPrompt) return 'can-install'
  if (isIos()) return 'ios'
  return 'unavailable'
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// 'installed' | 'can-install' | 'ios' | 'unavailable', plus install() for 'can-install'.
export function useInstall() {
  const state = useSyncExternalStore(subscribe, snapshot)
  const install = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    await deferredPrompt.userChoice.catch(() => {})
    deferredPrompt = null
    emit()
  }
  return { state, install }
}
