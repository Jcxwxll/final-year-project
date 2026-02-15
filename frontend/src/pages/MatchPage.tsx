import { useMemo } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getMatchDetail, type MatchEvent, type MatchStat } from '../api/referee'

/**
 * MatchPage - detailed view of a single fixture.
 *
 * Accessed via /match/:fixtureId (linked from the Referee League Table and RefereePage).
 * Data source: GET /api/referee-analysis/matches/:fixtureId
 * This endpoint returns the fixture metadata, plus the events and stats arrays
 * from the fixture_events and fixture_team_stats tables.
 */

/** Emoji icons for each event type. */
const EVENT_ICONS: Record<string, string> = {
    'Goal': '⚽',
    'Card': '🟨',
    'subst': '🔄',
    'Var': '📺',
}

function eventIcon(type: string, detail: string) {
    if (type === 'Card' && detail?.toLowerCase().includes('red')) return '🟥'
    if (type === 'Card' && detail?.toLowerCase().includes('yellow')) return '🟨'
    return EVENT_ICONS[type] ?? '•'
}

export default function MatchPage() {
    // Extract the fixtureId from the URL params (e.g. /match/12345)
    const { fixtureId } = useParams<{ fixtureId: string }>()
    const id = Number(fixtureId)

    // Fetch the full match detail (fixture + events + stats) via React Query
    const q = useQuery({ queryKey: ['matchDetail', id], queryFn: () => getMatchDetail(id) })

    /**
     * Pivot stats into side by side pairs for the comparison layout.
     *
     * The API returns a flat array of stats like:
     *   [{ teamId: 100, statType: "Fouls", valueText: "12" },
     *    { teamId: 200, statType: "Fouls", valueText: "15" }, ...]
     *
     * This memo groups them by statType and assigns home/away values:
     *   [{ type: "Fouls", home: "12", away: "15" }, ...]
     *
     * This structure maps directly to the stat-comparison UI layout where
     * each row shows: [home value] - [stat name] - [away value].
     */
    const statPairs = useMemo(() => {
        if (!q.data) return []
        const map = new Map<string, { home: string | null; away: string | null }>()
        for (const s of q.data.stats) {
            const key = s.statType
            if (!map.has(key)) map.set(key, { home: null, away: null })
            const entry = map.get(key)!
            if (s.teamId === q.data.homeTeamId) entry.home = s.valueText
            else entry.away = s.valueText
        }
        return Array.from(map.entries()).map(([type, vals]) => ({ type, ...vals }))
    }, [q.data])

    /**
     * Split events by team side for visual positioning.
     * Home events appear on the left, away events on the right in the timeline.
     * (Currently used for CSS class assignment via the isHome check in the render.)
     */
    const homeEvents = useMemo(() => {
        if (!q.data) return []
        return q.data.events.filter(e => e.teamId === q.data!.homeTeamId)
    }, [q.data])
    const awayEvents = useMemo(() => {
        if (!q.data) return []
        return q.data.events.filter(e => e.teamId === q.data!.awayTeamId)
    }, [q.data])

    // Loading and error states
    if (q.isLoading) return <div className="empty-state">Loading match…</div>
    if (q.isError) return <div className="empty-state" style={{ color: 'var(--danger)' }}>Error loading match.</div>

    const m = q.data!

    // Format the kickoff timestamp for display (e.g. "Saturday, 15 February 2026")
    const kickoffDate = m.kickoff ? new Date(m.kickoff).toLocaleDateString('en-GB', {
        weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
    }) : null

    return (
        <div>
            {/* ===== MATCH HEADER ===== */}
            <div className="page-header">
                <Link to="/" className="btn btn-secondary btn-sm" style={{ marginBottom: '0.5rem' }}>← Back</Link>
                <div className="match-header-card">
                    {/* Meta info: league, season, date */}
                    <div className="match-header-meta">
                        {m.leagueName && <span>{m.leagueName}</span>}
                        {m.season && <span>Season {m.season}/{String((m.season + 1) % 100).padStart(2, '0')}</span>}
                        {kickoffDate && <span>{kickoffDate}</span>}
                    </div>
                    {/* Team names and score */}
                    <div className="match-header-teams">
                        <div className="match-team home">{m.homeTeamName}</div>
                        <div className="match-score">
                            {m.homeScore != null && m.awayScore != null
                                ? `${m.homeScore} – ${m.awayScore}`
                                : 'vs'}
                        </div>
                        <div className="match-team away">{m.awayTeamName}</div>
                    </div>
                    {/* Referee attribution */}
                    {m.referee && (
                        <div className="match-header-ref">
                            Referee: <strong>{m.referee}</strong>
                        </div>
                    )}
                </div>
            </div>

            <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: '1fr 1fr' }}>
                {/* ===== STATS COMPARISON (left column) ===== */}
                <div className="card">
                    <div className="card-header"><h2>Match Statistics</h2></div>
                    <div className="card-body">
                        {statPairs.length === 0 && (
                            <div className="empty-state">No statistics available for this match.</div>
                        )}
                        {statPairs.length > 0 && (
                            <div className="stat-comparison">
                                {statPairs.map((s) => {
                                    // Highlight card and foul rows - these are the referee-relevant stats
                                    const isCard = s.type.toLowerCase().includes('card') || s.type.toLowerCase().includes('foul')
                                    return (
                                        <div key={s.type} className={`stat-row${isCard ? ' highlight-row' : ''}`}>
                                            <div className="stat-val home">{s.home ?? '-'}</div>
                                            <div className="stat-label">{s.type}</div>
                                            <div className="stat-val away">{s.away ?? '-'}</div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* ===== EVENTS TIMELINE (right column) ===== */}
                <div className="card">
                    <div className="card-header"><h2>Match Events</h2></div>
                    <div className="card-body">
                        {m.events.length === 0 && (
                            <div className="empty-state">No events available for this match.</div>
                        )}
                        {m.events.length > 0 && (
                            <div className="events-timeline">
                                {m.events.map((e, i) => {
                                    const isHome = e.teamId === m.homeTeamId
                                    // Format the match minute (e.g. "45'+2" for stoppage time)
                                    const minute = e.elapsed != null
                                        ? `${e.elapsed}'${e.extra ? `+${e.extra}` : ''}`
                                        : ''
                                    return (
                                        <div
                                            key={i}
                                            className={`event-row ${isHome ? 'home' : 'away'}`}
                                        >
                                            <div className="event-minute">{minute}</div>
                                            <div className="event-icon">{eventIcon(e.type, e.detail)}</div>
                                            <div className="event-info">
                                                <span className="event-detail">{e.detail}</span>
                                                {e.comments && (
                                                    <span className="event-comment">{e.comments}</span>
                                                )}
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}