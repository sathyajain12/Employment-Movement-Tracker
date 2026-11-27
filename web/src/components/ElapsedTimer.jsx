import { minutesTone } from '../lib/format.js'
import { formatDuration, formatTime, minutesSince } from '../lib/time.js'
import { useNow } from '../lib/useNow.js'

const TONE_CLASSES = { ok: 'text-teal-800', amber: 'text-amber-800', red: 'text-rose-700' }

// "Out since 10:12 AM · 24 min", plus an amber "Overdue by X min" once the expected return has passed.
export function ElapsedTimer({ since, limit, expectedReturnAt }) {
  const now = useNow()
  const minutes = minutesSince(since, now)
  const overdueBy = expectedReturnAt ? minutesSince(expectedReturnAt, now) : 0
  const overdue = expectedReturnAt && now > Date.parse(expectedReturnAt)

  return (
    <div className="text-center">
      <p className="text-sm font-medium text-slate-600">Out since {formatTime(since)}</p>
      <p className={`mt-1 text-5xl font-semibold tabular-nums transition-colors duration-300 ${TONE_CLASSES[minutesTone(minutes, limit)]}`}>
        {formatDuration(minutes)}
      </p>
      {overdue && (
        <p className="mt-3 inline-flex transition-opacity duration-300 starting:opacity-0 items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900 ring-1 ring-amber-400">
          <span aria-hidden="true">⚠</span> Overdue by {formatDuration(Math.max(1, overdueBy))}
        </p>
      )}
    </div>
  )
}
