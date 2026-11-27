import { Link } from 'react-router'
import { formatDuration, minutesSince } from '../lib/time.js'
import { useNow } from '../lib/useNow.js'

const CHIPS = {
  PENDING: { tone: 'bg-amber-50 text-amber-900 ring-amber-400', dot: 'bg-amber-500', label: () => 'Waiting' },
  OUT: { tone: 'bg-teal-50 text-teal-900 ring-teal-500', dot: 'bg-teal-700', label: (me, now) => `Out · ${formatDuration(minutesSince(me.openMovement.timeOut, now))}` },
  RETURNED: { tone: 'bg-slate-100 text-slate-800 ring-slate-300', dot: 'bg-slate-500', label: () => 'Back' },
  REJECTED: { tone: 'bg-rose-50 text-rose-900 ring-rose-400', dot: 'bg-rose-600', label: () => 'Not approved' }
}

// The person's own status in the header, on every page; links to Home.
export function StatusChip({ me }) {
  const now = useNow()
  const chip = CHIPS[me.state]
  if (!chip) return null
  return (
    <Link
      to="/home"
      className={`inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-[13px] font-semibold whitespace-nowrap ring-1 ring-inset transition-colors duration-150 ${chip.tone}`}
    >
      <span className={`h-2 w-2 rounded-full ${chip.dot}`} aria-hidden="true" />
      <span className="sr-only">Your status: </span>
      {chip.label(me, now)}
    </Link>
  )
}
