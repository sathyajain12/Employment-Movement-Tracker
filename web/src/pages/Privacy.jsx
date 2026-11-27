import { Link } from 'react-router'

const INSTITUTION_NAME = import.meta.env.VITE_INSTITUTION_NAME
const OFFICE_NAME = import.meta.env.VITE_OFFICE_NAME || 'Office'
const CONTACT = 'coeoffice@sssihl.edu.in'

function Section({ title, children }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-slate-700">{children}</div>
    </section>
  )
}

// Public page (no sign-in), linked from the sign-in pages and from Google's consent screen.
// Keep it in step with what the app actually stores.
export default function Privacy() {
  return (
    <div className="min-h-dvh bg-white">
      <main className="mx-auto max-w-2xl px-6 py-10">
        <header className="flex items-center gap-4">
          <img src="/sssihl-logo.png" alt="" className="h-16 w-16 shrink-0" />
          <div>
            {INSTITUTION_NAME && <p className="font-semibold text-slate-900">{INSTITUTION_NAME}</p>}
            <p className="text-sm text-slate-600">{OFFICE_NAME}</p>
          </div>
        </header>

        <h1 className="mt-8 text-3xl font-semibold tracking-tight text-slate-900">Privacy policy</h1>
        <p className="mt-2 text-sm text-slate-600">Movement Register · Last updated 6 November 2026</p>

        <p className="mt-6 text-[15px] leading-relaxed text-slate-700">
          Movement Register is the office&apos;s staff movement register: staff ask permission to step out, and
          the office records when they leave and return. This page explains what it stores and why.
        </p>

        <Section title="What we collect">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>From Google sign-in:</strong> your name, email address and Google account ID. We do not receive your password, and we do not access your Gmail, Drive or anything else in your Google account.</li>
            <li><strong>Movement records:</strong> the purpose, category and place of visit you enter, your expected return, Time Out and Time In, who gave permission, remarks, and a history of any corrections.</li>
            <li><strong>Notifications:</strong> if you turn on alerts, a technical address for your device and your browser type, so that alerts can reach you.</li>
          </ul>
        </Section>

        <Section title="How we use it">
          <p>
            Only to run the register: signing you in, handling permission requests, recording movements, sending
            alerts, and producing the register and monthly summaries for the office. We do not use it for
            advertising, and we do not sell it.
          </p>
        </Section>

        <Section title="Who can see it">
          <p>
            Staff can see their own entries. The office&apos;s administrators can see all entries and can print or
            export the register.
          </p>
          <p>
            The app relies on outside services to work: Cloudflare hosts the app and its database and handles
            technical data such as IP addresses; Google provides sign-in; and your browser&apos;s push service
            delivers alerts.
          </p>
        </Section>

        <Section title="Cookies and browser storage">
          <p>
            A single sign-in cookie keeps you signed in for up to 12 hours. Your browser also stores a few small
            settings, such as which notices you have already seen. Neither is used for tracking.
          </p>
        </Section>

        <Section title="How long we keep it">
          <p>
            Movement records are kept as office records and are not deleted automatically. Cancelled entries stay in
            the change history. Notification details are removed when you sign out or when your device stops accepting alerts.
          </p>
        </Section>

        <Section title="Questions or corrections">
          <p>
            To ask about your information or to have it corrected, contact the office at{' '}
            <a className="font-medium text-teal-800 underline underline-offset-2" href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </p>
        </Section>

        <p className="mt-10 border-t border-slate-200 pt-4 text-sm">
          <Link to="/login" className="font-medium text-teal-800 underline underline-offset-2">Back to sign-in</Link>
        </p>
      </main>
    </div>
  )
}
