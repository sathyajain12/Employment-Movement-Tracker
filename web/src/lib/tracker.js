// Requested → Approved → Out → Back, from GET /api/me, for <ProgressTracker>.
// An admin's own Time Out has no request, so it shows only Out → Back.
// Step status: done | current | failed | todo.
export function trackerSteps({ state, request, openMovement, recentReturn }) {
  const movement = state === 'OUT' ? openMovement : state === 'RETURNED' ? recentReturn : null

  if (state === 'PENDING') {
    return [
      { label: 'Requested', status: 'done', time: request.createdAt },
      { label: 'Approved', status: 'current', note: 'Waiting' },
      { label: 'Out', status: 'todo' },
      { label: 'Back', status: 'todo' }
    ]
  }
  if (state === 'REJECTED') {
    return [
      { label: 'Requested', status: 'done', time: request.createdAt },
      { label: 'Not approved', status: 'failed', time: request.decidedAt },
      { label: 'Out', status: 'todo' },
      { label: 'Back', status: 'todo' }
    ]
  }
  if (!movement) return null

  const back = state === 'RETURNED'
  const outAndBack = [
    { label: 'Out', status: back ? 'done' : 'current', time: movement.timeOut },
    { label: 'Back', status: back ? 'done' : 'todo', time: movement.timeIn }
  ]
  if (!movement.requestedAt) return outAndBack
  return [
    { label: 'Requested', status: 'done', time: movement.requestedAt },
    // Time Out is the moment of approval.
    { label: 'Approved', status: 'done', time: movement.timeOut },
    ...outAndBack
  ]
}
