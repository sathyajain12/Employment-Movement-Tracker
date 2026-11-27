import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth.js'
import { schemas, validate } from '../lib/validate.js'
import { homeState } from '../services/requestService.js'

// Mounted at /api, so auth is applied per route rather than with use('*').
const me = new Hono()

// Who is signed in, plus everything the home screen needs to pick its state:
// IDLE, PENDING, OUT, RETURNED or REJECTED.
me.get('/me', requireAuth, async (c) => {
  const { movements, requests, settings } = c.get('services')
  const user = c.get('user')
  const [openMovement, request, recentReturn, lastStatusChangeAt, { timeLimitMin }] = await Promise.all([
    movements.openFor(user),
    requests.currentFor(user),
    movements.recentReturnFor(user),
    requests.lastStatusChange(user),
    settings.get()
  ])
  const state = homeState({ openMovement, request, recentReturn })
  return c.json({ ...user, state, openMovement, request, recentReturn, lastStatusChangeAt, timeLimitMin })
})

me.get('/me/today', requireAuth, async (c) => {
  return c.json(await c.get('services').requests.myDay(c.get('user')))
})

me.get('/me/places', requireAuth, async (c) => {
  return c.json({ items: await c.get('services').movements.recentPlaces(c.get('user')) })
})

// --- Push notifications (installed app / browser) ---

// The public key the browser needs to subscribe; null until push is configured.
me.get('/push/key', requireAuth, (c) => c.json({ publicKey: c.get('services').push.publicKey }))

me.post('/push/subscribe', requireAuth, validate('json', schemas.pushSubscription), async (c) => {
  await c.get('services').push.subscribe(c.get('user'), c.req.valid('json'), c.req.header('user-agent'))
  return c.json({ ok: true }, 201)
})

me.delete('/push/subscribe', requireAuth, validate('json', schemas.pushEndpoint), async (c) => {
  await c.get('services').push.unsubscribe(c.get('user'), c.req.valid('json').endpoint)
  return c.json({ ok: true })
})

// Sends a sample notification to the signed-in person's own devices.
me.post('/push/test', requireAuth, async (c) => {
  const delivered = await c.get('services').push.sendTo([c.get('user').id], {
    title: 'Test alert',
    body: 'Notifications are working. You will be alerted like this, even when the app is closed.',
    tag: 'test-alert',
    url: '/'
  })
  return c.json({ delivered })
})

me.get('/admins', requireAuth, async (c) => {
  return c.json({ items: await c.get('services').staff.listAdmins() })
})

export default me
