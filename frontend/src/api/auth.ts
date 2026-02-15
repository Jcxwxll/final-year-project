import { api } from './client'

/**
 * Authentication API module — wraps all auth-related HTTP calls.
 * All calls go through the shared api() client which includes
 * credentials: 'include' for session cookie handling.
 */

/** Shape of the user object returned by the backend on login/register/me. */
export type UserResponse = {
    id: number
    username: string
    email: string
    role: 'USER' | 'ADMIN'
}

/** Register a new user account. Returns the created user on success. */
export async function register(data: { username: string; email: string; password: string }) {
    return api<UserResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
    })
}

/** Authenticate with username/password. Backend creates an HTTP session on success. */
export async function login(data: { username: string; password: string }) {
    return api<UserResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
    })
}

/** Invalidate the current HTTP session on the backend. */
export async function logout() {
    return api<{ message: string }>('/api/auth/logout', { method: 'POST' })
}

/**
 * Check for an existing session — called on app load by AuthContext.
 * Returns the current user if a valid session exists, or null if not authenticated.
 * Catches errors silently (a 401 is expected when no session exists).
 */
export async function getMe(): Promise<UserResponse | null> {
    try {
        return await api<UserResponse>('/api/auth/me')
    } catch {
        return null // No valid session — user is not authenticated
    }
}