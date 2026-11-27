import { conflict, notFound, unprocessable, UniqueViolation } from '../lib/errors.js'
import { istDate, istDayStartUtc, istDateTimeUtc, istRangeToUtc, minutesBetween, nowIso, toIso } from '../lib/time.js'
import { notify as defaultNotify } from '../lib/notify.js'

export const REMARK_EXCEEDED = 'Exceeded time limit'
export const REMARK_NOT_RECORDED = 'Time In not recorded'
export const REASON_ADMIN_RETURN = 'Marked returned by admin'
export const REASON_ACTUAL_TIME_IN = 'Marked returned by admin with the actual Time In'
export const ADDED_BY_ADMIN = 'Added by admin'
export const REASON_SELF_CANCEL = 'Cancelled by the staff member'

// How long after Time Out the owner may cancel a mistaken entry themselves.
export const CANCEL_WINDOW_MIN = 5

const MINE_PAGE_SIZE = 20
const SEARCH_PAGE_SIZE = 50

// After "I'm back", the confirmation stays on the home screen for this long.
const SHOW_RETURN_MIN = 60
const MAX_EXPECTED_MIN = 12 * 60
const RECENT_PLACES = 5

// Expected return as an instant: a duration counts from `from` (the Time Out); a clock time
// must be later than `from` and on the same working stretch.
export function resolveExpectedReturn({ expectedMinutes, expectedReturnAt }, from) {
  if (expectedMinutes !== undefined) return toIso(Date.parse(from) + expectedMinutes * 60000)
  if (expectedReturnAt === undefined) return null
  if (expectedReturnAt <= from) {
    throw unprocessable('INVALID_EXPECTED_RETURN', 'Expected return must be later than now.')
  }
  if (minutesBetween(from, expectedReturnAt) > MAX_EXPECTED_MIN) {
    throw unprocessable('INVALID_EXPECTED_RETURN', 'Expected return must be within 12 hours.')
  }
  return expectedReturnAt
}

// The "Other" text is kept only with the Other category.
export function categoryFields({ category, categoryOther }) {
  return { category: category ?? null, categoryOther: category === 'Other' ? categoryOther ?? null : null }
}

// Permission can only come from someone currently listed in ADMIN_EMAILS and active.
export async function assertApprover(staffRepo, admins, staffId) {
  const approver = await staffRepo.findById(staffId)
  if (!approver || !approver.active || !admins.isAdmin(approver.email)) {
    throw unprocessable('INVALID_APPROVER', 'Permission must be granted by an active admin.')
  }
  return approver
}

const remarkParts = (remarks) => (remarks ? remarks.split('; ') : [])
export const hasRemark = (remarks, text) => remarkParts(remarks).includes(text)
export const appendRemark = (remarks, text) => (remarks ? `${remarks}; ${text}` : text)

// API field -> column, for admin corrections.
const CORRECTABLE = {
  timeOut: 'time_out',
  timeIn: 'time_in',
  purpose: 'purpose',
  place: 'place',
  permissionBy: 'permission_by',
  remarks: 'remarks'
}

export function toMovementDto(row) {
  return {
    id: row.id,
    slNo: row.sl_no ?? undefined,
    staffId: row.staff_id,
    staffName: row.staff_name,
    timeOut: row.time_out,
    purpose: row.purpose,
    place: row.place,
    permissionBy: row.permission_by,
    permissionByName: row.permission_by_name,
    timeIn: row.time_in,
    minutesAway: row.minutes_away,
    withinLimit: row.within_limit,
    remarks: row.remarks,
    closedAtEndOfDay: hasRemark(row.remarks, REMARK_NOT_RECORDED),
    voided: Boolean(row.voided_at),
    voidedAt: row.voided_at ?? null,
    voidReason: row.void_reason ?? null,
    category: row.category ?? null,
    categoryOther: row.category_other ?? null,
    expectedReturnAt: row.expected_return_at ?? null,
    // Set when the entry came from an approved request; an admin's own Time Out has none.
    requestedAt: row.requested_at ?? null,
    updatedAt: row.updated_at
  }
}

export function createMovementService({ movementRepo, staffRepo, auditRepo, settingsService, admins, now = nowIso, notify = defaultNotify }) {
  const todayStart = (at) => istDayStartUtc(istDate(at))

  async function limitMin() {
    return (await settingsService.get()).timeLimitMin
  }

  const assertActiveApprover = (staffId) => assertApprover(staffRepo, admins, staffId)

  // Staff only ever see their own rows; anyone else's id looks like it doesn't exist.
  async function findOwned(user, id, limit) {
    const row = await movementRepo.findById(id, limit)
    if (!row || row.staff_id !== user.id) throw notFound('Movement not found.')
    if (row.voided_at) throw conflict('VOIDED', 'This entry has been cancelled.')
    return row
  }

  async function findOrThrow(id, limit) {
    const row = await movementRepo.findById(id, limit)
    if (!row) throw notFound('Movement not found.')
    return row
  }

  async function findLiveOrThrow(id, limit) {
    const row = await findOrThrow(id, limit)
    if (row.voided_at) throw conflict('VOIDED', 'This entry has been voided.')
    return row
  }

  const cancelUntil = (row) => toIso(Date.parse(row.time_out) + CANCEL_WINDOW_MIN * 60000)

  // The owner can take back a mistaken Time Out for a few minutes, while still out.
  function ownerCanCancel(row, at) {
    return !row.time_in && !row.voided_at && at < cancelUntil(row)
  }

  // A forgotten Time In can't be filled in by the owner on a later day or after the
  // end-of-day close; an admin has to correct it so nobody guesses a return time.
  function ownerCanReturn(row, at) {
    return !hasRemark(row.remarks, REMARK_NOT_RECORDED) && istDate(row.time_out) === istDate(at)
  }

  const withLive = (dto, at, limit) => {
    const minutesSoFar = minutesBetween(dto.timeOut, at)
    return { ...dto, minutesSoFar, overLimit: minutesSoFar > limit }
  }

  return {
    async openFor(user) {
      const limit = await limitMin()
      const row = await movementRepo.findOpenByStaff(user.id, limit)
      if (!row) return null
      const at = now()
      return {
        ...withLive(toMovementDto(row), at, limit),
        canReturn: ownerCanReturn(row, at),
        canCancel: ownerCanCancel(row, at),
        cancelUntil: cancelUntil(row)
      }
    },

    // The "You're back" confirmation: the latest outing if it ended within the last hour.
    async recentReturnFor(user) {
      const limit = await limitMin()
      const row = await movementRepo.findLastReturned(user.id, limit)
      if (!row || minutesBetween(row.time_in, now()) >= SHOW_RETURN_MIN) return null
      return toMovementDto(row)
    },

    async recentPlaces(user) {
      return movementRepo.recentPlaces(user.id, RECENT_PLACES)
    },

    async timeOut(user, { purpose, place, permissionBy, category, categoryOther, expectedMinutes, expectedReturnAt }) {
      const limit = await limitMin()
      if (await movementRepo.findOpenByStaff(user.id, limit)) {
        throw conflict('ALREADY_OUT', 'You are already out. Record your Time In before stepping out again.')
      }
      await assertActiveApprover(permissionBy)
      const at = now()
      const expected = resolveExpectedReturn({ expectedMinutes, expectedReturnAt }, at)

      try {
        const row = await movementRepo.create(
          {
            staffId: user.id, timeOut: at, purpose, place: place ?? null, permissionBy,
            ...categoryFields({ category, categoryOther }), expectedReturnAt: expected
          },
          limit
        )
        return toMovementDto(row)
      } catch (err) {
        // The partial unique index catches a double-tap that slipped past the check above.
        if (err instanceof UniqueViolation) {
          throw conflict('ALREADY_OUT', 'You are already out. Record your Time In before stepping out again.')
        }
        throw err
      }
    },

    async recordReturn(user, id) {
      const limit = await limitMin()
      const row = await findOwned(user, id, limit)
      if (row.time_in) throw conflict('ALREADY_RETURNED', 'Time In is already recorded for this entry.')

      const at = now()
      if (!ownerCanReturn(row, at)) {
        throw conflict('CLOSED_AT_END_OF_DAY',
          'This entry was closed at end of day without a Time In. Ask the admin to correct it.')
      }
      if (at <= row.time_out) throw unprocessable('INVALID_TIME_ORDER', 'Time In must be after Time Out.')

      const changed = await movementRepo.setTimeIn(id, at)
      if (changed === 0) throw conflict('ALREADY_RETURNED', 'Time In is already recorded for this entry.')
      return toMovementDto(await movementRepo.findById(id, limit))
    },

    async editDetails(user, id, { purpose, place }) {
      const limit = await limitMin()
      const row = await findOwned(user, id, limit)
      if (row.time_in) {
        throw conflict('NOT_EDITABLE', 'Details can only be changed while you are still out.')
      }
      const changed = await movementRepo.updateDetailsWhileOpen(id, { purpose, place: place ?? null }, now())
      if (changed === 0) throw conflict('NOT_EDITABLE', 'This entry can no longer be edited.')
      return toMovementDto(await movementRepo.findById(id, limit))
    },

    async listMine(user, page) {
      const limit = await limitMin()
      const { rows, total } = await movementRepo.listByStaff(user.id, {
        limitMin: limit,
        limit: MINE_PAGE_SIZE,
        offset: (page - 1) * MINE_PAGE_SIZE
      })
      return { items: rows.map(toMovementDto), page, pageSize: MINE_PAGE_SIZE, total }
    },

    async listActive() {
      const settings = await settingsService.get()
      const at = now()
      const rows = await movementRepo.listCurrentlyOut({
        limitMin: settings.timeLimitMin,
        todayStart: todayStart(at),
        closedRemark: REMARK_NOT_RECORDED
      })
      return {
        timeLimitMin: settings.timeLimitMin,
        serverTime: at,
        items: rows.map((row) => withLive(toMovementDto(row), at, settings.timeLimitMin))
      }
    },

    async today() {
      const settings = await settingsService.get()
      const row = await movementRepo.today({ todayStart: todayStart(now()), limitMin: settings.timeLimitMin })
      return { outings: row.outings, returned: row.returned, overLimit: row.over_limit }
    },

    // show: 'voided' lists only voided entries; 'missing' only entries waiting for a Time In correction.
    async search({ from, to, staffId, show, withinLimit, page }) {
      const limit = await limitMin()
      const range = {}
      if (from) range.start = istDayStartUtc(from)
      if (to) range.end = istRangeToUtc(to, to).end

      const { rows, total } = await movementRepo.search(
        { ...range, staffId, voided: show === 'voided', missing: show === 'missing', withinLimit },
        {
          limitMin: limit,
          limit: SEARCH_PAGE_SIZE,
          offset: (page - 1) * SEARCH_PAGE_SIZE,
          todayStart: todayStart(now()),
          closedRemark: REMARK_NOT_RECORDED
        }
      )
      return { items: rows.map(toMovementDto), page, pageSize: SEARCH_PAGE_SIZE, total, timeLimitMin: limit }
    },

    // Writes one audit row per changed field, atomically with the change.
    async correct(admin, id, input) {
      const limit = await limitMin()
      const row = await findLiveOrThrow(id, limit)
      const at = now()

      const changes = {}
      for (const [key, column] of Object.entries(CORRECTABLE)) {
        if (input[key] !== undefined && input[key] !== row[column]) changes[column] = input[key]
      }
      if (Object.keys(changes).length === 0) {
        throw unprocessable('NO_CHANGES', 'Nothing was changed.')
      }

      const timeOut = changes.time_out ?? row.time_out
      const timeIn = changes.time_in ?? row.time_in
      if (timeOut > at || (timeIn && timeIn > at)) {
        throw unprocessable('FUTURE_TIME', 'Times cannot be in the future.')
      }
      if (timeIn && timeIn <= timeOut) {
        throw unprocessable('INVALID_TIME_ORDER', 'Time In must be after Time Out.')
      }

      const display = { ...changes }
      const previous = {}
      if (changes.permission_by !== undefined) {
        const approver = await assertActiveApprover(changes.permission_by)
        display.permission_by = approver.name
        previous.permission_by = row.permission_by_name
      }

      const auditRows = Object.keys(changes).map((column) => ({
        movementId: id,
        field: column,
        oldValue: previous[column] ?? row[column] ?? null,
        newValue: display[column] ?? null,
        reason: input.reason ?? null,
        changedBy: admin.id,
        changedAt: at
      }))

      await movementRepo.updateWithAudit(
        id,
        { ...changes, updated_at: at },
        auditRows
      )
      return toMovementDto(await movementRepo.findById(id, limit))
    },

    // An admin records an outing that never went through the app (past or still going on).
    // Without a Time In the person shows as out, so they must not already have an open entry.
    async addEntry(admin, { staffId, timeOut, timeIn, purpose, place, permissionBy, remarks, reason }) {
      const limit = await limitMin()
      const staff = await staffRepo.findById(staffId)
      if (!staff || !staff.active) throw unprocessable('INVALID_STAFF', 'Choose an active staff member.')
      await assertActiveApprover(permissionBy)
      const at = now()
      if (timeOut > at || (timeIn && timeIn > at)) throw unprocessable('FUTURE_TIME', 'Times cannot be in the future.')
      if (timeIn && timeIn <= timeOut) throw unprocessable('INVALID_TIME_ORDER', 'Time In must be after Time Out.')

      let row
      try {
        row = await movementRepo.create({
          staffId, timeOut, purpose, place: place ?? null, permissionBy, timeIn: timeIn ?? null, remarks: remarks ?? null
        }, limit)
      } catch (err) {
        if (err instanceof UniqueViolation) {
          throw conflict('ALREADY_OUT', `${staff.name} already has an open entry. Record its Time In first, or add this one with a Time In.`)
        }
        throw err
      }
      await movementRepo.addAudit({
        movementId: row.id, field: 'created', oldValue: null, newValue: ADDED_BY_ADMIN,
        reason: reason ?? null, changedBy: admin.id, changedAt: at
      })
      return toMovementDto(await movementRepo.findById(row.id, limit))
    },

    // For someone who forgot to tap "I'm back": Time In is now, and the audit trail says who set it.
    // timeIn is the actual time, when the admin marks the return late; otherwise it is now.
    async adminReturn(admin, id, { timeIn: actual } = {}) {
      const limit = await limitMin()
      const row = await findLiveOrThrow(id, limit)
      if (row.time_in) throw conflict('ALREADY_RETURNED', 'Time In is already recorded for this entry.')
      const at = now()
      if (!actual && !ownerCanReturn(row, at)) {
        throw conflict('CLOSED_AT_END_OF_DAY',
          'This entry is from an earlier day or was closed at end of day. Use a correction to set the actual Time In.')
      }
      const timeIn = actual ?? at
      if (timeIn > at) throw unprocessable('FUTURE_TIME', 'Time In cannot be in the future.')
      if (timeIn <= row.time_out) throw unprocessable('INVALID_TIME_ORDER', 'Time In must be after Time Out.')

      await movementRepo.updateWithAudit(id, { time_in: timeIn, updated_at: at }, [{
        movementId: id, field: 'time_in', oldValue: null, newValue: timeIn,
        reason: actual ? REASON_ACTUAL_TIME_IN : REASON_ADMIN_RETURN, changedBy: admin.id, changedAt: at
      }])
      return toMovementDto(await movementRepo.findById(id, limit))
    },

    // Takes an entry out of the register without deleting it. The owner may do this for a few
    // minutes after a mistaken Time Out; an admin may void any entry, with a reason.
    async void(user, id, { reason }) {
      const limit = await limitMin()
      const row = await findOrThrow(id, limit)
      if (row.voided_at) throw conflict('VOIDED', 'This entry is already voided.')
      const at = now()

      let why
      const selfCancel = row.staff_id === user.id && ownerCanCancel(row, at)
      if (selfCancel) {
        why = reason || REASON_SELF_CANCEL
      } else if (user.isAdmin) {
        if (!reason) throw unprocessable('REASON_REQUIRED', 'Give a reason for voiding this entry.')
        why = reason
      } else if (row.staff_id === user.id) {
        throw conflict('CANCEL_WINDOW_PASSED',
          `An entry can only be cancelled within ${CANCEL_WINDOW_MIN} minutes. Ask the office admin.`)
      } else {
        throw notFound('Movement not found.')
      }

      await movementRepo.updateWithAudit(id, { voided_at: at, voided_by: user.id, void_reason: why, updated_at: at }, [{
        movementId: id, field: 'voided', oldValue: null, newValue: 'Voided',
        reason: why, changedBy: user.id, changedAt: at
      }])
      // Admins already know about their own voids; a staff cancellation needs telling.
      if (selfCancel) await notify({ type: 'movement_cancelled', movementIds: [id] })
      return toMovementDto(await movementRepo.findById(id, limit))
    },

    async cancelledToday() {
      const limit = await limitMin()
      const rows = await movementRepo.listCancelledToday({ todayStart: todayStart(now()), limitMin: limit })
      return rows.map(toMovementDto)
    },

    async audit(id) {
      await findOrThrow(id, await limitMin())
      const rows = await auditRepo.listForMovement(id)
      return rows.map((row) => ({
        id: row.id,
        field: row.field,
        oldValue: row.old_value,
        newValue: row.new_value,
        reason: row.reason,
        changedBy: row.changed_by_name,
        changedAt: row.changed_at
      }))
    },

    async counts() {
      const settings = await settingsService.get()
      const at = now()
      const row = await movementRepo.counts({
        now: at,
        todayStart: todayStart(at),
        closedRemark: REMARK_NOT_RECORDED,
        overdueAfterMin: settings.timeLimitMin + settings.graceMin
      })
      return {
        outNow: row.out_now,
        overdueNow: row.overdue_now,
        pendingRequests: row.pending_requests,
        cancelledToday: row.cancelled_today
      }
    },

    // Cron: flag open movements past limit + grace. Idempotent.
    async markOverdue() {
      const settings = await settingsService.get()
      const at = now()
      const threshold = settings.timeLimitMin + settings.graceMin
      const targets = (await movementRepo.listOpen(settings.timeLimitMin)).filter((row) =>
        minutesBetween(row.time_out, at) > threshold &&
        !hasRemark(row.remarks, REMARK_EXCEEDED) &&
        !hasRemark(row.remarks, REMARK_NOT_RECORDED)
      )
      await movementRepo.updateMany(targets.map((row) => ({
        id: row.id,
        fields: { remarks: appendRemark(row.remarks, REMARK_EXCEEDED), updated_at: at }
      })))
      const ids = targets.map((row) => row.id)
      if (ids.length) await notify({ type: 'overdue', movementIds: ids })
      return ids
    },

    // Cron: everything still open that started before today's office close gets a remark.
    // time_in stays NULL; the admin corrects them from the Register's Missing Time In filter.
    async closeEndOfDay() {
      const settings = await settingsService.get()
      const at = now()
      const cutoff = istDateTimeUtc(istDate(at), settings.officeClose)
      const targets = (await movementRepo.listOpen(settings.timeLimitMin)).filter((row) =>
        row.time_out < cutoff && !hasRemark(row.remarks, REMARK_NOT_RECORDED)
      )
      await movementRepo.updateMany(targets.map((row) => ({
        id: row.id,
        fields: { remarks: appendRemark(row.remarks, REMARK_NOT_RECORDED), updated_at: at }
      })))
      const ids = targets.map((row) => row.id)
      if (ids.length) await notify({ type: 'time_in_not_recorded', movementIds: ids })
      return ids
    }
  }
}
