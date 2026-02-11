import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { syncByDateRange, getSyncRuns, type SyncRun } from '../api/fixtures'
import { getLeagues, getSeasons } from '../api/referee'
import { useAuth } from '../context/AuthContext'

function todayISO() {
    return new Date().toISOString().slice(0, 10)
}

function formatTimestamp(iso: string) {
    const d = new Date(iso)
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
        + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function durationStr(start: string, end: string) {
    const ms = new Date(end).getTime() - new Date(start).getTime()
    const secs = Math.round(ms / 1000)
    if (secs < 60) return `${secs}s`
    const mins = Math.floor(secs / 60)
    const remainSecs = secs % 60
    return `${mins}m ${remainSecs}s`
}

export default function AdminDashboard() {
    const { user } = useAuth()
    const queryClient = useQueryClient()
    const leaguesQ = useQuery({ queryKey: ['leagues'], queryFn: getLeagues })
    const seasonsQ = useQuery({ queryKey: ['seasons'], queryFn: getSeasons })
    const runsQ = useQuery({ queryKey: ['syncRuns'], queryFn: () => getSyncRuns(50) })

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

    const m = useMutation({
        mutationFn: () => syncByDateRange(params),
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ['syncRuns'] })
            queryClient.invalidateQueries({ queryKey: ['leagues'] })
            queryClient.invalidateQueries({ queryKey: ['seasons'] })
        },
    })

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

    // Build league name lookup from fetched leagues
    const leagueNames = useMemo(() => {
        const map = new Map<number, string>()
        for (const l of leaguesQ.data ?? []) {
            map.set(l.id, l.name)
        }
        return map
    }, [leaguesQ.data])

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
                                <span>Season</span>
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

                {/* Right: Latest run result */}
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
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Run History */}
            <div className="card" style={{ marginTop: '1.5rem' }}>
                <div className="card-header">
                    <h2>Sync History</h2>
                    {runsQ.isFetching && (
                        <span style={{ fontSize: '0.6875rem', color: 'var(--accent)' }}>
                            Refreshing…
                        </span>
                    )}
                </div>

                {runsQ.isLoading && <div className="empty-state">Loading history…</div>}

                {runsQ.data && runsQ.data.length === 0 && (
                    <div className="empty-state">No sync runs recorded yet.</div>
                )}

                {runsQ.data && runsQ.data.length > 0 && (
                    <div className="data-table-wrap" style={{ maxHeight: '400px' }}>
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Status</th>
                                    <th>Date Range</th>
                                    <th>League</th>
                                    <th>Season</th>
                                    <th className="num">Days</th>
                                    <th className="num">Fixtures</th>
                                    <th className="num">Events</th>
                                    <th className="num">Stats</th>
                                    <th>Duration</th>
                                    <th>Run At</th>
                                    <th>By</th>
                                </tr>
                            </thead>
                            <tbody>
                                {runsQ.data.map((run: SyncRun) => (
                                    <tr key={run.id}>
                                        <td>
                                            <span className={`status-badge ${run.status === 'SUCCESS' ? 'success' : 'error'}`}>
                                                {run.status === 'SUCCESS' ? '✓' : '✗'}
                                            </span>
                                        </td>
                                        <td style={{ whiteSpace: 'nowrap' }}>
                                            {run.fromDate === run.toDate
                                                ? run.fromDate
                                                : `${run.fromDate} → ${run.toDate}`}
                                        </td>
                                        <td>
                                            {run.leagueId
                                                ? leagueNames.get(run.leagueId) ?? String(run.leagueId)
                                                : '—'}
                                        </td>
                                        <td className="num">{run.season ?? '—'}</td>
                                        <td className="num">{run.daysProcessed}</td>
                                        <td className="num">{run.fixturesUpserted}</td>
                                        <td className="num">{run.eventsUpserted}</td>
                                        <td className="num">{run.statsUpserted}</td>
                                        <td style={{ whiteSpace: 'nowrap' }}>
                                            {durationStr(run.startedAt, run.finishedAt)}
                                        </td>
                                        <td style={{ whiteSpace: 'nowrap' }}>
                                            {formatTimestamp(run.finishedAt)}
                                        </td>
                                        <td>{run.triggeredBy ?? '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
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
