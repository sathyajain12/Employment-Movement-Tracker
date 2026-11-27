import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useExportRegister, useMovements, useStaffList } from '../../api/hooks.js'
import { EmptyState, ErrorMessage, Loading, PageHeader } from '../../components/Feedback.jsx'
import { AddEntryDrawer } from '../../components/AddEntryDrawer.jsx'
import { MovementDrawer } from '../../components/MovementDrawer.jsx'
import { Pagination } from '../../components/Pagination.jsx'
import { limitHeading, purposeAndPlace } from '../../lib/format.js'
import { currentMonthIst, formatDate, formatDay, formatTime, monthBounds } from '../../lib/time.js'

// The paper register's columns, in its exact order.
// Shares of the table width, in column order, Action last.
const COLUMN_WIDTHS = ['4%', '7.5%', '13%', '7%', '22%', '13%', '7%', '6.5%', '6%', '8%', '6%']

const registerHeadings = (limitMin) => [
  'Sl. No.',
  'Date',
  'Name of Staff Member',
  'Time Out',
  'Purpose / Place of Visit',
  'Permission Granted By',
  'Time In',
  'Total Time Away (in minutes)',
  limitHeading(limitMin),
  'Remarks'
]

function useRegisterFilters() {
  const [params, setParams] = useSearchParams()
  const defaults = monthBounds(currentMonthIst())
  const filters = {
    from: params.get('from') || defaults.from,
    to: params.get('to') || defaults.to,
    staffId: params.get('staffId') || '',
    withinLimit: params.get('withinLimit') || '',
    show: params.get('show') || '',
    page: Number(params.get('page')) || 1
  }
  const update = (changes) => {
    const next = { ...filters, page: 1, ...changes }
    setParams(Object.fromEntries(Object.entries(next).filter(([, v]) => v !== '' && v !== null)), { replace: true })
  }
  return [filters, update]
}

function Filters({ filters, onChange }) {
  const staff = useStaffList()
  return (
    <form className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(e) => e.preventDefault()} aria-label="Register filters">
      <div>
        <label htmlFor="f-from" className="label">From</label>
        <input id="f-from" type="date" className="input" value={filters.from} max={filters.to}
          onChange={(e) => e.target.value && onChange({ from: e.target.value })} />
      </div>
      <div>
        <label htmlFor="f-to" className="label">To</label>
        <input id="f-to" type="date" className="input" value={filters.to} min={filters.from}
          onChange={(e) => e.target.value && onChange({ to: e.target.value })} />
      </div>
      <div>
        <label htmlFor="f-staff" className="label">Staff</label>
        <select id="f-staff" className="input" value={filters.staffId} onChange={(e) => onChange({ staffId: e.target.value })}>
          <option value="">Everyone</option>
          {(staff.data?.items ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="f-limit" className="label">Within limit</label>
        <select id="f-limit" className="input" value={filters.withinLimit} onChange={(e) => onChange({ withinLimit: e.target.value })}>
          <option value="">Y and N</option>
          <option value="Y">Y only</option>
          <option value="N">N only</option>
        </select>
      </div>
      <div>
        <label htmlFor="f-show" className="label">Show</label>
        <select id="f-show" className="input" value={filters.show} onChange={(e) => onChange({ show: e.target.value })}>
          <option value="">All entries</option>
          <option value="missing">Missing Time In</option>
          <option value="voided">Voided (not in register)</option>
        </select>
      </div>
    </form>
  )
}

function RegisterTable({ items, limitMin, onOpen }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* From 1280px: fixed column shares so the table always fits; long text wraps. Narrower
          screens (phones, tablets) keep sideways scrolling, as ten columns can't fit there. */}
      <table className="table-base xl:table-fixed [&_td]:px-2 [&_td]:py-1.5 [&_th]:px-2 [&_td]:[overflow-wrap:anywhere]">
        <colgroup className="max-xl:hidden">
          {COLUMN_WIDTHS.map((width, i) => <col key={i} style={{ width }} />)}
        </colgroup>
        <thead>
          {/* Long paper headings wrap so all ten columns fit on a laptop screen. */}
          <tr>
            {registerHeadings(limitMin).map((h) => <th key={h} scope="col" className="align-bottom whitespace-normal">{h}</th>)}
            {/* Screen only: print and Excel come from the API's ten paper columns. Stays in view when the table scrolls sideways. */}
            <th scope="col" className="sticky right-0 align-bottom">Action</th>
          </tr>
        </thead>
        <tbody>
          {items.map((m) => (
            <tr key={m.id} onClick={() => onOpen(m.id)}
              className={`cursor-pointer hover:bg-teal-50 ${m.voided ? 'text-slate-500 line-through' : ''}`}>
              <td>
                {/* Voided entries have no place in the paper numbering. */}
                <button type="button" className="font-semibold text-teal-800 underline" onClick={(e) => { e.stopPropagation(); onOpen(m.id) }}
                  aria-label={`Open entry ${m.voided ? '(voided)' : m.slNo}: ${m.staffName}, ${m.voided ? 'Voided' : 'details'}`}>
                  {m.voided ? '—' : m.slNo}
                </button>
              </td>
              <td className="whitespace-nowrap">{formatDate(m.timeOut)}</td>
              <td className="max-xl:whitespace-nowrap">{m.staffName}</td>
              <td className="whitespace-nowrap">{formatTime(m.timeOut)}</td>
              <td className="max-xl:min-w-40">{purposeAndPlace(m)}</td>
              <td className="max-xl:whitespace-nowrap">{m.permissionByName}</td>
              <td className="whitespace-nowrap">{m.timeIn ? formatTime(m.timeIn) : ''}</td>
              <td className="text-right tabular-nums">{m.minutesAway ?? ''}</td>
              <td className={`text-center font-semibold ${m.withinLimit === 'N' ? 'text-rose-700' : ''}`}>{m.withinLimit ?? ''}</td>
              <td className="max-xl:min-w-36">{m.remarks}</td>
              <td className="sticky right-0 bg-white">
                {/* A voided entry can't be changed, so its panel is view-only. */}
                <button type="button" className="btn-secondary px-3 py-1 no-underline xl:min-h-8"
                  onClick={(e) => { e.stopPropagation(); onOpen(m.id, !m.voided) }}
                  aria-label={`${m.voided ? 'View' : 'Edit'} entry for ${m.staffName} on ${formatDate(m.timeOut)}`}>
                  {m.voided ? 'View' : 'Edit'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Register() {
  const [filters, setFilters] = useRegisterFilters()
  const [opened, setOpened] = useState({ id: null, editing: false })
  const [adding, setAdding] = useState(false)
  const exporter = useExportRegister()
  const { data, isPending, error, isFetching } = useMovements({
    from: filters.from,
    to: filters.to,
    staffId: filters.staffId,
    withinLimit: filters.withinLimit,
    show: filters.show,
    page: filters.page
  })
  const open = data?.items.find((m) => m.id === opened.id)

  return (
    <div>
      <PageHeader title="Register">
        {isFetching && !isPending && <span className="self-center text-sm text-slate-500" role="status">Updating…</span>}
        <button type="button" className="btn-primary" onClick={() => setAdding(true)}>Add entry</button>
        <button type="button" className="btn-secondary" disabled={exporter.isPending}
          onClick={() => exporter.mutate({ from: filters.from, to: filters.to })}>
          {exporter.isPending ? 'Exporting…' : 'Export to Excel'}
        </button>
        <a className="btn-secondary" href={`/admin/register/print?from=${filters.from}&to=${filters.to}`} target="_blank" rel="noopener">
          Print
        </a>
      </PageHeader>
      <ErrorMessage error={exporter.error} className="mb-3" />
      <p className="mb-3 text-sm text-slate-600">Export and print include every entry from {formatDay(filters.from)} to {formatDay(filters.to)}.</p>
      <Filters filters={filters} onChange={setFilters} />

      {isPending ? (
        <Loading lines={6} />
      ) : error ? (
        <ErrorMessage error={error} />
      ) : data.items.length === 0 ? (
        <EmptyState title="No entries">Nothing matches these filters.</EmptyState>
      ) : (
        <>
          <p className="mb-2 text-sm text-slate-600">{data.total} {data.total === 1 ? 'entry' : 'entries'} · select a row for details, or Edit to correct it</p>
          <RegisterTable items={data.items} limitMin={data.timeLimitMin} onOpen={(id, editing = false) => setOpened({ id, editing })} />
          <Pagination page={filters.page} pageSize={data.pageSize} total={data.total} onChange={(page) => setFilters({ page })} />
        </>
      )}

      {adding && <AddEntryDrawer onClose={() => setAdding(false)} />}
      {open && <MovementDrawer movement={open} startEditing={opened.editing} onClose={() => setOpened({ id: null, editing: false })} />}
    </div>
  )
}
