import { useEffect, useState, useSyncExternalStore } from 'react'
import { usePresence } from '../lib/usePresence.js'
import { AnimatedItem } from './AnimatedItem.jsx'
import { SampleFrame } from './AppPreview.jsx'
import { Badge } from './Badge.jsx'

// Sample people and the scene, one frame at a time. Each frame is shown for `ms` before the
// next; after the last one the scene starts again. Lists are module constants, so the same
// array is reused between frames and usePresence can tell which rows came and went.
const RAVI = { id: 'ravi', name: 'Ravi Kumar', purpose: 'Post office · Speed post', since: '10:02 AM' }
const ASHA = { id: 'asha', name: 'Asha Rao', category: 'Bank', purpose: 'Bank · Cheque deposit', place: 'SBI, Main Road', back: 'back in 30 min' }

const NONE = []
const ASKING = [ASHA]
const RAVI_OUT = [RAVI]
const BOTH_OUT = [RAVI, { ...ASHA, since: '10:14 AM' }]
const ASHA_OUT = [BOTH_OUT[1]]

const FRAMES = [
  { ms: 1400, requests: NONE, out: RAVI_OUT, minutes: { ravi: 12 }, outings: 2, back: 1 },
  { ms: 2400, requests: ASKING, out: RAVI_OUT, minutes: { ravi: 12 }, outings: 2, back: 1 },
  { ms: 700, requests: ASKING, out: RAVI_OUT, minutes: { ravi: 12 }, outings: 2, back: 1, pressed: 'approve' },
  { ms: 2800, requests: NONE, out: BOTH_OUT, minutes: { ravi: 12, asha: 0 }, outings: 3, back: 1 },
  { ms: 700, requests: NONE, out: BOTH_OUT, minutes: { ravi: 15, asha: 3 }, outings: 3, back: 1, pressed: 'return' },
  { ms: 3400, requests: NONE, out: ASHA_OUT, minutes: { asha: 3 }, outings: 3, back: 2 }
]
// With reduced motion, a single frame that still shows what the dashboard is for.
const STILL_FRAME = 1

const byId = (row) => row.id

function subscribeVisibility(onChange) {
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

// Steps through FRAMES on a timer, pausing while the tab is hidden.
function useScene() {
  const [reduced] = useState(prefersReducedMotion)
  const [index, setIndex] = useState(reduced ? STILL_FRAME : 0)
  const [cycle, setCycle] = useState(0)
  const visible = useSyncExternalStore(subscribeVisibility, () => document.visibilityState === 'visible')

  useEffect(() => {
    if (reduced || !visible) return
    const timer = setTimeout(() => {
      if (index === FRAMES.length - 1) {
        setIndex(0)
        setCycle((c) => c + 1)
      } else {
        setIndex(index + 1)
      }
    }, FRAMES[index].ms)
    return () => clearTimeout(timer)
  }, [index, reduced, visible])

  return { frame: FRAMES[index], cycle }
}

// Looks like a button; the matching press state shows the admin "clicking" it.
function FakeButton({ kind, pressed, children }) {
  const base = kind === 'primary' ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 bg-white text-slate-800'
  return (
    <span className={`inline-flex min-h-9 items-center rounded-lg border px-3 text-[13px] font-semibold transition-all duration-150 ${base} ${
      pressed ? 'scale-95 ring-2 ring-teal-700 ring-offset-2 brightness-90' : ''}`}>
      {children}
    </span>
  )
}

function Stat({ label, value, tone = 'text-slate-900' }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
      <p className="text-[11px] font-medium text-slate-600">{label}</p>
      <p className={`text-xl font-semibold tabular-nums transition-colors duration-300 ${tone}`}>{value}</p>
    </div>
  )
}

function Scene({ frame }) {
  const requests = usePresence(frame.requests, byId)
  const out = usePresence(frame.out, byId)
  const waiting = frame.requests.length

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-base font-semibold text-slate-900">Out right now</p>
        <span className="relative inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-700">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
          {waiting > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white transition-opacity duration-150 starting:opacity-0">
              {waiting}
            </span>
          )}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="Outings today" value={frame.outings} />
        <Stat label="Back" value={frame.back} />
        <Stat label="Out now" value={frame.out.length} tone="text-teal-800" />
      </div>

      {requests.length > 0 && (
        <ul className="space-y-2">
          {requests.map(({ key, item, leaving }) => (
            <AnimatedItem key={key} leaving={leaving}>
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  {item.name} <Badge>{item.category}</Badge>
                </p>
                <p className="text-[13px] text-slate-800">{item.purpose} / {item.place}</p>
                <p className="text-[12px] text-slate-700">Asked just now · {item.back}</p>
                <div className="mt-2 flex gap-2">
                  <FakeButton kind="primary" pressed={frame.pressed === 'approve'}>Approve</FakeButton>
                  <FakeButton>Reject</FakeButton>
                </div>
              </div>
            </AnimatedItem>
          ))}
        </ul>
      )}

      <ul className="space-y-2">
        {out.map(({ key, item, leaving }) => (
          <AnimatedItem key={key} leaving={leaving}>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                <p className="truncate text-[13px] text-slate-700">{item.purpose}</p>
                <p className="text-[12px] text-slate-600">Out at {item.since}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-semibold text-teal-800 tabular-nums">{frame.minutes[item.id] ?? 0} min</span>
                <FakeButton kind="primary" pressed={frame.pressed === 'return' && item.id === 'ravi'}>Mark returned</FakeButton>
              </div>
            </div>
          </AnimatedItem>
        ))}
      </ul>
    </div>
  )
}

// An animated sample of the admin dashboard: a request arrives, is approved, the person
// shows as out, and someone else is marked returned. Then it starts again.
export function AdminPreview() {
  const { frame, cycle } = useScene()
  return (
    <SampleFrame caption="Animated example of the admin dashboard with sample data. Not live.">
      {/* Fixed height (the tallest frame), so the panel around it never shifts as rows come and go. */}
      <div className="h-[24.5rem] overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
        {/* A fresh Scene per cycle, so the restart fades in instead of rows jumping back. */}
        <div key={cycle} className="transition-opacity duration-300 starting:opacity-0">
          <Scene frame={frame} />
        </div>
      </div>
    </SampleFrame>
  )
}
