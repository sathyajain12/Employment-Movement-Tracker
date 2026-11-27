import { notify as logNotify } from '../lib/notify.js'
import { formatIstTime } from '../lib/time.js'
import { activeAdminsInOrder } from './staffService.js'

const placeOf = (row) => (row.place ? ` / ${row.place}` : '')

// Turns an app event into who should get a push and what it says.
// Events: { type, requestIds?, movementIds? }, as passed to notify() by the services.
async function pushMessages(event, { requestRepo, movementRepo, staffRepo, admins }) {
  const adminIds = async () => (await activeAdminsInOrder(staffRepo, admins)).map((row) => row.id)

  switch (event.type) {
    case 'permission_requested': {
      const rows = (await Promise.all(event.requestIds.map((id) => requestRepo.findById(id)))).filter(Boolean)
      const to = await adminIds()
      return rows.map((r) => ({
        to,
        payload: {
          title: 'Permission request',
          body: `${r.staff_name} asks to step out · ${r.purpose}${placeOf(r)}`,
          tag: 'permission-requests',
          url: '/admin'
        }
      }))
    }

    case 'request_decided': {
      const rows = (await Promise.all(event.requestIds.map((id) => requestRepo.findById(id)))).filter(Boolean)
      return rows.map((r) => ({
        to: [r.staff_id],
        payload: r.status === 'approved'
          ? { title: 'Request approved', body: `Approved by ${r.decided_by_name}. Time Out ${formatIstTime(r.time_out ?? r.decided_at)}.`, tag: 'request-answer', url: '/home' }
          : { title: 'Request not approved', body: r.decision_note ? `“${r.decision_note}”` : `${r.purpose}${placeOf(r)}`, tag: 'request-answer', url: '/home' }
      }))
    }

    case 'movement_cancelled': {
      const rows = (await Promise.all(event.movementIds.map((id) => movementRepo.findById(id, 60)))).filter(Boolean)
      const to = await adminIds()
      return rows.map((m) => ({
        to,
        payload: { title: 'Time Out cancelled', body: `${m.staff_name} cancelled their Time Out · ${m.purpose}`, tag: 'cancelled-time-out', url: '/admin' }
      }))
    }

    default:
      return [] // overdue / end-of-day events stay in-app only
  }
}

// The notify() given to the services: logs every event (lib/notify.js) and pushes the ones
// people should hear about. With waitUntil (a request), pushes finish after the response.
export function createNotifier({ push, requestRepo, movementRepo, staffRepo, admins, waitUntil }) {
  return async function notify(event) {
    await logNotify(event)
    if (!push.configured) return

    const work = (async () => {
      try {
        const messages = await pushMessages(event, { requestRepo, movementRepo, staffRepo, admins })
        await Promise.all(messages.map(({ to, payload }) => push.sendTo(to, payload)))
      } catch (err) {
        console.error('[push] could not send for', event.type, err)
      }
    })()
    if (waitUntil) waitUntil(work)
    else await work
  }
}
