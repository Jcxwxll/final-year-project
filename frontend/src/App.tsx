import { Routes, Route, Navigate, NavLink } from 'react-router-dom'
import AdminDashboard from './pages/AdminDashboard'
import RefereeHub from './pages/RefereeHub' // (your merged page)

function TabLink({ to, label }: { to: string; label: string }) {
    return (
        <NavLink
            to={to}
            className={({ isActive }) =>
                [
                    'rounded-lg px-3 py-2 text-sm font-medium transition',
                    isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
                ].join(' ')
            }
        >
            {label}
        </NavLink>
    )
}

export default function App() {
    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <header className="border-b bg-white">
                <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
                    <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-900 text-white font-semibold">
                            RB
                        </div>
                        <div>
                            <div className="text-lg font-semibold leading-5">RefBias Prototype</div>
                            <div className="text-sm text-slate-500">Admin sync + referee analysis</div>
                        </div>
                    </div>

                    <nav className="flex items-center gap-2">
                        <TabLink to="/admin" label="Admin" />
                        <TabLink to="/referees-stats" label="Referees + Stats" />
                    </nav>
                </div>
            </header>

            <main className="mx-auto max-w-7xl px-6 py-6">
                <Routes>
                    <Route path="/" element={<Navigate to="/admin" replace />} />
                    <Route path="/admin" element={<AdminDashboard />} />
                    <Route path="/referees-stats" element={<RefereeHub />} />
                </Routes>
            </main>
        </div>
    )
}
