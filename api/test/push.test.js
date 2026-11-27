import { beforeEach, describe, expect, it } from 'vitest'
import { schemas } from '../src/lib/validate.js'
import { createAuditRepo } from '../src/repo/auditRepo.js'
import { createMovementRepo } from '../src/repo/movementRepo.js'
import { createPushRepo } from '../src/repo/pushRepo.js'
import { createRequestRepo } from '../src/repo/requestRepo.js'
import { createStaffRepo } from '../src/repo/staffRepo.js'
import { createNotifier } from '../src/services/notifier.js'
import { createPushService } from '../src/services/pushService.js'
import { createRequestService } from '../src/services/requestService.js'
import { asha, boss, fakeAdmins, fakeClock, fakeSettings, ravi } from './fakes.js'
import { createTestD1 } from './sqliteD1.js'

const VAPID = { publicKey: 'BPublic', privateJWK: '{}', adminContact: 'mailto:test@example.com' }
const device = (n) => ({ endpoint: `https://push.example.com/${n}`, keys: { p256dh: `key${n}`, auth: `auth${n}` } })

let db, pushRepo, sent, statusFor, push

beforeEach(() => {
  db = createTestD1()
  // boss is an admin by ADMIN_EMAILS; Asha and Ravi are staff.
  db.sqlite.exec(`INSERT INTO staff (id, name, email, role) VALUES
    (1, 'Boss', 'boss@example.com', 'admin'), (2, 'Asha', 'asha@example.com', 'staff'), (3, 'Ravi', 'ravi@example.com', 'staff')`)
  pushRepo = createPushRepo(db)
  sent = []
  statusFor = () => 201
  push = createPushService({
    pushRepo,
    vapid: VAPID,
    send: async (_vapid, subscription, payload) => {
      sent.push({ endpoint: subscription.endpoint, payload })
      return statusFor(subscription.endpoint)
    }
  })
})

const endpoints = () => db.sqlite.prepare('SELECT endpoint, staff_id FROM push_subscriptions ORDER BY endpoint').all()

describe('push subscriptions', () => {
  it('keeps one row per device, moving it to whoever signs in on it', async () => {
    await push.subscribe(asha, device(1), 'Chrome')
    await push.subscribe(asha, device(1), 'Chrome')
    expect(endpoints()).toEqual([{ endpoint: 'https://push.example.com/1', staff_id: 2 }])
    await push.subscribe(ravi, device(1), 'Chrome')
    expect(endpoints()).toEqual([{ endpoint: 'https://push.example.com/1', staff_id: 3 }])
  })

  it('sends to each of a person\'s devices and forgets devices that are gone', async () => {
    await push.subscribe(asha, device(1))
    await push.subscribe(asha, device(2))
    await push.subscribe(ravi, device(3))
    statusFor = (endpoint) => (endpoint.endsWith('/2') ? 410 : 201)
    expect(await push.sendTo([asha.id], { title: 'Hi' })).toBe(1)
    expect(sent.map((s) => s.endpoint).sort()).toEqual(['https://push.example.com/1', 'https://push.example.com/2'])
    expect(endpoints().map((e) => e.endpoint)).toEqual(['https://push.example.com/1', 'https://push.example.com/3'])
  })

  it('does nothing until VAPID keys are configured', async () => {
    const off = createPushService({ pushRepo, vapid: null, send: async () => { throw new Error('should not send') } })
    expect(off.configured).toBe(false)
    expect(await off.sendTo([asha.id], { title: 'x' })).toBe(0)
  })

  it('accepts only https endpoints from the browser', () => {
    expect(schemas.pushSubscription.safeParse(device(1)).success).toBe(true)
    expect(schemas.pushSubscription.safeParse({ ...device(1), endpoint: 'http://push.example.com/1' }).success).toBe(false)
  })
})

describe('who gets pushed', () => {
  let requests, clock

  beforeEach(async () => {
    const staffRepo = createStaffRepo(db)
    const requestRepo = createRequestRepo(db)
    const movementRepo = createMovementRepo(db, createAuditRepo(db))
    clock = fakeClock('2026-11-02T04:42:00Z') // 10:12 AM IST
    const notify = createNotifier({ push, requestRepo, movementRepo, staffRepo, admins: fakeAdmins })
    requests = createRequestService({
      requestRepo, movementRepo, staffRepo, settingsService: fakeSettings(), admins: fakeAdmins, now: clock, notify
    })
    await push.subscribe(boss, device('boss'))
    await push.subscribe(asha, device('asha'))
  })

  it('tells the admins about a new request, and only them', async () => {
    await requests.create(asha, { purpose: 'Bank', place: 'SBI', expectedMinutes: 30 })
    expect(sent).toEqual([{
      endpoint: 'https://push.example.com/boss',
      payload: { title: 'Permission request', body: 'Asha asks to step out · Bank / SBI', tag: 'permission-requests', url: '/admin' }
    }])
  })

  it('tells the staff member when their request is approved or rejected', async () => {
    const r = await requests.create(asha, { purpose: 'Bank', expectedMinutes: 30 })
    sent = []
    clock.advanceMinutes(2)
    await requests.approve(boss, r.id)
    expect(sent).toEqual([{
      endpoint: 'https://push.example.com/asha',
      payload: { title: 'Request approved', body: 'Approved by Boss. Time Out 10:14 AM.', tag: 'request-answer', url: '/home' }
    }])

    const second = await requests.create(ravi, { purpose: 'Tea', expectedMinutes: 15 })
    await push.subscribe(ravi, device('ravi'))
    sent = []
    await requests.reject(boss, second.id, { note: 'After the meeting' })
    expect(sent).toEqual([{
      endpoint: 'https://push.example.com/ravi',
      payload: { title: 'Request not approved', body: '“After the meeting”', tag: 'request-answer', url: '/home' }
    }])
  })
})
