import { fromIstInput } from '../lib/time.js'
import { ProgressTracker } from './ProgressTracker.jsx'
import { DetailList, StatusCard } from './StatusCard.jsx'

// A sample morning (IST): asked 10:12, approved 10:14, expected back 10:44.
const at = (hhmm) => fromIstInput(`2026-01-05T${hhmm}`)
const STEPS = [
  { label: 'Requested', status: 'done', time: at('10:12') },
  { label: 'Approved', status: 'done', time: at('10:14') },
  { label: 'Out', status: 'current', time: at('10:14') },
  { label: 'Back', status: 'todo' }
]

// The dashed frame, the "Sample" tag and the caption make it plain the contents are an
// example, not anyone's live status. Contents are hidden from screen readers and keyboard.
export function SampleFrame({ caption, children }) {
  return (
    <figure className="relative w-full max-w-md rounded-2xl border-2 border-dashed border-slate-300 p-5 pt-7">
      <span className="absolute -top-3 left-5 rounded-full bg-slate-700 px-3 py-0.5 text-xs font-semibold tracking-wide text-white uppercase">
        Sample
      </span>
      <div aria-hidden="true" inert className="pointer-events-none opacity-90 select-none">
        {children}
      </div>
      <figcaption className="mt-4 text-center text-[13px] text-slate-600">{caption}</figcaption>
    </figure>
  )
}

// A still picture of the staff screen, built from the real components so it matches the app.
export function AppPreview() {
  return (
    <SampleFrame caption="Example of the staff screen with sample data. Not a live status.">
      <ProgressTracker steps={STEPS} />
      <StatusCard title="You are out" status="out">
        <div className="my-5 text-center">
          <p className="text-sm font-medium text-slate-600">Out since 10:14 AM</p>
          <p className="mt-1 text-5xl font-semibold text-teal-800 tabular-nums">24 min</p>
        </div>
        <DetailList rows={[
          ['Purpose', 'Bank · Cheque deposit'],
          ['Place', 'SBI, Main Road'],
          ['Expected return', 'by 10:44 AM'],
          ['Permission by', 'Office of the CoE']
        ]} />
        <p className="mt-6 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2.5 text-sm text-teal-950">
          When you are back, report to the office. CoE will record your Time In.
        </p>
      </StatusCard>
    </SampleFrame>
  )
}
