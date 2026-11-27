import { Badge } from './Badge.jsx'

// Always a text label, never colour alone.
const STATUSES = {
  pending: { tone: 'amber', label: 'Pending' },
  out: { tone: 'teal', label: 'Out' },
  approved: { tone: 'teal', label: 'Approved' },
  returned: { tone: 'neutral', label: 'Returned' },
  rejected: { tone: 'red', label: 'Rejected' },
  cancelled: { tone: 'neutral', label: 'Cancelled' }
}

export function StatusPill({ status }) {
  const { tone, label } = STATUSES[status] ?? STATUSES.pending
  return <Badge tone={tone}>{label}</Badge>
}
