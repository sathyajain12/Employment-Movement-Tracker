import { useEffect, useRef, useState } from 'react'
import { useAddEntry, useAdmins, useStaffList } from '../api/hooks.js'
import { fromIstInput, toIstInput } from '../lib/time.js'
import { ErrorMessage, Skeleton } from './Feedback.jsx'

const initialForm = () => ({
  staffId: '',
  timeOut: toIstInput(new Date().toISOString()),
  timeIn: '',
  purpose: '',
  place: '',
  permissionBy: '',
  remarks: '',
  reason: ''
})

// Lets an admin record an outing that never went through the app: a past one (with a Time In)
// or one still going on (Time In left empty, so the person shows as out).
export function AddEntryDrawer({ onClose }) {
  const dialogRef = useRef(null)
  const staff = useStaffList()
  const admins = useAdmins()
  const addEntry = useAddEntry()
  const [form, setForm] = useState(initialForm)
  const [problem, setProblem] = useState(null)

  // Same as MovementDrawer: no cleanup, because unmounting closes the dialog.
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog.open) dialog.showModal()
  }, [])

  const people = (staff.data?.items ?? []).filter((p) => p.id !== null && p.active)
  const approvers = admins.data?.items ?? []
  const permissionBy = form.permissionBy || String(approvers[0]?.id ?? '')
  const set = (field) => (e) => {
    setProblem(null)
    setForm({ ...form, [field]: e.target.value })
  }

  const submit = (e) => {
    e.preventDefault()
    if (!form.staffId) return setProblem('Choose the staff member.')
    if (!form.timeOut) return setProblem('Enter the full Time Out date and time.')
    if (!form.purpose.trim()) return setProblem('Enter the purpose.')
    if (!permissionBy) return setProblem('Choose who gave permission.')
    addEntry.mutate({
      staffId: Number(form.staffId),
      timeOut: fromIstInput(form.timeOut),
      timeIn: form.timeIn ? fromIstInput(form.timeIn) : undefined,
      purpose: form.purpose.trim(),
      place: form.place,
      permissionBy: Number(permissionBy),
      remarks: form.remarks,
      reason: form.reason || undefined
    }, { onSuccess: () => dialogRef.current?.close() })
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="add-entry-title"
      className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-xl overflow-y-auto bg-white p-0 shadow-2xl backdrop:bg-slate-900/40"
    >
      <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
        <div>
          <h2 id="add-entry-title" className="text-lg font-semibold">Add an entry</h2>
          <p className="text-sm text-slate-500">For an outing that was not recorded in the app</p>
        </div>
        <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => dialogRef.current.close()}>Close</button>
      </div>

      {staff.isPending || admins.isPending ? (
        <Skeleton lines={6} className="px-5 py-5" />
      ) : (
        <form onSubmit={submit} noValidate className="space-y-3 px-5 py-5">
          <div>
            <label htmlFor="a-staff" className="label">Staff member <span className="text-rose-700" aria-hidden="true">*</span></label>
            <select id="a-staff" className="input" required value={form.staffId} onChange={set('staffId')} autoFocus>
              <option value="">Choose…</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="a-out" className="label">Time Out (IST) <span className="text-rose-700" aria-hidden="true">*</span></label>
              <input id="a-out" type="datetime-local" className="input" required value={form.timeOut} onChange={set('timeOut')} />
            </div>
            <div>
              <label htmlFor="a-in" className="label">Time In (IST)</label>
              <input id="a-in" type="datetime-local" className="input" value={form.timeIn} onChange={set('timeIn')} />
            </div>
          </div>
          <p className="text-[13px] text-slate-600">Leave Time In empty if they are still out; they will then show under Out now.</p>
          <div>
            <label htmlFor="a-purpose" className="label">Purpose <span className="text-rose-700" aria-hidden="true">*</span></label>
            <input id="a-purpose" className="input" required maxLength={200} value={form.purpose} onChange={set('purpose')} />
          </div>
          <div>
            <label htmlFor="a-place" className="label">Place of visit <span className="font-normal text-slate-600">(optional)</span></label>
            <input id="a-place" className="input" maxLength={120} value={form.place} onChange={set('place')} />
          </div>
          <div>
            <label htmlFor="a-approver" className="label">Permission granted by</label>
            <select id="a-approver" className="input" value={permissionBy} onChange={set('permissionBy')}>
              {approvers.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="a-remarks" className="label">Remarks <span className="font-normal text-slate-600">(optional)</span></label>
            <textarea id="a-remarks" className="input" rows={2} maxLength={300} value={form.remarks} onChange={set('remarks')} />
          </div>
          <div>
            <label htmlFor="a-reason" className="label">Why it is being added <span className="font-normal text-slate-600">(optional)</span></label>
            <input id="a-reason" className="input" maxLength={300} value={form.reason} onChange={set('reason')}
              placeholder="e.g. Went out before the app was in use" />
          </div>
          {problem && <p role="alert" className="text-sm font-medium text-rose-700">{problem}</p>}
          <ErrorMessage error={addEntry.error || staff.error || admins.error} />
          <button type="submit" className="btn-primary" disabled={addEntry.isPending}>
            {addEntry.isPending ? 'Adding…' : 'Add entry'}
          </button>
        </form>
      )}
    </dialog>
  )
}
