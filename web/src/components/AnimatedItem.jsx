// A list row that fades in when it appears and, when `leaving` (see usePresence), fades out
// while its height closes, so the rows below move up smoothly instead of jumping.
export function AnimatedItem({ leaving, children }) {
  return (
    <li className={`collapsible starting:opacity-0 ${leaving ? 'collapsed' : ''}`} aria-hidden={leaving || undefined}>
      <div className={`min-h-0 ${leaving ? 'overflow-hidden' : ''}`}>{children}</div>
    </li>
  )
}
