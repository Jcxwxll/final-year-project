import { api } from './client'

export type UserResponse = {
    id: number
    username: string
    email: string
    role: 'USER' | 'ADMIN'
}

export async function register(data: { username: string; email: string; password: string }) {
    return api<UserResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
    })
}

export async function login(data: { username: string; password: string }) {
    return api<UserResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
    })
}

export async function logout() {
    return api<{ message: string }>('/api/auth/logout', { method: 'POST' })
}

export async function getMe(): Promise<UserResponse | null> {
    try {
        return await api<UserResponse>('/api/auth/me')
    } catch {
        return null
    }
}
