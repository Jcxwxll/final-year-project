import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import * as authApi from '../api/auth'
import type { UserResponse } from '../api/auth'

type AuthState = {
    user: UserResponse | null
    loading: boolean
    login: (username: string, password: string) => Promise<void>
    register: (username: string, email: string, password: string) => Promise<void>
    logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<UserResponse | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        authApi.getMe().then(u => {
            setUser(u)
            setLoading(false)
        })
    }, [])

    async function login(username: string, password: string) {
        const u = await authApi.login({ username, password })
        setUser(u)
    }

    async function register(username: string, email: string, password: string) {
        const u = await authApi.register({ username, email, password })
        setUser(u)
    }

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

export function useAuth(): AuthState {
    const ctx = useContext(AuthContext)
    if (!ctx) throw new Error('useAuth must be used within AuthProvider')
    return ctx
}
