import { useEffect, useRef, useState } from 'react'
import { enablePush } from './push.js'

const BASE_TITLE = document.title

// Counts from /api/admin/counts that alert the admin when they go up.
const WATCHED = [
  {
    key: 'pendingRequests',
    tag: 'permission-requests',
    title: 'Permission request',
    body: (n) => (n === 1 ? 'Someone is waiting for your permission to step out.' : `${n} people are waiting for permission.`)
  },
  {
    key: 'cancelledToday',
    tag: 'cancelled-time-out',
    title: 'Time Out cancelled',
    body: () => 'A staff member cancelled their Time Out. See the dashboard for details.'
  }
]

let audio
// A short two-tone chime made with Web Audio, so no sound file is needed. Browsers only allow
// sound after the person has interacted with the page, so this can fail silently at first.
function chime() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume()
    const start = audio.currentTime
    ;[880, 1320].forEach((frequency, i) => {
      const osc = audio.createOscillator()
      const gain = audio.createGain()
      osc.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, start + i * 0.18)
      gain.gain.exponentialRampToValueAtTime(0.25, start + i * 0.18 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + i * 0.18 + 0.3)
      osc.connect(gain).connect(audio.destination)
      osc.start(start + i * 0.18)
      osc.stop(start + i * 0.18 + 0.32)
    })
  } catch {
    // No audio available; the badges and title still show what happened.
  }
}

const notificationsSupported = () => typeof Notification !== 'undefined'

// Shows a desktop notification if the browser allows it right now. Returns what happened, so
// a caller can explain it: 'shown' | 'blocked' | 'not-allowed-yet' | 'unsupported' | 'error'.
// Some browsers (e.g. Chrome on Android) throw here instead of showing one.
export function showNotification(title, { body, tag, onClick } = {}) {
  if (!notificationsSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  if (Notification.permission !== 'granted') return 'not-allowed-yet'
  try {
    const note = new Notification(title, { body, tag, renotify: Boolean(tag), icon: '/apple-touch-icon.png' })
    note.onclick = () => {
      window.focus()
      onClick?.()
      note.close()
    }
    return 'shown'
  } catch {
    return 'error'
  }
}

// For the "Test desktop alert" button: chime plus a sample notification.
export function testAlert() {
  chime()
  return showNotification('Test alert', {
    body: 'Desktop alerts are working. New permission requests will appear like this.',
    tag: 'test-alert'
  })
}

// Alerts an admin when a watched count goes up: chime, browser notification (if allowed),
// and the number of pending permission requests in the tab title while any are waiting.
export function useAdminAlerts(counts, onOpen) {
  const previous = useRef(null)
  const [permission, setPermission] = useState(() => (notificationsSupported() ? Notification.permission : 'unsupported'))
  const pendingRequests = counts?.pendingRequests

  useEffect(() => {
    document.title = pendingRequests ? `(${pendingRequests}) ${BASE_TITLE}` : BASE_TITLE
  }, [pendingRequests])

  useEffect(() => () => { document.title = BASE_TITLE }, [])

  useEffect(() => {
    if (!counts) return
    const before = previous.current
    previous.current = counts
    // The first load only sets the baseline; alert on increases after that.
    if (!before) return

    const risen = WATCHED.filter(({ key }) => counts[key] > before[key])
    if (risen.length === 0) return

    chime()
    // Reads the browser's permission now, so allowing it in the site settings also works.
    for (const { key, tag, title, body } of risen) {
      showNotification(title, { body: body(counts[key]), tag, onClick: onOpen })
    }
  }, [counts, onOpen])

  // Asks permission and registers this device for push, so alerts arrive even when the app
  // is closed. Also unlocks audio (this runs from a click) and shows a test alert at once.
  const enable = async () => {
    if (!notificationsSupported()) return
    await enablePush()
    setPermission(Notification.permission)
    if (Notification.permission === 'granted') testAlert()
    else chime()
  }

  return { permission, enable }
}
