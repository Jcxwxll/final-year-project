import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { ReactNode } from 'react'

/**
 * Route guard components that protect pages requiring authentication or admin access.
 *
 * Used in App.tsx to wrap routes:
 *   <Route path="/admin" element={<RequireAdmin><AdminDashboard /></RequireAdmin>} />
 *
 * RequireAuth: Redirects to /login if the user is not authenticated.
 * RequireAdmin: Redirects to /login if not authenticated, or / if authenticated but not ADMIN.
 *
 * Both show a loading screen while the initial session check is in progress
 * (prevents a flash of the login page before the /me check completes).
 */

/** Requires any authenticated user - redirects to login if not signed in. */
export function RequireAuth({ children }: { children: ReactNode }) {
    const { user, loading } = useAuth()
    if (loading) return <div className="loading-screen">Loading…</div>
    if (!user) return <Navigate to="/login" replace />
    return <>{children}</>
}

/** Requires ADMIN role - redirects to login if not signed in, or home if not admin. */
export function RequireAdmin({ children }: { children: ReactNode }) {
    const { user, loading } = useAuth()
    if (loading) return <div className="loading-screen">Loading…</div>
    if (!user) return <Navigate to="/login" replace />
    if (user.role !== 'ADMIN') return <Navigate to="/" replace />
    return <>{children}</>
}