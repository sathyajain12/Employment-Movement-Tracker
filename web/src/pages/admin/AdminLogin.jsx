import { AdminPreview } from '../../components/AdminPreview.jsx'
import { HowItWorks, LoginLayout } from '../../components/LoginLayout.jsx'

const STEPS = [
  ['Get alerted', 'A chime, a badge and the bell tell you when someone asks to step out.'],
  ['Approve or reject', 'One tap; approving records the Time Out.'],
  ['Mark returned', 'When they are back, one tap records the Time In and the register fills itself in.']
]

// Admin sign-in. Same Google sign-in as staff; admins are whoever is in ADMIN_EMAILS.
export default function AdminLogin() {
  return (
    <LoginLayout
      title="Movement Register"
      tag="Admin"
      description="Approve requests to step out, see who is out right now, and keep the register up to date."
      portal="admin"
      other={{ prompt: 'Staff member?', label: 'Staff sign-in', to: '/login' }}
      panel={<><HowItWorks steps={STEPS} /><AdminPreview /></>}
    />
  )
}
