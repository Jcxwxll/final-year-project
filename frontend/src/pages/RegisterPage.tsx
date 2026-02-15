import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/**
 * RegisterPage - standalone account creation page.
 *
 * Like LoginPage, this renders WITHOUT the main app nav bar (standalone auth layout).
 * Client-side validation:
 *   - Username: required, 3–32 characters
 *   - Email: required, validated by browser's type="email"
 *   - Password: required, minimum 6 characters
 *
 * Note: All new users are assigned the USER role. Admin role is assigned
 * manually in the database - there is no self-service admin registration.
 */
export default function RegisterPage() {
    const { register } = useAuth()
    const navigate = useNavigate()

    // Form field state
    const [username, setUsername] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')

    // UI state for error display and loading indicator
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    /**
     * Form submission handler.
     * Calls the auth register function, which both creates the account
     * and logs the user in (sets the session cookie) in a single step.
     */
    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        setError('')        // Clear previous errors
        setLoading(true)    // Disable button during request
        try {
            await register(username, email, password)
            navigate('/')   // Redirect to RefereeHub - already logged in
        } catch (err) {
            // Display backend validation errors
            setError(err instanceof Error ? err.message : 'Registration failed')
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
                    <h1>Create account</h1>
                    <p>Join RefBias to vote on decisions and discuss</p>
                </div>

                <form onSubmit={handleSubmit} className="auth-form">
                    {/* Error banner - only shown when registration fails */}
                    {error && <div className="auth-error">{error}</div>}

                    <label className="field">
                        <span>Username</span>
                        <input
                            type="text"
                            value={username}
                            onChange={e => setUsername(e.target.value)}
                            placeholder="Choose a username"
                            required
                            autoFocus
                            minLength={3}   // Client-side minimum length enforcement
                            maxLength={32}  // Client-side maximum length enforcement
                        />
                    </label>

                    <label className="field">
                        <span>Email</span>
                        <input
                            type="email"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            placeholder="you@example.com"
                            required
                        />
                    </label>

                    <label className="field">
                        <span>Password</span>
                        <input
                            type="password"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="At least 6 characters"
                            required
                            minLength={6}   // Client-side minimum length enforcement
                        />
                    </label>

                    {/* Submit button - shows loading text and disables during request */}
                    <button type="submit" disabled={loading} className="auth-btn">
                        {loading ? 'Creating account…' : 'Create account'}
                    </button>
                </form>

                {/* Footer link to login page for existing users */}
                <div className="auth-footer">
                    Already have an account?{' '}
                    <Link to="/login">Sign in</Link>
                </div>
            </div>
        </div>
    )
}