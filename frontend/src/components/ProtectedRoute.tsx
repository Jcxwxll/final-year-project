import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { ReactNode } from 'react'

export function RequireAuth({ children }: { children: ReactNode }) {
    const { user, loading } = useAuth()
    if (loading) return <div className="loading-screen">Loading…</div>
    if (!user) return <Navigate to="/login" replace />
    return <>{children}</>
}

export function RequireAdmin({ children }: { children: ReactNode }) {
    const { user, loading } = useAuth()
    if (loading) return <div className="loading-screen">Loading…</div>
    if (!user) return <Navigate to="/login" replace />
    if (user.role !== 'ADMIN') return <Navigate to="/" replace />
    return <>{children}</>
}
