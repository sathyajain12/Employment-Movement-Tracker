import { formatTime } from '../lib/time.js'

// done: finished, with its time · current: happening now · failed: rejected · todo: not yet
const DOT = {
  done: 'border-teal-700 bg-teal-700 text-white',
  current: 'border-teal-700 bg-white text-teal-800',
  failed: 'border-rose-700 bg-rose-700 text-white',
  todo: 'border-slate-300 bg-white text-slate-500'
}
const LABEL = { done: 'text-slate-900', current: 'text-teal-800', failed: 'text-rose-800', todo: 'text-slate-600' }
const SR = { done: 'completed', current: 'in progress', failed: 'not approved', todo: 'not started' }
const MARK = { done: '✓', failed: '✕' }

// Renders the steps from trackerSteps() in lib/tracker.js.
export function ProgressTracker({ steps }) {
  if (!steps) return null
  return (
    <ol aria-label="Request progress" className="mb-4 flex rounded-xl border border-slate-200 bg-white px-2 py-3 shadow-sm">
      {steps.map((step, i) => (
        <li key={step.label} className="relative flex flex-1 flex-col items-center text-center" aria-current={step.status === 'current' ? 'step' : undefined}>
          {/* The connector to the previous step, filled once this step is reached. */}
          {i > 0 && (
            <span
              aria-hidden="true"
              className={`absolute top-3.5 -left-1/2 h-0.5 w-full transition-colors duration-300 ${step.status === 'todo' ? 'bg-slate-200' : 'bg-teal-700'}`}
            />
          )}
          <span className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors duration-300 ${DOT[step.status]}`} aria-hidden="true">
            {MARK[step.status] ?? i + 1}
          </span>
          <span className={`mt-1.5 text-[13px] font-semibold ${LABEL[step.status]}`}>
            {step.label}<span className="sr-only">, {SR[step.status]}</span>
          </span>
          <span className="text-[13px] text-slate-600 tabular-nums">
            {step.time ? formatTime(step.time) : step.note ?? ' '}
          </span>
        </li>
      ))}
    </ol>
  )
}
