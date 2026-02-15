/**
 * Base HTTP client for all frontend API calls.
 *
 * Wraps the browser's native fetch() with:
 *   - credentials: 'include' - sends the JSESSIONID cookie with every request,
 *     which is how the session-based auth works across origins (frontend:5173 → backend:8080).
 *   - Content-Type: application/json - all requests send/expect JSON.
 *   - Automatic error handling - non-2xx responses throw an Error with the status and body text.
 *   - Generic return type - callers specify the expected response shape via TypeScript generics.
 *
 * Usage:
 *   const data = await api<RefereeStats[]>('/api/referee-analysis/stats?league=39')
 *
 * All API modules (auth.ts, referee.ts, fixtures.ts) import this function rather than
 * using fetch() directly, ensuring consistent error handling and auth behaviour.
 */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(path, {
        credentials: 'include',  // Send session cookie with every request
        headers: { 'Content-Type': 'application/json' },
        ...init,
    })

    if (!res.ok) {
        const text = await res.text().catch(() => '')
        throw new Error(`${res.status} ${res.statusText}${text ? ` - ${text}` : ''}`)
    }

    return (await res.json()) as T
}