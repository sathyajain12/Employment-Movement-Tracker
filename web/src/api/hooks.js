import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { exportRegisterToExcel } from '../lib/export.js'
import { forgetThisDevice } from '../lib/push.js'
import { api } from './client.js'

const ADMIN_REFRESH_MS = 30_000
// Permission requests need a quick answer, so these poll faster.
const REQUEST_REFRESH_MS = 10_000
// While waiting for an answer or out of the office, the home screen keeps itself current.
// Polling continues in a background tab (browsers slow it to about once a minute), so the
// desktop notification can fire while the person is working in another window.
const LIVE_STATE_MS = 15_000
const LIVE_STATES = ['PENDING', 'OUT']

// Anything that changes a movement or request can change every movement-derived view.
function useInvalidateMovements() {
  const qc = useQueryClient()
  return () => Promise.all(
    [['me'], ['movements'], ['counts'], ['requests'], ['register'], ['monthly']]
      .map((queryKey) => qc.invalidateQueries({ queryKey }))
  )
}

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api('/me')
      } catch (err) {
        if (err.status === 401) return null
        throw err
      }
    },
    staleTime: 30_000,
    refetchInterval: (query) => (LIVE_STATES.includes(query.state.data?.state) ? LIVE_STATE_MS : false),
    refetchIntervalInBackground: true
  })
}

export function useMyDay() {
  return useQuery({
    queryKey: ['movements', 'my-day'],
    queryFn: () => api('/me/today'),
    refetchInterval: ADMIN_REFRESH_MS
  })
}

export function useRecentPlaces() {
  return useQuery({ queryKey: ['movements', 'places'], queryFn: () => api('/me/places'), staleTime: 5 * 60_000 })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    // Unregister this device first, so it stops getting the previous person's notifications.
    mutationFn: async () => {
      await forgetThisDevice()
      return api('/auth/logout', { method: 'POST' })
    },
    onSuccess: () => {
      qc.clear()
      qc.setQueryData(['me'], null)
    }
  })
}

export function useAdmins() {
  return useQuery({ queryKey: ['admins'], queryFn: () => api('/admins'), staleTime: 5 * 60_000 })
}

// --- Staff: own movements ---

export function useTimeOut() {
  const invalidate = useInvalidateMovements()
  return useMutation({
    mutationFn: (body) => api('/movements', { method: 'POST', body }),
    onSuccess: invalidate
  })
}

export function useRecordReturn() {
  const invalidate = useInvalidateMovements()
  return useMutation({
    mutationFn: (id) => api(`/movements/${id}/return`, { method: 'PATCH' }),
    onSuccess: invalidate
  })
}

export function useEditDetails() {
  const invalidate = useInvalidateMovements()
  return useMutation({
    mutationFn: ({ id, ...body }) => api(`/movements/${id}/details`, { method: 'PATCH', body }),
    onSuccess: invalidate
  })
}

export function useCancelMovement() {
  const invalidate = useInvalidateMovements()
  return useMutation({
    mutationFn: ({ id, reason }) => api(`/movements/${id}/void`, { method: 'PATCH', body: { reason } }),
    onSuccess: invalidate
  })
}

export function useRequestPermission() {
  const invalidate = useInvalidateMovements()
  return useMutation({
    mutationFn: (body) => api('/requests', { method: 'POST', body }),
    onSuccess: invalidate
  })
}

export function useWithdrawRequest() {
  const invalidate = useInvalidateMovements()
  return useMutation({
    mutationFn: (id) => api(`/requests/${id}/cancel`, { method: 'POST' }),
    onSuccess: invalidate
  })
}

export function useMyMovements(page) {
  return useQuery({
    queryKey: ['movements', 'mine', page],
    queryFn: () => api('/movements/mine', { query: { page } }),
    placeholderData: keepPreviousData
  })
}

// --- Admin ---

export function useCounts(enabled) {
  return useQuery({
    queryKey: ['counts'],
    queryFn: () => api('/admin/counts'),
    enabled,
    refetchInterval: REQUEST_REFRESH_MS,
    // Keeps checking while the admin is in another tab; that is when the desktop alert matters.
    refetchIntervalInBackground: true
  })
}

export function usePendingRequests() {
  return useQuery({
    queryKey: ['requests', 'pending'],
    queryFn: () => api('/requests/pending'),
    refetchInterval: REQUEST_REFRESH_MS
  })
}

export function useApproveRequest() {
  const invalidate = useInvalidateMovements()
  return useMutation({
    mutationFn: ({ id, timeOut }) => api(`/requests/${id}/approve`, { method: 'POST', body: { timeOut } }),
    onSuccess: invalidate
  })
}

export function useRejectRequest() {
  const invalidate = useInvalidateMovements()
  return useMutation({
    mutationFn: ({ id, note }) => api(`/requests/${id}/reject`, { method: 'POST', body: { note } }),
    onSuccess: invalidate
  })
}

export function useActiveMovements() {
  return useQuery({
    queryKey: ['movements', 'active'],
    queryFn: () => api('/movements/active'),
    refetchInterval: ADMIN_REFRESH_MS
  })
}

export function useToday() {
  return useQuery({
    queryKey: ['movements', 'today'],
    queryFn: () => api('/movements/today'),
    refetchInterval: ADMIN_REFRESH_MS
  })
}

// Polled with the counts, so a new cancellation shows up as soon as the alert fires.
export function useCancelledToday() {
  return useQuery({
    queryKey: ['movements', 'cancelled-today'],
    queryFn: () => api('/movements/cancelled-today'),
    refetchInterval: REQUEST_REFRESH_MS
  })
}

export function useAdminReturn() {
  const invalidate = useInvalidateMovements()
  return useMutation({
    mutationFn: ({ id, timeIn }) => api(`/movements/${id}/admin-return`, { method: 'PATCH', body: { timeIn } }),
    onSuccess: invalidate
  })
}

export function useMovements(filters) {
  return useQuery({
    queryKey: ['movements', 'list', filters],
    queryFn: () => api('/movements', { query: filters }),
    placeholderData: keepPreviousData
  })
}

// An admin adds an entry for any employee.
export function useAddEntry() {
  const invalidate = useInvalidateMovements()
  return useMutation({
    mutationFn: (body) => api('/movements/entry', { method: 'POST', body }),
    onSuccess: invalidate
  })
}

export function useCorrect() {
  const invalidate = useInvalidateMovements()
  return useMutation({
    mutationFn: ({ id, ...body }) => api(`/movements/${id}`, { method: 'PATCH', body }),
    onSuccess: invalidate
  })
}

export function useAudit(id) {
  return useQuery({
    queryKey: ['movements', 'audit', id],
    queryFn: () => api(`/movements/${id}/audit`),
    enabled: Boolean(id)
  })
}

export function useRegister(from, to) {
  return useQuery({
    queryKey: ['register', from, to],
    queryFn: () => api('/register', { query: { from, to } }),
    enabled: Boolean(from && to)
  })
}

export function useExportRegister() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ from, to }) => {
      const register = await qc.fetchQuery({
        queryKey: ['register', from, to],
        queryFn: () => api('/register', { query: { from, to } })
      })
      await exportRegisterToExcel(register)
    }
  })
}

export function useMonthly(month) {
  return useQuery({
    queryKey: ['monthly', month],
    queryFn: () => api('/reports/monthly', { query: { month } }),
    enabled: Boolean(month),
    placeholderData: keepPreviousData
  })
}

export function useStaffList() {
  return useQuery({ queryKey: ['staff'], queryFn: () => api('/staff') })
}

export function useAddStaff() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body) => api('/staff', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['staff'] })
  })
}

export function useUpdateStaff() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }) => api(`/staff/${id}`, { method: 'PATCH', body }),
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: ['staff'] }),
      qc.invalidateQueries({ queryKey: ['monthly'] })
    ])
  })
}

export function useSettings() {
  return useQuery({ queryKey: ['settings'], queryFn: () => api('/settings') })
}

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body) => api('/settings', { method: 'PUT', body }),
    onSuccess: (data) => {
      qc.setQueryData(['settings'], data)
      return Promise.all([['me'], ['movements'], ['counts'], ['register'], ['monthly']]
        .map((queryKey) => qc.invalidateQueries({ queryKey })))
    }
  })
}
