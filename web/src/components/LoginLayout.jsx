import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { useMe } from '../api/hooks.js'
import { LOGIN_ERRORS } from '../lib/format.js'
import { formatLongDate, formatTime } from '../lib/time.js'
import { useInstall } from '../lib/install.js'
import { useNow } from '../lib/useNow.js'

const INSTITUTION_NAME = import.meta.env.VITE_INSTITUTION_NAME
const OFFICE_NAME = import.meta.env.VITE_OFFICE_NAME || 'Office'

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

// The institution's seal if it is in web/public, otherwise the app icon.
function Logo() {
  const [src, setSrc] = useState('/sssihl-logo.png')
  const isSeal = src !== '/favicon.svg'
  return (
    <img
      src={src}
      alt={isSeal ? INSTITUTION_NAME ?? 'Institution logo' : ''}
      // The seal has lettering round its edge, so it needs more room than the app icon.
      className={`shrink-0 ${isSeal ? 'h-20 w-20' : 'h-12 w-12'}`}
      onError={() => setSrc('/favicon.svg')}
    />
  )
}

// Today in IST, e.g. "Mon, 02 Nov 2026 · 11:15 AM IST".
function TodayLine() {
  const now = new Date(useNow(30_000)).toISOString()
  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[13px] font-medium text-slate-700 tabular-nums">
      <svg viewBox="0 0 24 24" className="h-4 w-4 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      <time dateTime={now}>{formatLongDate(now)} · {formatTime(now)} IST</time>
    </p>
  )
}

// Offers the installable app: the browser's own dialog where available (Android, desktop
// Chrome/Edge), or the Add to Home Screen steps on iPhone. Hidden once installed.
function InstallHint() {
  const { state, install } = useInstall()
  if (state === 'can-install') {
    return (
      <button type="button" onClick={install} className="btn-secondary mt-4 w-full">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="6" y="2" width="12" height="20" rx="2" /><path d="M12 7v7m-3-3 3 3 3-3" />
        </svg>
        Install the app on this device
      </button>
    )
  }
  if (state === 'ios') {
    return (
      <p className="mt-4 rounded-lg bg-slate-100 px-3 py-2 text-center text-[13px] text-slate-700">
        Use it as an app: in Safari tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
      </p>
    )
  }
  return null
}

// A numbered list for the right-hand panel: [[title, text], ...].
export function HowItWorks({ steps }) {
  return (
    <section aria-labelledby="how-heading" className="mb-10 w-full max-w-md">
      <h2 id="how-heading" className="text-sm font-semibold text-slate-900">How it works</h2>
      <ol className="mt-4 space-y-4">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-700 text-[13px] font-semibold text-white" aria-hidden="true">
              {i + 1}
            </span>
            <p className="text-sm text-slate-700">
              <span className="font-semibold text-slate-900">{title}.</span> {text}
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}

// Shared by the staff (/login) and admin (/admin/login) sign-in pages. Left: institution,
// sign-in and footer. Right (1024px and wider): the page's own panel. `portal` tells the API
// which page to come back to if sign-in fails.
export function LoginLayout({ title, tag, description, portal = 'staff', other, panel }) {
  const [params] = useSearchParams()
  const { data: me } = useMe()
  const errorCode = params.get('error')
  const message = errorCode && (LOGIN_ERRORS[errorCode] ?? 'Sign-in failed. Please try again.')

  if (me) return <Navigate to="/" replace />

  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-2">
      {/* Institution at the top, sign-in in the middle, a footer at the bottom. */}
      <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-6 py-8 transition-opacity duration-150 starting:opacity-0 sm:px-8">
        <header className="flex items-center gap-4">
          <Logo />
          <div className="min-w-0">
            {INSTITUTION_NAME && (
              <p className="text-base leading-snug font-semibold text-slate-900 sm:text-lg">{INSTITUTION_NAME}</p>
            )}
            <p className="mt-0.5 text-sm leading-snug text-slate-600">{OFFICE_NAME}</p>
          </div>
        </header>

        <main className="flex flex-1 items-center py-12">
          <div className="w-full max-w-md">
            <TodayLine />
            <h1 className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-4xl font-semibold tracking-tight text-slate-900">
              {title}
              {tag && (
                <span className="rounded-full bg-teal-700 px-3 py-1 text-sm font-semibold tracking-normal text-white">{tag}</span>
              )}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-slate-700">{description}</p>

            {message && (
              <p role="alert" className="mt-6 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {message}
              </p>
            )}

            <div className="mt-8 border-t border-slate-200 pt-8">
              {import.meta.env.DEV ? (
                // Local only; the API also requires DEV_LOGIN=true. Admins come from ADMIN_EMAILS.
                <form action="/api/auth/dev-login" method="get" className="space-y-3">
                  <input type="hidden" name="portal" value={portal} />
                  <label className="block text-sm font-medium text-slate-700">
                    Email (dev login)
                    <input type="email" name="email" required autoFocus className="input mt-1 w-full" />
                  </label>
                  <button type="submit" className="btn-primary btn-big w-full text-base">Sign in</button>
                </form>
              ) : (
                // A full-page navigation, not fetch: the API redirects the browser to Google.
                <a href={`/api/auth/google?portal=${portal}`} className="btn-secondary btn-big border-slate-400 text-base hover:border-slate-500">
                  <GoogleMark />
                  Sign in with Google
                </a>
              )}
              <p className="mt-3 text-center text-[13px] text-slate-600">Use the Google account the office added for you.</p>
              <InstallHint />
            </div>

            {other && (
              <p className="mt-6 text-center text-sm text-slate-700">
                {other.prompt}{' '}
                <Link to={other.to} className="font-medium text-teal-800 underline underline-offset-2">{other.label}</Link>
              </p>
            )}
          </div>
        </main>

        <footer className="text-[13px] text-slate-600">
          © {new Date().getFullYear()} {INSTITUTION_NAME ?? OFFICE_NAME} · <Link to="/privacy" className="underline underline-offset-2">Privacy policy</Link>
        </footer>
      </div>

      {/* Below 1024px this panel is left out, keeping phones to the sign-in alone. */}
      <aside className="hidden flex-col items-center justify-center border-l border-slate-200 bg-slate-100 px-8 py-12 lg:flex" aria-label="About the register">
        {panel}
      </aside>
    </div>
  )
}
