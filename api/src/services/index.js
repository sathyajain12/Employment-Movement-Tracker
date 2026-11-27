import { adminEmails, isAdminEmail } from '../lib/admins.js'
import { createAuditRepo } from '../repo/auditRepo.js'
import { createMovementRepo } from '../repo/movementRepo.js'
import { createPushRepo } from '../repo/pushRepo.js'
import { createRequestRepo } from '../repo/requestRepo.js'
import { createSettingsRepo } from '../repo/settingsRepo.js'
import { createStaffRepo } from '../repo/staffRepo.js'
import { createMovementService } from './movementService.js'
import { createNotifier } from './notifier.js'
import { createPushService } from './pushService.js'
import { createReportService } from './reportService.js'
import { createRequestService } from './requestService.js'
import { createSettingsService } from './settingsService.js'
import { createStaffService } from './staffService.js'

// VAPID keys sign push messages. VAPID_PRIVATE_KEY is a secret holding the private key as JWK JSON.
function vapidFrom(env) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return null
  return {
    publicKey: env.VAPID_PUBLIC_KEY,
    privateJWK: env.VAPID_PRIVATE_KEY,
    adminContact: env.VAPID_SUBJECT || 'mailto:coeoffice@sssihl.edu.in'
  }
}

// Wires repositories to services for one request or one cron run. `ctx` (when given) lets
// push notifications finish after the response has been sent.
export function buildServices(env, ctx) {
  const admins = {
    emails: adminEmails(env),
    isAdmin: (email) => isAdminEmail(env, email)
  }

  const auditRepo = createAuditRepo(env.DB)
  const movementRepo = createMovementRepo(env.DB, auditRepo)
  const staffRepo = createStaffRepo(env.DB)
  const settingsRepo = createSettingsRepo(env.DB)
  const requestRepo = createRequestRepo(env.DB)

  const push = createPushService({ pushRepo: createPushRepo(env.DB), vapid: vapidFrom(env) })
  const notify = createNotifier({
    push, requestRepo, movementRepo, staffRepo, admins,
    waitUntil: ctx ? (promise) => ctx.waitUntil(promise) : undefined
  })

  const settings = createSettingsService({ settingsRepo })
  return {
    settings,
    push,
    staff: createStaffService({ staffRepo, admins }),
    movements: createMovementService({ movementRepo, staffRepo, auditRepo, settingsService: settings, admins, notify }),
    requests: createRequestService({ requestRepo, movementRepo, staffRepo, settingsService: settings, admins, notify }),
    reports: createReportService({ movementRepo, settingsService: settings })
  }
}
