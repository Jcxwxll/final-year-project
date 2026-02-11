import { useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { syncByDate } from '../api/fixtures'
import { useAuth } from '../context/AuthContext'

function todayISO() {
    return new Date().toISOString().slice(0, 10)
}

export default function AdminDashboard() {
    const { user } = useAuth()
    const [date, setDate] = useState(todayISO())
    const [league, setLeague] = useState<string>('')
    const [season, setSeason] = useState<string>('')
    const [doEnrich, setDoEnrich] = useState(true)

    const params = useMemo(
        () => ({
            date,
            league: league ? Number(league) : undefined,
            season: season ? Number(season) : undefined,
            timezone: 'Europe/London',
            doEnrich,
        }),
        [date, league, season, doEnrich]
    )

    const m = useMutation({ mutationFn: () => syncByDate(params) })

    function reset() {
        setDate(todayISO())
        setLeague('')
        setSeason('')
        setDoEnrich(true)
    }

    return (
        <div>
            <div className="page-header">
                <h1>Admin Dashboard</h1>
                <p>
                    Data synchronisation and enrichment — signed in as{' '}
                    <strong style={{ color: 'var(--accent)' }}>{user?.username}</strong>
                </p>
            </div>

            <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: '1fr 1fr' }}>
                {/* Left: Sync form */}
                <div className="card">
                    <div className="card-header">
                        <h2>Bulk Sync by Date</h2>
                    </div>
                    <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: '1fr 1fr' }}>
                            <label className="field">
                                <span>Date</span>
                                <input
                                    type="date"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                />
                            </label>
                            <label className="field">
                                <span>League (optional)</span>
                                <input
                                    value={league}
                                    onChange={(e) => setLeague(e.target.value)}
                                    placeholder="e.g. 39"
                                />
                            </label>
                            <label className="field">
                                <span>Season (optional)</span>
                                <input
                                    value={season}
                                    onChange={(e) => setSeason(e.target.value)}
                                    placeholder="e.g. 2024"
                                />
                            </label>
                        </div>

                        <label className="checkbox-label">
                            <input
                                type="checkbox"
                                checked={doEnrich}
                                onChange={(e) => setDoEnrich(e.target.checked)}
                            />
                            Enrich data (events + stats)
                        </label>

                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                            <button
                                onClick={() => m.mutate()}
                                disabled={m.isPending}
                                className="btn btn-primary"
                            >
                                {m.isPending ? 'Running…' : 'Sync fixtures'}
                            </button>
                            <button onClick={reset} className="btn btn-secondary">
                                Reset
                            </button>
                        </div>

                        {m.isError && (
                            <div style={{
                                background: 'var(--danger-dim)',
                                color: 'var(--danger)',
                                padding: '0.75rem 1rem',
                                borderRadius: '8px',
                                fontSize: '0.8125rem',
                            }}>
                                Error: {(m.error as Error).message}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right: Results */}
                <div className="card">
                    <div className="card-header">
                        <h2>Latest Run</h2>
                    </div>
                    <div className="card-body">
                        {!m.data && !m.isPending && !m.isError && (
                            <div className="empty-state" style={{ padding: '2rem 1rem' }}>
                                <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⏳</div>
                                No sync runs yet — run a sync to see results here.
                            </div>
                        )}

                        {m.isPending && (
                            <div className="empty-state" style={{ padding: '2rem 1rem' }}>
                                <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⚡</div>
                                Working… pulling fixtures and enriching data.
                            </div>
                        )}

                        {m.data && (
                            <div>
                                <div className="stat-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                                    <Stat label="Fixtures Upserted" value={m.data.fixturesUpserted} />
                                    <Stat label="Fixtures Enriched" value={m.data.fixturesEnriched} accent />
                                    <Stat label="Events Upserted" value={m.data.eventsUpserted} />
                                    <Stat label="Stats Upserted" value={m.data.statsUpserted} />
                                </div>

                                <div style={{
                                    marginTop: '1.25rem',
                                    padding: '1rem',
                                    background: 'var(--bg-secondary)',
                                    borderRadius: '10px',
                                    border: '1px solid var(--border-subtle)',
                                }}>
                                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                        What's next
                                    </div>
                                    <div style={{ marginTop: '0.5rem', fontSize: '0.8125rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                                        Head to the <strong style={{ color: 'var(--text-primary)' }}>Referee League Table</strong> to
                                        explore the synced data. Filter by date range and sort by Cards/Match to spot patterns.
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
    return (
        <div className={`stat-box${accent ? ' accent' : ''}`}>
            <div className="label">{label}</div>
            <div className="value">{value}</div>
        </div>
    )
}
