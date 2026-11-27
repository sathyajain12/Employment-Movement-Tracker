import { AppPreview } from '../components/AppPreview.jsx'
import { HowItWorks, LoginLayout } from '../components/LoginLayout.jsx'

const STEPS = [
  ['Ask', 'Send a request with the purpose and when you expect to be back.'],
  ['Get approval', 'CoE approves it in the app; your Time Out starts then.'],
  ['Come back', 'Report to the office; CoE records your Time In. The register fills itself in.']
]

// Staff sign-in.
export default function Login() {
  return (
    <LoginLayout
      title="Movement Register"
      description="Ask permission to step out. CoE records your Time Out when approving and your Time In when you are back, in IST."
      other={{ prompt: 'Office admin?', label: 'Admin sign-in', to: '/admin/login' }}
      panel={<><HowItWorks steps={STEPS} /><AppPreview /></>}
    />
  )
}
