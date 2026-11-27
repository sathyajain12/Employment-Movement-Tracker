import { useId, useState } from 'react'
import {
  useActiveMovements, useAdminReturn, useApproveRequest, useCancelledToday, useCounts, usePendingRequests, useRejectRequest, useToday
} from '../../api/hooks.js'
import { AnimatedItem } from '../../components/AnimatedItem.jsx'
import { Badge } from '../../components/Badge.jsx'
import { EmptyState, ErrorMessage, Loading, PageHeader } from '../../components/Feedback.jsx'
import { LiveMinutes } from '../../components/LiveMinutes.jsx'
import { categoryLabel, minutesTone, purposeAndPlace } from '../../lib/format.js'
import { formatDuration, formatTime, fromIstInput, minutesSince, toIstInput } from '../../lib/time.js'
import { useNow } from '../../lib/useNow.js'
import { usePresence } from '../../lib/usePresence.js'

const ROW_TONES = {
  ok: 'border-slate-200 bg-white',
  amber: 'border-amber-300 bg-amber-50',
  red: 'border-rose-300 bg-rose-50'
}

// For recording a time late: starts at the current time, which the admin can change to when
// it actually happened. Left unchanged, the server records the exact current time.
function ActualTimeForm({ label, min, help, submitLabel, pendingLabel, pending, onSubmit, onCancel }) {
  const inputId = useId()
  const [initial] = useState(() => toIstInput(new Date().toISOString()))
  const [value, setValue] = useState(initial)

  const submit = (e) => {
    e.preventDefault()
    if (value) onSubmit(value === initial ? undefined : fromIstInput(value))
  }

  return (
    <form onSubmit={submit} className="mt-3 border-t border-slate-200 pt-3">
      <label htmlFor={inputId} className="label">{label}</label>
      <input id={inputId} type="datetime-local" className="input" required autoFocus
        min={toIstInput(min)} max={initial} value={value} onChange={(e) => setValue(e.target.value)} />
      <p className="mt-1 text-[13px] text-slate-600">{help}</p>
      <div className="mt-3 flex gap-2">
        <button type="submit" className="btn-primary" disabled={pending}>{pending ? pendingLabel : submitLabel}</button>
        <button type="button" className="btn-secondary" onClick={onCancel}>Back</button>
      </div>
    </form>
  )
}

function RequestRow({ request, now }) {
  const approve = useApproveRequest()
  const reject = useRejectRequest()
  const [rejecting, setRejecting] = useState(false)
  const [late, setLate] = useState(false)
  const [note, setNote] = useState('')
  const busy = approve.isPending || reject.isPending

  const submitReject = (e) => {
    e.preventDefault()
    reject.mutate({ id: request.id, note: note || undefined })
  }

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {request.staffName}
            {request.category && <Badge>{categoryLabel(request)}</Badge>}
          </p>
          <p className="text-sm text-slate-800">{purposeAndPlace(request)}</p>
          <p className="text-[13px] text-slate-700">
            Asked {minutesSince(request.createdAt, now)} min ago
            {request.expectedMinutes
              ? ` · back in ${formatDuration(request.expectedMinutes)}`
              : request.expectedReturnAt && ` · back by ${formatTime(request.expectedReturnAt)}`}
          </p>
        </div>
        {!rejecting && !late && (
          <div className="flex gap-2">
            <button type="button" className="btn-primary" disabled={busy} onClick={() => approve.mutate({ id: request.id })}>
              {approve.isPending ? 'Approving…' : 'Approve'}
            </button>
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => setRejecting(true)}>Reject</button>
          </div>
        )}
      </div>
      {rejecting && (
        <form onSubmit={submitReject} className="mt-3 flex flex-col gap-2 sm:flex-row">
          <label htmlFor={`reject-${request.id}`} className="sr-only">Note for {request.staffName} (optional)</label>
          <input id={`reject-${request.id}`} className="input" maxLength={300} autoFocus placeholder="Note (optional), e.g. after the meeting"
            value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex gap-2">
            <button type="submit" className="btn-danger" disabled={busy}>{reject.isPending ? 'Rejecting…' : 'Reject'}</button>
            <button type="button" className="btn-secondary" onClick={() => setRejecting(false)}>Back</button>
          </div>
        </form>
      )}
      {!rejecting && !late && (
        <button type="button" className="mt-1 min-h-11 text-sm font-medium text-teal-800 underline underline-offset-2" onClick={() => setLate(true)}>
          Already left? Approve with the actual time
        </button>
      )}
      {late && (
        <ActualTimeForm
          label="Time Out (IST)"
          min={request.createdAt}
          help="When they actually left. It can't be before the request was sent."
          submitLabel="Approve"
          pendingLabel="Approving…"
          pending={approve.isPending}
          onSubmit={(timeOut) => approve.mutate({ id: request.id, timeOut })}
          onCancel={() => setLate(false)}
        />
      )}
      <ErrorMessage error={approve.error || reject.error} className="mt-3" />
    </div>
  )
}

const byId = (item) => item.id

function PermissionRequests({ now }) {
  const { data, error } = usePendingRequests()
  const rows = usePresence(data?.items, byId)
  if (error) return <ErrorMessage error={error} className="mb-6" />
  if (rows.length === 0) return null
  const waiting = rows.filter((row) => !row.leaving).length

  return (
    <section aria-labelledby="requests-heading" className="mb-8">
      <h2 id="requests-heading" className="mb-3 text-lg font-semibold">
        Waiting for permission {waiting > 0 && <Badge tone="amber">{waiting}</Badge>}
      </h2>
      <ul className="grid gap-3 md:grid-cols-2">
        {rows.map(({ key, item, leaving }) => (
          <AnimatedItem key={key} leaving={leaving}><RequestRow request={item} now={now} /></AnimatedItem>
        ))}
      </ul>
    </section>
  )
}

function Stat({ label, value, tone = 'text-slate-900' }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className={`text-2xl font-semibold tabular-nums ${tone}`}>{value ?? '–'}</dd>
    </div>
  )
}

function TodayStrip() {
  const { data: today } = useToday()
  const { data: counts } = useCounts(true)
  return (
    <dl className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Today">
      <Stat label="Outings today" value={today?.outings} />
      <Stat label="Back" value={today?.returned} />
      <Stat label="Out now" value={counts?.outNow} tone="text-teal-800" />
      <Stat label="Over limit today" value={today?.overLimit} tone={today?.overLimit ? 'text-rose-700' : undefined} />
    </dl>
  )
}

function OutRow({ movement, limit, now }) {
  const markReturned = useAdminReturn()
  const tone = minutesTone(minutesSince(movement.timeOut, now), limit)
  const [marking, setMarking] = useState(false)

  return (
    <div className={`rounded-xl border p-4 shadow-sm transition-colors duration-300 ${ROW_TONES[tone]}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-semibold">
            {movement.staffName}
            {tone === 'red' && <Badge tone="red">Over limit</Badge>}
          </p>
          <p className="truncate text-sm text-slate-700">{purposeAndPlace(movement)}</p>
          <p className="text-[13px] text-slate-600">
            Out at {formatTime(movement.timeOut)}
            {movement.expectedReturnAt && <> · back by {formatTime(movement.expectedReturnAt)}</>}
            {' · '}permission by {movement.permissionByName}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <LiveMinutes since={movement.timeOut} limit={limit} />
          {!marking && (
            <button type="button" className="btn-primary px-3 py-1.5" onClick={() => setMarking(true)}>Mark returned</button>
          )}
        </div>
      </div>
      {marking && (
        <ActualTimeForm
          label="Time In (IST)"
          min={movement.timeOut}
          help="Change this if they came back earlier. It must be after the Time Out."
          submitLabel="Save Time In"
          pendingLabel="Saving…"
          pending={markReturned.isPending}
          onSubmit={(timeIn) => markReturned.mutate({ id: movement.id, timeIn })}
          onCancel={() => setMarking(false)}
        />
      )}
      <ErrorMessage error={markReturned.error} className="mt-3" />
    </div>
  )
}

// Time Outs the staff took back themselves today; admin voids are left out.
function CancelledToday() {
  const { data, error } = useCancelledToday()
  const items = data?.items ?? []
  if (error) return <ErrorMessage error={error} className="mt-8" />
  if (items.length === 0) return null

  return (
    <section aria-labelledby="cancelled-heading" className="mt-8">
      <h2 id="cancelled-heading" className="mb-3 text-lg font-semibold">
        Cancelled by staff today <Badge>{items.length}</Badge>
      </h2>
      <ul className="space-y-2">
        {items.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm transition-opacity duration-150 starting:opacity-0">
            <span>
              <span className="font-semibold">{m.staffName}</span>
              <span className="text-slate-600"> · {purposeAndPlace(m)}</span>
            </span>
            <span className="text-slate-500">
              Out {formatTime(m.timeOut)} · cancelled {formatTime(m.voidedAt)} · permission by {m.permissionByName}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function Dashboard() {
  const { data, isPending, error, dataUpdatedAt } = useActiveMovements()
  const now = useNow()
  const outRows = usePresence(data?.items, byId)

  return (
    <div>
      <PermissionRequests now={now} />
      <TodayStrip />
      <PageHeader title="Out right now">
        {data && <span className="text-sm text-slate-500">Updated {formatTime(new Date(dataUpdatedAt).toISOString())} · refreshes every 30 s</span>}
      </PageHeader>
      {isPending ? (
        <Loading lines={4} />
      ) : error ? (
        <ErrorMessage error={error} />
      ) : outRows.length === 0 ? (
        <EmptyState title="Everyone is in the office">No one has an open movement right now.</EmptyState>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {outRows.map(({ key, item, leaving }) => (
            <AnimatedItem key={key} leaving={leaving}><OutRow movement={item} limit={data.timeLimitMin} now={now} /></AnimatedItem>
          ))}
        </ul>
      )}
      <CancelledToday />
    </div>
  )
}
