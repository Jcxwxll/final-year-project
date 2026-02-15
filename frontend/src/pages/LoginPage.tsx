import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/**
 * LoginPage — standalone authentication page for signing in.
 *
 * This page renders WITHOUT the main app navigation bar (see App.tsx routing).
 * It uses the auth-page/auth-card CSS classes for a centred card layout.
 * Links to RegisterPage for users who don't have an account yet.
 */
export default function LoginPage() {
    const { login } = useAuth()
    const navigate = useNavigate()

    // Form field state
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')

    // UI state for error messages and loading indicator
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    /**
     * Form submission handler.
     * Prevents default form behaviour, calls the auth login function
     * and navigates to the home page on success.
     */
    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        setError('')        // Clear any previous error
        setLoading(true)    // Disable button to prevent double-submit
        try {
            await login(username, password)
            navigate('/')   // Redirect to RefereeHub on success
        } catch (err) {
            // Display the backend error message (e.g. "Invalid credentials")
            setError(err instanceof Error ? err.message : 'Login failed')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="auth-page">
            <div className="auth-card">
                {/* Logo and heading */}
                <div className="auth-header">
                    <div className="auth-logo">RB</div>
                    <h1>Welcome back</h1>
                    <p>Sign in to access your account</p>
                </div>

                <form onSubmit={handleSubmit} className="auth-form">
                    {/* Error banner - only shown when login fails */}
                    {error && <div className="auth-error">{error}</div>}

                    <label className="field">
                        <span>Username</span>
                        <input
                            type="text"
                            value={username}
                            onChange={e => setUsername(e.target.value)}
                            placeholder="Enter your username"
                            required
                            autoFocus
                        />
                    </label>

                    <label className="field">
                        <span>Password</span>
                        <input
                            type="password"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="Enter your password"
                            required
                        />
                    </label>

                    {/* Submit button - shows loading text and disables during request */}
                    <button type="submit" disabled={loading} className="auth-btn">
                        {loading ? 'Signing in…' : 'Sign in'}
                    </button>
                </form>

                {/* Footer link to registration page */}
                <div className="auth-footer">
                    Don&apos;t have an account?{' '}
                    <Link to="/register">Create one</Link>
                </div>
            </div>
        </div>
    )
}