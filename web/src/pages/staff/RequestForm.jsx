import { useRef, useState } from 'react'
import { useAdmins, useRecentPlaces, useRequestPermission, useTimeOut } from '../../api/hooks.js'
import { ChipGroup } from '../../components/ChipGroup.jsx'
import { ErrorMessage, Skeleton } from '../../components/Feedback.jsx'
import { Spinner, StatusCard, StickyAction } from '../../components/StatusCard.jsx'
import { istClockToIso } from '../../lib/time.js'

const PURPOSE_MAX = 100
const OTHER_MAX = 60

const CATEGORIES = ['Bank', 'Medical', 'Personal', 'Other']
const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: c }))

const RETURN_OPTIONS = [
  { value: '15', label: '15 min' },
  { value: '30', label: '30 min' },
  { value: '60', label: '1 hr' },
  { value: 'custom', label: 'Custom' }
]

function FieldError({ id, message }) {
  if (!message) return null
  return <p id={id} className="mt-1.5 text-[13px] font-medium text-rose-700">{message}</p>
}

// An admin stepping out records their own Time Out and names who allowed it.
function ApproverSelect({ value, onChange }) {
  const admins = useAdmins()
  const adminList = admins.data?.items ?? []
  return (
    <div>
      <label htmlFor="out-approver" className="label">Permission granted by</label>
      {admins.isPending ? (
        <Skeleton lines={1} />
      ) : (
        <select id="out-approver" className="input" value={value} onChange={(e) => onChange(e.target.value)}>
          {adminList.map((admin) => <option key={admin.id} value={admin.id}>{admin.name}</option>)}
        </select>
      )}
      <ErrorMessage error={admins.error} className="mt-2" />
    </div>
  )
}

function validate({ category, categoryOther, purpose, expected, customTime }) {
  const errors = {}
  if (category === 'Other' && !categoryOther.trim()) errors.categoryOther = 'Say what “Other” is.'
  if (!purpose.trim()) errors.purpose = 'Enter a purpose, or pick a category above.'
  if (!expected) errors.expected = 'Choose when you expect to be back.'
  else if (expected === 'custom') {
    if (!customTime) errors.customTime = 'Pick the time you expect to be back.'
    else if (Date.parse(istClockToIso(customTime)) <= Date.now()) errors.customTime = 'Pick a time later than now.'
  }
  return errors
}

// Staff ask the admin (the request goes to all admins); an admin records their own Time Out.
export function RequestForm({ isAdmin, initial }) {
  const ask = useRequestPermission()
  const timeOut = useTimeOut()
  const admins = useAdmins()
  const places = useRecentPlaces()
  const action = isAdmin ? timeOut : ask

  // A retired category (e.g. Lunch) from an older request is not carried over.
  const [category, setCategory] = useState(CATEGORIES.includes(initial?.category) ? initial.category : null)
  const [categoryOther, setCategoryOther] = useState(initial?.categoryOther ?? '')
  const [purpose, setPurpose] = useState(initial?.purpose ?? '')
  const [place, setPlace] = useState(initial?.place ?? '')
  const [expected, setExpected] = useState(null)
  const [customTime, setCustomTime] = useState('')
  const [permissionBy, setPermissionBy] = useState(null)
  const [errors, setErrors] = useState({})

  const otherRef = useRef(null)
  const purposeRef = useRef(null)
  const expectedRef = useRef(null)
  const customRef = useRef(null)

  const approver = permissionBy ?? admins.data?.items?.[0]?.id ?? ''

  // Purpose still holds just what a chip or the Other box filled in, so it can follow them.
  const purposeIsFilledIn = !purpose.trim() || CATEGORIES.includes(purpose.trim()) || purpose === categoryOther

  // A chip fills Purpose unless the person has already written something of their own.
  // "Other" asks what it is instead, and that text fills Purpose.
  const pickCategory = (value) => {
    setCategory(value)
    if (purposeIsFilledIn) setPurpose(value === 'Other' ? categoryOther : value)
    setErrors((e) => ({ ...e, purpose: undefined, categoryOther: undefined }))
    if (value === 'Other') setTimeout(() => otherRef.current?.focus(), 0)
  }

  const changeOther = (value) => {
    if (purposeIsFilledIn) setPurpose(value)
    setCategoryOther(value)
    setErrors((e) => ({ ...e, categoryOther: undefined, purpose: undefined }))
  }

  const pickExpected = (value) => {
    setExpected(value)
    setErrors((e) => ({ ...e, expected: undefined, customTime: undefined }))
    if (value === 'custom') setTimeout(() => customRef.current?.focus(), 0)
  }

  const submit = (e) => {
    e.preventDefault()
    if (action.isPending) return
    const found = validate({ category, categoryOther, purpose, expected, customTime })
    setErrors(found)
    if (found.categoryOther) return otherRef.current?.focus()
    if (found.purpose) return purposeRef.current?.focus()
    if (found.expected) return expectedRef.current?.focus()
    if (found.customTime) return customRef.current?.focus()

    const when = expected === 'custom'
      ? { expectedReturnAt: istClockToIso(customTime) }
      : { expectedMinutes: Number(expected) }
    const body = {
      purpose: purpose.trim(), place, category,
      categoryOther: category === 'Other' ? categoryOther.trim() : undefined,
      ...when
    }

    // On success /me changes state and the tracker shows "Requested" (or "Out") with its time.
    if (isAdmin) timeOut.mutate({ ...body, permissionBy: Number(approver) })
    else ask.mutate(body)
  }

  return (
    <StatusCard title={isAdmin ? 'Step out' : 'Ask permission to step out'}>
      <form onSubmit={submit} noValidate className="mt-5 space-y-5">
        <div>
          <span className="label">Category <span className="font-normal text-slate-600">(optional)</span></span>
          <ChipGroup label="Category" options={CATEGORY_OPTIONS} value={category} onChange={pickCategory} />
          {category === 'Other' && (
            <div className="mt-3 transition-opacity duration-150 starting:opacity-0">
              <label htmlFor="category-other" className="label">Please specify <span className="text-rose-700" aria-hidden="true">*</span></label>
              <input
                id="category-other"
                ref={otherRef}
                className={`input ${errors.categoryOther ? 'border-rose-600' : ''}`}
                required
                maxLength={OTHER_MAX}
                value={categoryOther}
                onChange={(e) => changeOther(e.target.value)}
                placeholder="e.g. Courier pickup, Post office"
                autoComplete="off"
                aria-invalid={Boolean(errors.categoryOther)}
                aria-describedby={errors.categoryOther ? 'category-other-error' : undefined}
              />
              <FieldError id="category-other-error" message={errors.categoryOther} />
            </div>
          )}
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="purpose" className="label">Purpose <span className="text-rose-700" aria-hidden="true">*</span></label>
            <span id="purpose-count" className={`text-[13px] tabular-nums ${purpose.length >= PURPOSE_MAX ? 'text-rose-700' : 'text-slate-600'}`}>
              {purpose.length}/{PURPOSE_MAX}<span className="sr-only"> characters</span>
            </span>
          </div>
          <input
            id="purpose"
            ref={purposeRef}
            className={`input ${errors.purpose ? 'border-rose-600' : ''}`}
            required
            maxLength={PURPOSE_MAX}
            value={purpose}
            onChange={(e) => { setPurpose(e.target.value); setErrors((x) => ({ ...x, purpose: undefined })) }}
            placeholder="e.g. Bank work, cheque deposit"
            autoComplete="off"
            aria-invalid={Boolean(errors.purpose)}
            aria-describedby={errors.purpose ? 'purpose-error purpose-count' : 'purpose-count'}
          />
          <FieldError id="purpose-error" message={errors.purpose} />
        </div>

        <div>
          <label htmlFor="place" className="label">Place of visit <span className="font-normal text-slate-600">(optional)</span></label>
          <input
            id="place"
            className="input"
            maxLength={120}
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="e.g. SBI, Main Road"
            autoComplete="off"
            list="recent-places"
          />
          {/* The browser shows these as suggestions while typing. */}
          <datalist id="recent-places">
            {(places.data?.items ?? []).map((p) => <option key={p} value={p} />)}
          </datalist>
        </div>

        <div>
          <span className="label">Expected return <span className="text-rose-700" aria-hidden="true">*</span></span>
          <ChipGroup
            ref={expectedRef}
            label="Expected return"
            options={RETURN_OPTIONS}
            value={expected}
            onChange={pickExpected}
            invalid={Boolean(errors.expected)}
            describedBy={errors.expected ? 'expected-error' : undefined}
          />
          <FieldError id="expected-error" message={errors.expected} />
          {expected === 'custom' && (
            <div className="mt-3 max-w-48">
              <label htmlFor="custom-time" className="label">Back by (IST)</label>
              <input
                id="custom-time"
                ref={customRef}
                type="time"
                className={`input ${errors.customTime ? 'border-rose-600' : ''}`}
                value={customTime}
                onChange={(e) => { setCustomTime(e.target.value); setErrors((x) => ({ ...x, customTime: undefined })) }}
                aria-invalid={Boolean(errors.customTime)}
                aria-describedby={errors.customTime ? 'custom-error' : undefined}
              />
              <FieldError id="custom-error" message={errors.customTime} />
            </div>
          )}
        </div>

        {isAdmin && <ApproverSelect value={approver} onChange={setPermissionBy} />}

        <ErrorMessage error={action.error} />

        <StickyAction>
          {/* Stays full colour; it is only disabled while sending, to stop a double submit. */}
          <button type="submit" className="btn-primary btn-big disabled:cursor-wait disabled:opacity-100" disabled={action.isPending} aria-busy={action.isPending}>
            {action.isPending && <Spinner />}
            {isAdmin
              ? (action.isPending ? 'Recording…' : 'Record Time Out')
              : (action.isPending ? 'Sending…' : 'Ask permission')}
          </button>
          {!isAdmin && (
            <p className="mt-2 hidden text-center text-[13px] text-slate-600 sm:block">
              The request goes to the office admin. Your Time Out starts when it is approved.
            </p>
          )}
        </StickyAction>
      </form>
    </StatusCard>
  )
}
