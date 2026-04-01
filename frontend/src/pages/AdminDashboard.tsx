import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { syncByDateRange, getSyncRuns, type SyncRun } from '../api/fixtures'
import { getLeagues, getSeasons, getRefereeDuplicates, mergeReferees, type RefereeDuplicate } from '../api/referee'
import { useAuth } from '../context/AuthContext'

/**
 * AdminDashboard — admin-only page for data management.
 * This page is protected by <RequireAdmin> in App.tsx (redirects non-admins).
 */

/** Returns today's date as YYYY-MM-DD string for form defaults. */
function todayISO() {
    return new Date().toISOString().slice(0, 10)
}

/** Format an ISO timestamp for display in the sync history table. */
function formatTimestamp(iso: string) {
    const d = new Date(iso)
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
        + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

/** Calculate readable duration string between two ISO timestamps. */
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

    // Fetch lookup data for the form dropdowns
    const leaguesQ = useQuery({ queryKey: ['leagues'], queryFn: getLeagues })
    const seasonsQ = useQuery({ queryKey: ['seasons'], queryFn: getSeasons })
    const runsQ = useQuery({ queryKey: ['syncRuns'], queryFn: () => getSyncRuns(50) })

    // Form state for the sync controls
    const [fromDate, setFromDate] = useState(todayISO())
    const [toDate, setToDate] = useState(todayISO())
    const [league, setLeague] = useState<string>('')
    const [season, setSeason] = useState<string>('')

    // Build the params object for the sync mutation (memoised to avoid unnecessary re-renders)
    const params = useMemo(
        () => ({
            fromDate,
            toDate,
            league: league ? Number(league) : undefined,
            season: season ? Number(season) : undefined,
            timezone: 'Europe/London',
            doEnrich: true,
        }),
        [fromDate, toDate, league, season]
    )

    /**
     * Sync mutation — triggers the date-range sync on the backend.
     * useMutation provides: isPending, isError, data, error states.
     * onSettled invalidates all related caches so stats/referees/matches refresh.
     */
    const m = useMutation({
        mutationFn: () => syncByDateRange(params),
        onSettled: () => {
            // Invalidate all related caches so the app shows fresh data
            queryClient.invalidateQueries({ queryKey: ['syncRuns'] })
            queryClient.invalidateQueries({ queryKey: ['leagues'] })
            queryClient.invalidateQueries({ queryKey: ['seasons'] })
            queryClient.invalidateQueries({ queryKey: ['refStats'] })
            queryClient.invalidateQueries({ queryKey: ['referees'] })
            queryClient.invalidateQueries({ queryKey: ['refereeMatches'] })
            queryClient.invalidateQueries({ queryKey: ['refereeTeamBreakdown'] })
        },
    })

    function reset() {
        setFromDate(todayISO())
        setToDate(todayISO())
        setLeague('')
        setSeason('')
    }

    // Calculate number of days in the selected range (for display and validation)
    const dayCount = useMemo(() => {
        if (!fromDate || !toDate) return 0
        const from = new Date(fromDate)
        const to = new Date(toDate)
        const diff = Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1
        return Math.max(0, diff)
    }, [fromDate, toDate])

    // Validation: range must be 1–90 days and a league must be selected
    const rangeValid = dayCount > 0 && dayCount <= 90 && league !== ''

    // Build league name lookup for the sync history table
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
                                <span>League</span>
                                <select value={league} onChange={(e) => setLeague(e.target.value)}>
                                    <option value="">Select a league…</option>
                                    {(leaguesQ.data ?? []).map((l) => (
                                        <option key={l.id} value={l.id}>
                                            {l.name}{l.country ? ` (${l.country})` : ''}
                                        </option>
                                    ))}
                                </select>
                                {/* Manual code entry for leagues not yet in the dropdown */}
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

                        {/* Validation error messages — only shown for actual date problems */}
                        {fromDate && toDate && (dayCount === 0 || dayCount > 90) && (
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

                {/* Right: Latest sync run result summary */}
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

            {/* Sync Run History — audit trail of all previous sync operations */}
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

            {/* Referee Duplicate Merge Panel */}
            <RefereeDuplicatesPanel />
        </div>
    )
}

/* ------------------------------------------------------------------ */
/*  Referee Duplicate Merge Panel                                      */
/* ------------------------------------------------------------------ */

/** Internal type for a group of referees sharing the same surname. */
type DuplicateGroup = { surname: string; refs: RefereeDuplicate[] }

/**
 * Groups duplicate referees by their surname (last word of their name).
 * Sorts groups by total fixture count (most fixtures first) so the most
 * impactful duplicates appear at the top of the admin panel.
 */
function groupBySurname(dupes: RefereeDuplicate[]): DuplicateGroup[] {
    const map = new Map<string, RefereeDuplicate[]>()
    for (const d of dupes) {
        const parts = d.name.trim().split(/\s+/)
        const surname = parts[parts.length - 1].toLowerCase()
        if (!map.has(surname)) map.set(surname, [])
        map.get(surname)!.push(d)
    }
    return [...map.entries()]
        .filter(([, refs]) => refs.length > 1)  // Only groups with 2+ referees
        .map(([surname, refs]) => ({
            surname,
            refs: refs.sort((a, b) => b.fixtureCount - a.fixtureCount), // Most fixtures first
        }))
        .sort((a, b) => b.refs.reduce((s, r) => s + r.fixtureCount, 0) - a.refs.reduce((s, r) => s + r.fixtureCount, 0))
}

/**
 * Panel for reviewing and merging duplicate referees.
 *
 * UI flow:
 *  1. Backend returns potential duplicates (referees sharing a surname).
 *  2. For each group, the referee with the most fixtures is pre-selected as "KEEP" (target).
 *  3. Admin can click "Keep this" on any referee to change the target.
 *  4. Clicking "Merge → [target]" on a non-target referee triggers the merge.
 *  5. A confirmation dialog shows before the destructive operation proceeds.
 *  6. After merge, all related query caches are invalidated for fresh data.
 */
function RefereeDuplicatesPanel() {
    const queryClient = useQueryClient()
    const dupesQ = useQuery({ queryKey: ['refereeDuplicates'], queryFn: getRefereeDuplicates })
    const [lastResult, setLastResult] = useState<string | null>(null)
    // Override which referee to keep per group (defaults to most fixtures)
    const [keepOverrides, setKeepOverrides] = useState<Map<string, number>>(new Map())

    const groups = useMemo(() => groupBySurname(dupesQ.data ?? []), [dupesQ.data])

    /** Get the ID of the referee to keep for a given group. */
    function getKeepId(group: DuplicateGroup): number {
        return keepOverrides.get(group.surname) ?? group.refs[0].id
    }

    const mergeMut = useMutation({
        mutationFn: ({ sourceId, targetId }: { sourceId: number; targetId: number }) =>
            mergeReferees(sourceId, targetId),
        onSuccess: (result) => {
            setLastResult(
                `Merged "${result.removedName}" → "${result.keptName}" (${result.fixturesReassigned} fixtures reassigned)`
            )
            // Invalidate all related caches
            queryClient.invalidateQueries({ queryKey: ['refereeDuplicates'] })
            queryClient.invalidateQueries({ queryKey: ['refStats'] })
            queryClient.invalidateQueries({ queryKey: ['referees'] })
            queryClient.invalidateQueries({ queryKey: ['refereeMatches'] })
            queryClient.invalidateQueries({ queryKey: ['refereeTeamBreakdown'] })
        },
    })

    return (
        <div className="card" style={{ marginTop: '1.5rem' }}>
            <div className="card-header">
                <h2>Referee Duplicates</h2>
                {dupesQ.isFetching && (
                    <span style={{ fontSize: '0.6875rem', color: 'var(--accent)' }}>Refreshing…</span>
                )}
            </div>

            {/* Success message after a merge */}
            {lastResult && (
                <div style={{
                    margin: '0.75rem 1rem 0', padding: '0.75rem 1rem',
                    background: 'var(--accent-dim)', borderRadius: '8px',
                    fontSize: '0.8125rem', color: 'var(--accent)', fontWeight: 600,
                }}>
                    ✓ {lastResult}
                </div>
            )}

            {mergeMut.isError && (
                <div style={{
                    margin: '0.75rem 1rem 0', padding: '0.75rem 1rem',
                    background: 'var(--danger-dim)', borderRadius: '8px',
                    fontSize: '0.8125rem', color: 'var(--danger)',
                }}>
                    Error: {(mergeMut.error as Error).message}
                </div>
            )}

            {dupesQ.isLoading && <div className="empty-state">Loading duplicates…</div>}

            {dupesQ.isError && (
                <div style={{
                    margin: '0.75rem 1rem', padding: '0.75rem 1rem',
                    background: 'var(--danger-dim)', borderRadius: '8px',
                    fontSize: '0.8125rem', color: 'var(--danger)',
                }}>
                    Failed to load duplicates: {(dupesQ.error as Error).message}
                </div>
            )}

            {groups.length === 0 && !dupesQ.isLoading && !dupesQ.isError && (
                <div className="empty-state">No potential duplicates found.</div>
            )}

            {groups.length > 0 && (
                <div className="data-table-wrap" style={{ maxHeight: '500px' }}>
                    <table className="data-table">
                        <thead>
                        <tr>
                            <th>Group</th>
                            <th>Name</th>
                            <th>Country</th>
                            <th className="num">Fixtures</th>
                            <th>Action</th>
                        </tr>
                        </thead>
                        <tbody>
                        {groups.map((g) => {
                            const keepId = getKeepId(g)
                            return g.refs.map((r, i) => {
                                const isKeep = r.id === keepId
                                const target = g.refs.find((x) => x.id === keepId)!
                                return (
                                    <tr key={r.id} style={{
                                        borderTop: i === 0 ? '2px solid var(--border)' : undefined,
                                    }}>
                                        {/* Surname group label (only on first row) */}
                                        <td style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                                            {i === 0 ? g.surname : ''}
                                        </td>
                                        {/* Referee name with KEEP badge for the target */}
                                        <td className="name" style={{
                                            fontWeight: isKeep ? 600 : 400,
                                            color: isKeep ? 'var(--accent)' : undefined,
                                        }}>
                                            {r.name}
                                            {isKeep && (
                                                <span style={{
                                                    marginLeft: '0.5rem', fontSize: '0.625rem',
                                                    background: 'var(--accent-dim)', color: 'var(--accent)',
                                                    padding: '0.125rem 0.375rem', borderRadius: '4px',
                                                }}>
                                                        KEEP
                                                    </span>
                                            )}
                                        </td>
                                        <td style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                            {r.country ?? '—'}
                                        </td>
                                        <td className="num">{r.fixtureCount}</td>
                                        <td>
                                            {isKeep ? (
                                                <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                                                        Target
                                                    </span>
                                            ) : (
                                                <div style={{ display: 'flex', gap: '0.375rem' }}>
                                                    {/* Switch which referee to keep */}
                                                    <button
                                                        className="btn btn-secondary btn-sm"
                                                        style={{ fontSize: '0.6875rem', padding: '0.2rem 0.5rem' }}
                                                        onClick={() => {
                                                            setKeepOverrides((prev) => {
                                                                const next = new Map(prev)
                                                                next.set(g.surname, r.id)
                                                                return next
                                                            })
                                                        }}
                                                    >
                                                        Keep this
                                                    </button>
                                                    {/* Merge this referee into the target */}
                                                    <button
                                                        className="btn btn-primary btn-sm"
                                                        style={{ fontSize: '0.6875rem', padding: '0.2rem 0.5rem' }}
                                                        disabled={mergeMut.isPending}
                                                        onClick={() => {
                                                            if (confirm(
                                                                `Merge "${r.name}" (${r.fixtureCount} fixtures) into "${target.name}" (${target.fixtureCount} fixtures)?\n\nThis will reassign all fixtures and delete "${r.name}".`
                                                            )) {
                                                                mergeMut.mutate({ sourceId: r.id, targetId: target.id })
                                                            }
                                                        }}
                                                    >
                                                        Merge → {target.name}
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                )
                            })
                        })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}

/** Reusable stat box component for the sync result summary. */
function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
    return (
        <div className={`stat-box${accent ? ' accent' : ''}`}>
            <div className="label">{label}</div>
            <div className="value">{value}</div>
        </div>
    )
}