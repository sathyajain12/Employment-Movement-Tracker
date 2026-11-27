import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client.js'
import { useCancelledToday, usePendingRequests } from '../api/hooks.js'
import { purposeAndPlace } from '../lib/format.js'
import { useStored } from '../lib/storage.js'
import { formatRelative, formatTime } from '../lib/time.js'
import { testAlert } from '../lib/useAdminAlerts.js'
import { useDropdown } from '../lib/useDropdown.js'
import { useNow } from '../lib/useNow.js'

// Requests waiting for an answer and Time Outs the staff cancelled today, newest first.
function useActivity() {
  const requests = usePendingRequests()
  const cancelled = useCancelledToday()
  return useMemo(() => [
    ...(requests.data?.items ?? []).map((r) => ({
      key: `r${r.id}`, at: r.createdAt, kind: 'request',
      title: `${r.staffName} asks to step out`, detail: purposeAndPlace(r)
    })),
    ...(cancelled.data?.items ?? []).map((m) => ({
      key: `c${m.id}`, at: m.voidedAt, kind: 'cancelled',
      title: `${m.staffName} cancelled their Time Out`, detail: `${purposeAndPlace(m)} · out at ${formatTime(m.timeOut)}`
    }))
  ].sort((a, b) => (a.at < b.at ? 1 : -1)), [requests.data, cancelled.data])
}

const TEST_RESULTS = {
  shown: 'Sent. If no pop-up appeared, check Windows notification settings for your browser.',
  blocked: 'Notifications are blocked for this site. Allow them from the lock icon in the address bar.',
  'not-allowed-yet': 'Click “Enable alerts” in the menu bar first.',
  unsupported: 'This browser does not support desktop notifications.',
  error: 'This browser could not show a notification here.'
}

// Shows a test alert here, and asks the server to push one to every device this person
// registered (phone app included), which proves alerts arrive even with the app closed.
function TestAlert() {
  const [result, setResult] = useState(null)
  const [devices, setDevices] = useState(null)

  const run = async () => {
    setResult(testAlert())
    setDevices(null)
    try {
      setDevices((await api('/push/test', { method: 'POST' })).delivered)
    } catch {
      setDevices(0)
    }
  }

  return (
    <div className="border-t border-slate-200 px-4 py-3">
      <button type="button" className="min-h-11 text-sm font-medium text-teal-800 underline underline-offset-2" onClick={run}>
        Test alert
      </button>
      {result && <p role="status" className="text-[13px] text-slate-700">{TEST_RESULTS[result]}</p>}
      {devices !== null && (
        <p className="mt-1 text-[13px] text-slate-700">
          {devices > 0
            ? `Also pushed to ${devices} registered ${devices === 1 ? 'device' : 'devices'}.`
            : 'No device registered for push yet: use “Enable alerts” in the installed app or browser.'}
        </p>
      )}
    </div>
  )
}

// The admin's activity list. The count is what arrived since the bell was last opened;
// opening it marks everything as seen (stored as the newest server time, so clocks don't matter).
export function AdminBell() {
  const { open, setOpen, toggle, root, button, firstItem, panelId } = useDropdown()
  const items = useActivity()
  const now = useNow()
  const [seen, setSeen] = useStored('bell.seen')
  const unread = items.filter((item) => !seen || item.at > seen).length

  const onToggle = () => {
    if (!open && items.length) setSeen(items[0].at)
    toggle()
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        type="button"
        className="relative flex min-h-11 min-w-11 items-center justify-center rounded-full text-slate-700 transition-colors duration-150 hover:bg-slate-100"
        aria-haspopup="true"
        aria-label={unread ? `Activity, ${unread} new` : 'Activity'}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute top-1 right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white" aria-hidden="true">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div id={panelId} className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white shadow-lg transition-opacity duration-100 starting:opacity-0">
          <p className="border-b border-slate-200 px-4 py-3 text-sm font-semibold text-slate-900">Activity</p>
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-[13px] text-slate-600">Nothing new. Requests and cancellations will appear here.</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto py-1">
              {items.map((item, i) => (
                <li key={item.key}>
                  <Link
                    ref={i === 0 ? firstItem : undefined}
                    to="/admin"
                    onClick={() => setOpen(false)}
                    className="flex gap-3 px-4 py-3 transition-colors duration-150 hover:bg-slate-50 focus:bg-slate-50"
                  >
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.kind === 'request' ? 'bg-amber-500' : 'bg-slate-500'}`} aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-slate-900">{item.title}</span>
                      <span className="block truncate text-[13px] text-slate-600">{item.detail}</span>
                      <span className="block text-[13px] text-slate-600">
                        {item.kind === 'request' ? 'Waiting · ' : ''}{formatRelative(item.at, now)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <TestAlert />
        </div>
      )}
    </div>
  )
}
