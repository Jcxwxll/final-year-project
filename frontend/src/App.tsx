import { Routes, Route, Navigate, NavLink, Link } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { RequireAdmin } from './components/ProtectedRoute'
import AdminDashboard from './pages/AdminDashboard'
import RefereeHub from './pages/RefereeHub'
import RefereePage from './pages/RefereePage'
import RecentMatchesPage from './pages/RecentMatchesPage'
import BiasAnalysisPage from './pages/BiasAnalysisPage'
import CompareRefereesPage from './pages/CompareRefereesPage'
import MethodologyPage from './pages/MethodologyPage'
import MatchPage from './pages/MatchPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import './App.css'

function Nav() {
    const { user, logout } = useAuth()

    return (
        <header className="app-header">
            <div className="app-header-inner">
                <Link to="/" className="app-logo">
                    <div className="app-logo-text">
                        Ref<span>Bias</span>
                    </div>
                </Link>

                <div style={{ display: 'flex', alignItems: 'center' }}>
                    <nav className="app-nav">
                        <NavLink
                            to="/"
                            end
                            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                        >
                            Referees
                        </NavLink>
                        <NavLink
                            to="/bias"
                            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                        >
                            Bias Analysis
                        </NavLink>
                        <NavLink
                            to="/compare"
                            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                        >
                            Compare
                        </NavLink>
                        <NavLink
                            to="/matches"
                            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                        >
                            Matches
                        </NavLink>
                        <NavLink
                            to="/methodology"
                            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                        >
                            Methodology
                        </NavLink>
                        {user?.role === 'ADMIN' && (
                            <NavLink
                                to="/admin"
                                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                            >
                                Admin
                            </NavLink>
                        )}
                    </nav>

                    <div className="nav-user">
                        {user ? (
                            <>
                                <span className="nav-user-name">{user.username}</span>
                                {user.role === 'ADMIN' && (
                                    <span className="nav-user-badge">Admin</span>
                                )}
                                <button onClick={logout} className="btn-logout">
                                    Sign out
                                </button>
                            </>
                        ) : (
                            <Link to="/login" className="nav-link" style={{ marginLeft: 0 }}>
                                Sign in
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        </header>
    )
}

export default function App() {
    const { loading } = useAuth()

    if (loading) {
        return <div className="loading-screen">Loading…</div>
    }

    return (
        <div className="app-shell">
            <Routes>
                {/* Auth pages render without the main nav */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* All other pages get the nav shell */}
                <Route
                    path="*"
                    element={
                        <>
                            <Nav />
                            <main className="app-main">
                                <Routes>
                                    <Route path="/" element={<RefereeHub />} />
                                    <Route path="/bias" element={<BiasAnalysisPage />} />
                                    <Route path="/compare" element={<CompareRefereesPage />} />
                                    <Route path="/methodology" element={<MethodologyPage />} />
                                    <Route path="/matches" element={<RecentMatchesPage />} />
                                    <Route path="/referee/:id" element={<RefereePage />} />
                                    <Route path="/match/:fixtureId" element={<MatchPage />} />
                                    <Route
                                        path="/admin"
                                        element={
                                            <RequireAdmin>
                                                <AdminDashboard />
                                            </RequireAdmin>
                                        }
                                    />
                                    <Route path="*" element={<Navigate to="/" replace />} />
                                </Routes>
                            </main>
                        </>
                    }
                />
            </Routes>
        </div>
    )
}
