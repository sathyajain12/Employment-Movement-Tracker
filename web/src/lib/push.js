import { api } from '../api/client.js'

// Push needs a service worker, which is only registered in production builds (see main.jsx).
const pushSupported = () =>
  typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof window !== 'undefined' &&
  'PushManager' in window && typeof Notification !== 'undefined'

// The VAPID public key arrives base64url-encoded; pushManager.subscribe wants bytes.
function keyBytes(base64url) {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
}

async function subscribeThisDevice(registration) {
  const { publicKey } = await api('/push/key')
  if (!publicKey) return 'not-configured'
  const options = { userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }
  let subscription = await registration.pushManager.getSubscription()
  if (!subscription) {
    try {
      subscription = await registration.pushManager.subscribe(options)
    } catch {
      return 'error'
    }
  }
  try {
    await api('/push/subscribe', { method: 'POST', body: subscription.toJSON() })
  } catch {
    // An old subscription made with a different key: start over once.
    await subscription.unsubscribe().catch(() => {})
    subscription = await registration.pushManager.subscribe(options)
    await api('/push/subscribe', { method: 'POST', body: subscription.toJSON() })
  }
  return 'subscribed'
}

// From a tap: asks for permission, then registers this device for push.
// Returns 'subscribed' | 'granted-no-push' | 'blocked' | 'not-allowed-yet' | 'not-configured' | 'error'.
export async function enablePush() {
  if (typeof Notification === 'undefined') return 'error'
  const permission = await Notification.requestPermission()
  if (permission === 'denied') return 'blocked'
  if (permission !== 'granted') return 'not-allowed-yet'
  if (!pushSupported()) return 'granted-no-push'
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration) return 'granted-no-push'
  return subscribeThisDevice(registration)
}

// On app start: if notifications were already allowed, make sure the server knows this device.
// Never shows a prompt.
export async function syncPush() {
  if (!pushSupported() || Notification.permission !== 'granted') return
  try {
    const registration = await navigator.serviceWorker.getRegistration()
    if (registration) await subscribeThisDevice(registration)
  } catch {
    // Not fatal; in-tab alerts still work.
  }
}

// On sign-out: stop this device receiving the previous person's notifications.
export async function forgetThisDevice() {
  if (!pushSupported()) return
  try {
    const registration = await navigator.serviceWorker.getRegistration()
    const subscription = await registration?.pushManager.getSubscription()
    if (!subscription) return
    await api('/push/subscribe', { method: 'DELETE', body: { endpoint: subscription.endpoint } })
    await subscription.unsubscribe()
  } catch {
    // Signing out must still work.
  }
}
