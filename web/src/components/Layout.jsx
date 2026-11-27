import { useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet, useMatch, useNavigate } from 'react-router'
import { useCounts, useLogout, useMe } from '../api/hooks.js'
import { syncPush } from '../lib/push.js'
import { useStored } from '../lib/storage.js'
import { useAdminAlerts } from '../lib/useAdminAlerts.js'
import { AdminBell } from './AdminBell.jsx'
import { CountBadge } from './Badge.jsx'
import { StatusChip } from './StatusChip.jsx'
import { UserMenu } from './UserMenu.jsx'

function NavItem({ to, end, children }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex min-h-11 shrink-0 items-center rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-150 ${
          isActive ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-slate-100'
        }`}
    >
      {children}
    </NavLink>
  )
}

function AdminNav() {
  const { data: counts } = useCounts(true)
  const navigate = useNavigate()
  const openDashboard = useCallback(() => navigate('/admin'), [navigate])
  const alerts = useAdminAlerts(counts, openDashboard)

  return (
    <>
      <NavItem to="/admin" end>
        Out now
        <CountBadge count={counts?.pendingRequests} tone="amber" label={`${counts?.pendingRequests} waiting for permission`} />
        <CountBadge count={counts?.outNow} label={`${counts?.outNow} out now`} />
        <CountBadge count={counts?.overdueNow} tone="red" label={`${counts?.overdueNow} overdue`} />
      </NavItem>
      <NavItem to="/admin/register">Register</NavItem>
      <NavItem to="/admin/monthly">Monthly</NavItem>
      <NavItem to="/admin/staff">Staff</NavItem>
      <NavItem to="/admin/settings">Settings</NavItem>
      {alerts.permission === 'default' && (
        <button type="button" className="min-h-11 shrink-0 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap text-amber-900 hover:bg-amber-50" onClick={alerts.enable}>
          🔔 Enable alerts
        </button>
      )}
    </>
  )
}

const INSTITUTION_NAME = import.meta.env.VITE_INSTITUTION_NAME

// The institution's seal (or the app icon if the file is missing) with the app and
// institution names. On phones the seal stands alone, leaving room for the status chip,
// bell and avatar.
function Brand() {
  const [seal, setSeal] = useState(true)
  return (
    <div className="flex min-w-0 items-center gap-3">
      {seal ? (
        <img src="/sssihl-logo.png" alt="" className="h-11 w-11 shrink-0" onError={() => setSeal(false)} />
      ) : (
        <img src="/favicon.svg" alt="" className="h-7 w-7 shrink-0" />
      )}
      <div className="sr-only min-w-0 sm:not-sr-only">
        <p className="leading-tight font-semibold text-slate-900">Movement Register</p>
        {INSTITUTION_NAME && <p className="truncate text-[13px] leading-tight text-slate-600">{INSTITUTION_NAME}</p>}
      </div>
    </div>
  )
}

// Dot on "My history" when an admin has approved or rejected a request since the
// person last opened it. History stores the server's timestamp it was opened at, so clocks don't matter.
function HistoryDot() {
  const { data: me } = useMe()
  const [seen] = useStored('history.seenChange')
  if (!me.lastStatusChangeAt || (seen && seen >= me.lastStatusChangeAt)) return null
  return (
    <>
      <span className="ml-1.5 h-2 w-2 rounded-full bg-rose-600" aria-hidden="true" />
      <span className="sr-only"> (updated)</span>
    </>
  )
}

export function Layout() {
  const { data: me } = useMe()
  const logout = useLogout()
  const navigate = useNavigate()
  // The Register's ten paper columns get the whole screen; other pages keep the normal width.
  const pageWidth = useMatch('/admin/register') ? 'max-w-[1800px]' : 'max-w-6xl'

  // If notifications were already allowed, register this device for push (no prompt).
  useEffect(() => { syncPush() }, [])

  const signOut = () => logout.mutate(undefined, {
    onSuccess: () => navigate(me.isAdmin ? '/admin/login' : '/login', { replace: true })
  })

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="border-b border-slate-200 bg-white">
        <div className={`mx-auto flex ${pageWidth} items-center justify-between gap-3 px-4 py-3`}>
          <Brand />
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Staff only: admins have no own-movement screen. */}
            {!me.isAdmin && <StatusChip me={me} />}
            {me.isAdmin && <AdminBell />}
            <UserMenu name={me.name} email={me.email} onSignOut={signOut} signingOut={logout.isPending} />
          </div>
        </div>
        <nav aria-label="Main" className={`mx-auto ${pageWidth} overflow-x-auto px-4 pb-2`}>
          <div className="flex gap-1">
            {me.isAdmin && <AdminNav />}
            {!me.isAdmin && (
              <>
                <NavItem to="/home">Home</NavItem>
                <NavItem to="/history">My history<HistoryDot /></NavItem>
              </>
            )}
          </div>
        </nav>
      </header>
      <main id="main" className={`mx-auto ${pageWidth} px-4 py-6`}>
        <Outlet />
      </main>
    </div>
  )
}
