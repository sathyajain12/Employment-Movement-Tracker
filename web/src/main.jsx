import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { router } from './router.jsx'
import './index.css'
// Imported early so the browser's one-time install event is never missed.
import './lib/install.js'

// Safety net for the installed Android app: right after Google sign-in it can open zoomed out
// (Google's page scale carried over) until refreshed. If it starts zoomed out, reload once.
try {
  const installedApp = window.matchMedia('(display-mode: standalone)').matches
  if (installedApp && window.visualViewport && window.visualViewport.scale < 0.9 && !sessionStorage.getItem('mr.zoomReload')) {
    sessionStorage.setItem('mr.zoomReload', '1')
    window.location.reload()
  }
} catch {
  // No storage or matchMedia: nothing to fix.
}

// The service worker (public/sw.js) makes the app installable and receives push messages.
// Production only: in development it would cache Vite's modules and serve stale code.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => console.error('Service worker registration failed', err))
  })
}

// A 401 anywhere means the session ended: refresh /api/me so the app sends the user to /login.
const onAuthError = (error) => {
  if (error?.status === 401) queryClient.invalidateQueries({ queryKey: ['me'] })
}

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onAuthError }),
  mutationCache: new MutationCache({ onError: onAuthError }),
  defaultOptions: {
    queries: {
      // Retry only network and server errors; 4xx answers won't change on retry.
      retry: (count, error) => count < 2 && (error?.status === 0 || error?.status >= 500),
      refetchOnWindowFocus: true
    }
  }
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>
)
