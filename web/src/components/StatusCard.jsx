import { useId } from 'react'
import { StatusPill } from './StatusPill.jsx'

// The home screen's main card: a heading, a status pill and the state's content.
export function StatusCard({ title, status, children }) {
  const headingId = useId()
  return (
    <section className="card" aria-labelledby={headingId}>
      <div className="flex items-start justify-between gap-3">
        <h1 id={headingId} className="text-xl font-semibold text-slate-900">{title}</h1>
        {status && <StatusPill status={status} />}
      </div>
      {children}
    </section>
  )
}

// Label/value rows for purpose, place, expected return ...
export function DetailList({ rows }) {
  return (
    <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
      {rows.filter(([, value]) => value !== undefined).map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-slate-600">{label}</dt>
          <dd className="font-medium text-slate-900">{value || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

// On phones the main action sits in a bar at the bottom of the screen, clear of the home
// indicator; from the sm breakpoint up it sits in the card as usual.
export function StickyAction({ children }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:z-auto sm:mt-6 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
      {children}
    </div>
  )
}

export function Spinner() {
  return <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
}
