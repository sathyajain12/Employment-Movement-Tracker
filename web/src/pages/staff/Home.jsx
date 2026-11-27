import { useEffect, useRef, useState } from 'react'
import { useCancelMovement, useEditDetails, useMe, useRecordReturn, useWithdrawRequest } from '../../api/hooks.js'
import { ElapsedTimer } from '../../components/ElapsedTimer.jsx'
import { ErrorMessage } from '../../components/Feedback.jsx'
import { ProgressTracker } from '../../components/ProgressTracker.jsx'
import { DetailList, Spinner, StatusCard, StickyAction } from '../../components/StatusCard.jsx'
import { TodayPanel } from '../../components/TodayPanel.jsx'
import { categoryLabel } from '../../lib/format.js'
import { useStored } from '../../lib/storage.js'
import { trackerSteps } from '../../lib/tracker.js'
import { formatDuration, formatRelative, formatTime } from '../../lib/time.js'
import { enablePush } from '../../lib/push.js'
import { showNotification } from '../../lib/useAdminAlerts.js'
import { useNow } from '../../lib/useNow.js'
import { RequestForm } from './RequestForm.jsx'

const notificationsSupported = () => typeof Notification !== 'undefined'

// Read out by screen readers when the home screen changes state.
const STATE_ANNOUNCEMENTS = {
  IDLE: '',
  PENDING: 'Request sent. Waiting for approval.',
  OUT: 'You are out. Time Out recorded.',
  RETURNED: 'Time In recorded. You are back.',
  REJECTED: 'Your request was not approved.'
}

function categoryAndPurpose(item) {
  const label = categoryLabel(item)
  return label && label !== item.purpose ? `${label} · ${item.purpose}` : item.purpose
}

function expectedLabel(iso) {
  return iso ? `by ${formatTime(iso)}` : null
}

function EditDetails({ movement, onDone }) {
  const edit = useEditDetails()
  const [purpose, setPurpose] = useState(movement.purpose)
  const [place, setPlace] = useState(movement.place ?? '')

  const submit = (e) => {
    e.preventDefault()
    edit.mutate({ id: movement.id, purpose, place }, { onSuccess: onDone })
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-3 border-t border-slate-200 pt-4">
      <div>
        <label htmlFor="edit-purpose" className="label">Purpose</label>
        <input id="edit-purpose" className="input" required maxLength={100} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
      </div>
      <div>
        <label htmlFor="edit-place" className="label">Place of visit</label>
        <input id="edit-place" className="input" maxLength={120} value={place} onChange={(e) => setPlace(e.target.value)} />
      </div>
      <ErrorMessage error={edit.error} />
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={edit.isPending || !purpose.trim()}>
          {edit.isPending ? 'Saving…' : 'Save details'}
        </button>
        <button type="button" className="btn-secondary" onClick={onDone}>Cancel</button>
      </div>
    </form>
  )
}

function PendingCard({ request }) {
  const withdraw = useWithdrawRequest()
  const now = useNow()
  const [permission, setPermission] = useState(() => (notificationsSupported() ? Notification.permission : 'unsupported'))

  const cancel = () => {
    if (!window.confirm('Cancel this request? The admin will no longer see it.')) return
    withdraw.mutate(request.id)
  }

  return (
    <StatusCard title="Waiting for approval" status="pending">
      <p className="mt-2 flex items-center gap-2 text-sm text-slate-700">
        <span className="h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden="true" />
        Sent {formatTime(request.createdAt)} · {formatRelative(request.createdAt, now)}
      </p>
      <DetailList rows={[
        ['Purpose', categoryAndPurpose(request)],
        ['Place', request.place],
        ['Expected return', request.expectedMinutes ? `${formatDuration(request.expectedMinutes)} after approval` : expectedLabel(request.expectedReturnAt)]
      ]} />
      <p className="mt-4 text-[13px] text-slate-600">This screen updates by itself when the admin answers.</p>
      {permission === 'default' && (
        <button type="button" className="mt-2 min-h-11 text-sm font-medium text-teal-800 underline"
          onClick={async () => { await enablePush(); setPermission(Notification.permission) }}>
          Notify me when it’s answered
        </button>
      )}
      <ErrorMessage error={withdraw.error} className="mt-4" />
      <StickyAction>
        <button type="button" className="btn-secondary btn-big" onClick={cancel} disabled={withdraw.isPending}>
          {withdraw.isPending ? 'Cancelling…' : 'Cancel request'}
        </button>
      </StickyAction>
    </StatusCard>
  )
}

// Shown only for a few minutes after Time Out, while the owner can still take it back.
function CancelTimeOut({ movement }) {
  const cancel = useCancelMovement()
  const now = useNow(5_000)
  if (!movement.canCancel || now >= Date.parse(movement.cancelUntil)) return null

  const confirmCancel = () => {
    if (!window.confirm('Cancel this Time Out? Use this only if you did not actually go out.')) return
    cancel.mutate({ id: movement.id })
  }

  return (
    <>
      <ErrorMessage error={cancel.error} className="mt-3" />
      <button type="button" className="mt-1 min-h-11 w-full text-center text-sm text-rose-700 underline" onClick={confirmCancel} disabled={cancel.isPending}>
        Cancel — I didn’t go out (until {formatTime(movement.cancelUntil)})
      </button>
    </>
  )
}

// Staff see their outing read-only: the admin records their Time In ("Mark returned").
// Admins out on their own entry record their own return here.
function OutCard({ movement, limit, isAdmin }) {
  const recordReturn = useRecordReturn()
  const [editing, setEditing] = useState(false)

  // The card switches to "You're back" with the time away, so no extra message is needed.
  const imBack = () => recordReturn.mutate(movement.id)

  if (!movement.canReturn) {
    return (
      <StatusCard title="Time In missing" status="out">
        <p className="mt-3 text-sm text-slate-700">Time Out was recorded at {formatTime(movement.timeOut)}.</p>
        <DetailList rows={[['Purpose', categoryAndPurpose(movement)], ['Place', movement.place]]} />
        <p role="status" className="mt-6 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          This entry was closed at the end of the day without a Time In. Ask the office admin to correct it before you step out again.
        </p>
      </StatusCard>
    )
  }

  return (
    <StatusCard title="You are out" status="out">
      <div className="my-6">
        <ElapsedTimer since={movement.timeOut} limit={limit} expectedReturnAt={movement.expectedReturnAt} />
      </div>
      <DetailList rows={[
        ['Purpose', categoryAndPurpose(movement)],
        ['Place', movement.place],
        ['Expected return', expectedLabel(movement.expectedReturnAt)],
        ['Permission by', movement.permissionByName]
      ]} />
      {!isAdmin ? (
        <p role="status" className="mt-6 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2.5 text-sm text-teal-950">
          When you are back, report to the office. CoE will record your Time In.
        </p>
      ) : (
        <AdminOwnReturn movement={movement} recordReturn={recordReturn} imBack={imBack} editing={editing} setEditing={setEditing} />
      )}
    </StatusCard>
  )
}

function AdminOwnReturn({ movement, recordReturn, imBack, editing, setEditing }) {
  return (
    <>
      <ErrorMessage error={recordReturn.error} className="mt-4" />
      <StickyAction>
        <button type="button" className="btn-primary btn-big disabled:cursor-wait disabled:opacity-100" onClick={imBack} disabled={recordReturn.isPending} aria-busy={recordReturn.isPending}>
          {recordReturn.isPending && <Spinner />}
          {recordReturn.isPending ? 'Recording…' : 'I’m back'}
        </button>
      </StickyAction>
      {!editing && (
        <button type="button" className="mt-3 min-h-11 w-full text-center text-sm text-teal-800 underline" onClick={() => setEditing(true)}>
          Edit details
        </button>
      )}
      {editing && <EditDetails movement={movement} onDone={() => setEditing(false)} />}
      <CancelTimeOut movement={movement} />
    </>
  )
}

function ReturnedCard({ movement, onNew }) {
  return (
    <StatusCard title="You’re back" status="returned">
      <p className="mt-3 text-sm text-slate-700">
        Away {formatDuration(movement.minutesAway)} · {formatTime(movement.timeOut)} – {formatTime(movement.timeIn)}
      </p>
      <DetailList rows={[['Purpose', categoryAndPurpose(movement)], ['Place', movement.place]]} />
      <StickyAction>
        <button type="button" className="btn-primary btn-big" onClick={onNew}>New request</button>
      </StickyAction>
    </StatusCard>
  )
}

function RejectedCard({ request, onNew }) {
  return (
    <StatusCard title="Request not approved" status="rejected">
      <p className="mt-3 text-sm text-slate-700">
        {request.decidedByName} did not approve your request at {formatTime(request.decidedAt)}.
      </p>
      {request.decisionNote && (
        <blockquote className="mt-3 rounded-lg border-l-4 border-rose-600 bg-rose-50 px-3 py-2 text-sm text-rose-950">
          “{request.decisionNote}”
        </blockquote>
      )}
      <DetailList rows={[['Purpose', categoryAndPurpose(request)], ['Place', request.place]]} />
      <StickyAction>
        <button type="button" className="btn-primary btn-big" onClick={onNew}>New request</button>
      </StickyAction>
    </StatusCard>
  )
}

// The tracker and header chip show the answer on screen. On top of that, when the admin
// answers: a short vibration on phones, and a browser notification if the tab is hidden.
function useAnswerAlerts(me) {
  const previous = useRef(me.state)

  useEffect(() => {
    const before = previous.current
    previous.current = me.state
    if (before !== 'PENDING' || me.state === 'PENDING') return

    let message
    if (me.state === 'OUT') message = `Approved by ${me.openMovement.permissionByName}. Your Time Out started at ${formatTime(me.openMovement.timeOut)}.`
    else if (me.state === 'REJECTED') message = `Your request was not approved${me.request.decisionNote ? `: “${me.request.decisionNote}”` : '.'}`
    else return // withdrawn by the person themselves, or closed at end of day

    // Two short pulses for approved, one longer for not approved. Ignored where unsupported.
    navigator.vibrate?.(me.state === 'OUT' ? [120, 80, 120] : [300])
    if (document.visibilityState !== 'visible') {
      showNotification(me.state === 'OUT' ? 'Request approved' : 'Request not approved', { body: message, tag: 'request-answer' })
    }
  }, [me])
}

export default function StaffHome() {
  const { data: me } = useMe()
  // "New request" hides the returned/rejected card; remembered per entry so it stays hidden.
  const [dismissed, setDismissed] = useStored('home.dismissed')
  useAnswerAlerts(me)

  const doneKey = me.state === 'RETURNED' ? `m${me.recentReturn.id}` : me.state === 'REJECTED' ? `r${me.request.id}` : null
  const state = doneKey && dismissed === doneKey ? 'IDLE' : me.state
  const onNew = () => setDismissed(doneKey)

  let card
  if (state === 'OUT') card = <OutCard key={me.openMovement.id} movement={me.openMovement} limit={me.timeLimitMin} isAdmin={me.isAdmin} />
  else if (state === 'PENDING') card = <PendingCard request={me.request} />
  else if (state === 'RETURNED') card = <ReturnedCard movement={me.recentReturn} onNew={onNew} />
  else if (state === 'REJECTED') card = <RejectedCard request={me.request} onNew={onNew} />
  else {
    // After a rejection, start again from what was asked.
    const initial = me.request?.status === 'rejected' ? me.request : null
    card = <RequestForm key={initial?.id ?? 'new'} isAdmin={me.isAdmin} initial={initial} />
  }

  return (
    // Bottom padding leaves room for the sticky action bar on phones.
    <div className="mx-auto grid max-w-5xl gap-6 pb-28 sm:pb-0 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div>
        <p className="sr-only" aria-live="polite">{STATE_ANNOUNCEMENTS[state]}</p>
        {state !== 'IDLE' && <ProgressTracker steps={trackerSteps({ ...me, state })} />}
        {/* Keyed by state so each new card fades in once; nothing else moves. */}
        <div key={state} className="transition-opacity duration-150 ease-out starting:opacity-0">{card}</div>
      </div>
      <TodayPanel />
    </div>
  )
}
