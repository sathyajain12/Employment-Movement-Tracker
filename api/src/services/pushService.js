import { buildPushHTTPRequest } from '@pushforge/builder'

// Push services answer 404/410 when the person uninstalled the app or revoked permission.
const GONE = new Set([404, 410])

// Encrypts and signs one message for one device (Web Push, RFC 8291) and posts it.
async function sendWebPush({ privateJWK, adminContact }, subscription, payload) {
  const { endpoint, headers, body } = await buildPushHTTPRequest({
    privateJWK,
    subscription,
    message: { payload, adminContact, options: { ttl: 3600, urgency: 'high' } }
  })
  const response = await fetch(endpoint, { method: 'POST', headers, body })
  return response.status
}

// Push notifications to people's phones and desktops, even when the app is closed.
// Does nothing until VAPID keys are configured. `send` is replaceable for tests.
export function createPushService({ pushRepo, vapid, send = sendWebPush }) {
  const configured = Boolean(vapid?.publicKey && vapid?.privateJWK)

  return {
    configured,
    publicKey: vapid?.publicKey ?? null,

    async subscribe(user, { endpoint, keys }, userAgent) {
      await pushRepo.save({ staffId: user.id, endpoint, p256dh: keys.p256dh, auth: keys.auth, userAgent: userAgent ?? null })
    },

    async unsubscribe(user, endpoint) {
      await pushRepo.remove(endpoint, user.id)
    },

    // payload: { title, body, tag, url }. Never throws: a failed push must not fail the action
    // that caused it. Returns how many devices accepted the message.
    async sendTo(staffIds, payload) {
      if (!configured) return 0
      const subscriptions = await pushRepo.listForStaff([...new Set(staffIds)])
      const results = await Promise.all(subscriptions.map(async (row) => {
        try {
          const status = await send(vapid, { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, payload)
          if (GONE.has(status)) await pushRepo.removeEndpoint(row.endpoint)
          return status >= 200 && status < 300
        } catch (err) {
          console.error('[push] send failed', err)
          return false
        }
      }))
      return results.filter(Boolean).length
    }
  }
}
