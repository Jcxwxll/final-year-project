import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { syncByDateRange } from '../api/fixtures'
import { getLeagues, getSeasons } from '../api/referee'
import { useAuth } from '../context/AuthContext'

function todayISO() {
    return new Date().toISOString().slice(0, 10)
}

export default function AdminDashboard() {
    const { user } = useAuth()
    const leaguesQ = useQuery({ queryKey: ['leagues'], queryFn: getLeagues })
    const seasonsQ = useQuery({ queryKey: ['seasons'], queryFn: getSeasons })

    const [fromDate, setFromDate] = useState(todayISO())
    const [toDate, setToDate] = useState(todayISO())
    const [league, setLeague] = useState<string>('')
    const [season, setSeason] = useState<string>('')
    const [doEnrich, setDoEnrich] = useState(true)

    const params = useMemo(
        () => ({
            fromDate,
            toDate,
            league: league ? Number(league) : undefined,
            season: season ? Number(season) : undefined,
            timezone: 'Europe/London',
            doEnrich,
        }),
        [fromDate, toDate, league, season, doEnrich]
    )

    const m = useMutation({ mutationFn: () => syncByDateRange(params) })

    function reset() {
        setFromDate(todayISO())
        setToDate(todayISO())
        setLeague('')
        setSeason('')
        setDoEnrich(true)
    }

    const dayCount = useMemo(() => {
        if (!fromDate || !toDate) return 0
        const from = new Date(fromDate)
        const to = new Date(toDate)
        const diff = Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1
        return Math.max(0, diff)
    }, [fromDate, toDate])

    const rangeValid = dayCount > 0 && dayCount <= 90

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
                        <h2>Sync by Date Range</h2>
                        {rangeValid && (
                            <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                                {dayCount} {dayCount === 1 ? 'day' : 'days'} selected
                            </span>
                        )}
                    </div>
                    <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: '1fr 1fr' }}>
                            <label className="field">
                                <span>From Date</span>
                                <input
                                    type="date"
                                    value={fromDate}
                                    onChange={(e) => setFromDate(e.target.value)}
                                />
                            </label>
                            <label className="field">
                                <span>To Date</span>
                                <input
                                    type="date"
                                    value={toDate}
                                    min={fromDate}
                                    onChange={(e) => setToDate(e.target.value)}
                                />
                            </label>
                            <label className="field">
                                <span>League (optional)</span>
                                <select value={league} onChange={(e) => setLeague(e.target.value)}>
                                    <option value="">All Leagues</option>
                                    {(leaguesQ.data ?? []).map((l) => (
                                        <option key={l.id} value={l.id}>
                                            {l.name}{l.country ? ` (${l.country})` : ''}
                                        </option>
                                    ))}
                                </select>
                                <input
                                    value={league}
                                    onChange={(e) => setLeague(e.target.value)}
                                    placeholder="Or enter code e.g. 39"
                                    style={{ marginTop: '0.375rem' }}
                                />
                            </label>
                            <label className="field">
                                <span>Season (optional)</span>
                                <select value={season} onChange={(e) => setSeason(e.target.value)}>
                                    <option value="">Select a season…</option>
                                    {(seasonsQ.data ?? []).map((s) => (
                                        <option key={s.year} value={s.year}>
                                            {s.label}
                                        </option>
                                    ))}
                                </select>
                                <input
                                    value={season}
                                    onChange={(e) => setSeason(e.target.value)}
                                    placeholder="Or enter year e.g. 2024"
                                    style={{ marginTop: '0.375rem' }}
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

                        {!rangeValid && fromDate && toDate && (
                            <div style={{
                                background: 'var(--danger-dim)',
                                color: 'var(--danger)',
                                padding: '0.75rem 1rem',
                                borderRadius: '8px',
                                fontSize: '0.8125rem',
                            }}>
                                {dayCount === 0
                                    ? 'To date must be on or after the from date.'
                                    : 'Date range must not exceed 90 days.'}
                            </div>
                        )}

                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                            <button
                                onClick={() => m.mutate()}
                                disabled={m.isPending || !rangeValid}
                                className="btn btn-primary"
                            >
                                {m.isPending
                                    ? 'Syncing…'
                                    : dayCount === 1
                                        ? 'Sync 1 day'
                                        : `Sync ${dayCount} days`}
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
                                No sync runs yet — select a date range and run a sync.
                            </div>
                        )}

                        {m.isPending && (
                            <div className="empty-state" style={{ padding: '2rem 1rem' }}>
                                <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⚡</div>
                                Working… syncing fixtures day by day. This may take a moment for larger ranges.
                            </div>
                        )}

                        {m.data && (
                            <div>
                                <div style={{
                                    marginBottom: '1rem',
                                    padding: '0.75rem 1rem',
                                    background: 'var(--accent-dim)',
                                    borderRadius: '8px',
                                    fontSize: '0.8125rem',
                                    color: 'var(--accent)',
                                    fontWeight: 600,
                                }}>
                                    {m.data.fromDate} → {m.data.toDate} · {m.data.daysProcessed} {m.data.daysProcessed === 1 ? 'day' : 'days'} processed
                                </div>

                                <div className="stat-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                                    <Stat label="Days Processed" value={m.data.daysProcessed} />
                                    <Stat label="Fixtures Upserted" value={m.data.fixturesUpserted} accent />
                                    <Stat label="Fixtures Enriched" value={m.data.fixturesEnriched} />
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
                                        explore the synced data. Already-synced fixtures are safely updated without duplication.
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
