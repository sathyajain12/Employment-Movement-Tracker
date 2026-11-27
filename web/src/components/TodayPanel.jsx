import { useMyDay } from '../api/hooks.js'
import { purposeAndPlace } from '../lib/format.js'
import { formatDuration, formatTime } from '../lib/time.js'
import { ErrorMessage, Skeleton } from './Feedback.jsx'
import { StatusPill } from './StatusPill.jsx'

function TodayItem({ item }) {
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm font-medium text-slate-900">{purposeAndPlace(item)}</p>
        <StatusPill status={item.status} />
      </div>
      <p className="mt-1 text-[13px] text-slate-600 tabular-nums">
        {item.timeOut ? (
          <>
            {/* "now" only while actually out; a cancelled entry has no Time In. */}
            {formatTime(item.timeOut)} – {item.timeIn ? formatTime(item.timeIn) : item.status === 'out' ? 'now' : '—'}
            {item.minutesAway !== null && <> · {formatDuration(item.minutesAway)}</>}
          </>
        ) : (
          <>Asked at {formatTime(item.at)}{item.decisionNote && <> · “{item.decisionNote}”</>}</>
        )}
      </p>
    </li>
  )
}

// Today's movements and this month's totals, beside (or below) the main card.
export function TodayPanel() {
  const { data, isPending, error } = useMyDay()

  return (
    <aside className="card" aria-labelledby="today-heading">
      <h2 id="today-heading" className="text-lg font-semibold text-slate-900">Today</h2>
      {isPending ? (
        <Skeleton lines={3} className="mt-4" />
      ) : error ? (
        <ErrorMessage error={error} className="mt-4" />
      ) : (
        <>
          {data.items.length === 0 ? (
            <div className="mt-4 rounded-lg bg-slate-50 px-4 py-6 text-center">
              <p className="font-medium text-slate-800">Nothing yet today</p>
              <p className="mt-1 text-[13px] text-slate-600">When you step out, your outings will show up here.</p>
            </div>
          ) : (
            <ul className="mt-1 divide-y divide-slate-200">
              {data.items.map((item) => <TodayItem key={item.key} item={item} />)}
            </ul>
          )}
          <p className="mt-4 border-t border-slate-200 pt-3 text-[13px] text-slate-700">
            This month: <span className="font-semibold">{data.month.outings} {data.month.outings === 1 ? 'outing' : 'outings'}</span>
            {' · '}total <span className="font-semibold">{formatDuration(data.month.totalMinutes)}</span>
          </p>
        </>
      )}
    </aside>
  )
}
