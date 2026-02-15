import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './context/AuthContext'
import App from './App'
import './index.css'

/**
 * Application entry point - mounts the React app with its provider hierarchy.
 *
 * Provider ordering (outermost → innermost):
 *   1. React.StrictMode       - Enables development-only checks (double-rendering etc.)
 *   2. QueryClientProvider     - TanStack React Query for server-state management
 *   3. BrowserRouter           - React Router for client-side navigation
 *   4. AuthProvider            - Custom auth context (session check, user state)
 *   5. App                     - The actual application component
 *
 * React Query configuration:
 *   - staleTime: 30s - cached data is considered "fresh" for 30 seconds before refetching.
 *     This means switching pages won't trigger redundant API calls within 30s.
 *   - retry: 1 - failed requests retry once before showing an error.
 *
 * Architecture note:
 *   The Vite dev server proxies /api/* requests to http://localhost:8080 (Spring Boot).
 *   This is configured in vite.config.ts and means the frontend can use relative paths
 *   like '/api/referee-analysis/stats' without worrying about CORS in development.
 */
const qc = new QueryClient({
    defaultOptions: {
        queries: { staleTime: 30_000, retry: 1 },
    },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <QueryClientProvider client={qc}>
            <BrowserRouter>
                <AuthProvider>
                    <App />
                </AuthProvider>
            </BrowserRouter>
        </QueryClientProvider>
    </React.StrictMode>
)