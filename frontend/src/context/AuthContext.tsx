import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import * as authApi from '../api/auth'
import type { UserResponse } from '../api/auth'

/**
 * Authentication context - provides app-wide access to the current user's
 * auth state (logged in/out, user details, role) and auth actions (login/register/logout).
 *
 * Architecture:
 *   - Uses React Context to avoid prop-drilling auth state through the component tree.
 *   - Wraps the entire app (in main.tsx) so any component can call useAuth().
 *   - On initial mount, calls GET /api/auth/me to check if there's an existing session.
 *     This handles page refreshes - the JSESSIONID cookie persists, so the session
 *     is restored without requiring the user to log in again.
 *
 * State management:
 *   - `user`: null when not authenticated, UserResponse object when logged in.
 *   - `loading`: true during the initial /me check (prevents flash of login page on refresh).
 *
 * Auth flow:
 *   1. App mounts -> AuthProvider calls getMe() -> sets user or leaves null.
 *   2. Login: calls POST /api/auth/login -> backend creates session -> sets user state.
 *   3. Logout: calls POST /api/auth/logout -> backend invalidates session -> clears user state.
 *   4. Register: calls POST /api/auth/register -> backend creates user + session -> sets user state.
 *
 * The useAuth() hook throws if called outside the provider, which catches misconfiguration
 * early during development.
 */

type AuthState = {
    user: UserResponse | null   // Current user (null = not authenticated)
    loading: boolean             // True during initial session check
    login: (username: string, password: string) => Promise<void>
    register: (username: string, email: string, password: string) => Promise<void>
    logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<UserResponse | null>(null)
    const [loading, setLoading] = useState(true) // Start as loading until /me check completes

    // On mount: check for an existing session via the /me endpoint
    useEffect(() => {
        authApi.getMe().then(u => {
            setUser(u)        // Will be null if no session exists
            setLoading(false) // Allow the app to render
        })
    }, [])

    /** Log in with username/password. On success, stores the user in state. */
    async function login(username: string, password: string) {
        const u = await authApi.login({ username, password })
        setUser(u) // Backend has created a session; cookie is automatically stored by the browser
    }

    /** Register a new account. On success, automatically logs in (stores user in state). */
    async function register(username: string, email: string, password: string) {
        const u = await authApi.register({ username, email, password })
        setUser(u)
    }

    /** Log out: invalidate the backend session and clear local state. */
    async function logout() {
        await authApi.logout()
        setUser(null)
    }

    return (
        <AuthContext.Provider value={{ user, loading, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    )
}

/**
 * Hook to access auth state from any component.
 * Throws if used outside AuthProvider (catches misconfiguration).
 */
export function useAuth(): AuthState {
    const ctx = useContext(AuthContext)
    if (!ctx) throw new Error('useAuth must be used within AuthProvider')
    return ctx
}