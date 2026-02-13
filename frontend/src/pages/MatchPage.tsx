import { useMemo } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getMatchDetail, type MatchEvent, type MatchStat } from '../api/referee'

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
    const { fixtureId } = useParams<{ fixtureId: string }>()
    const id = Number(fixtureId)

    const q = useQuery({ queryKey: ['matchDetail', id], queryFn: () => getMatchDetail(id) })

    // Group stats by stat type for side-by-side display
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

    // Split events by team side
    const homeEvents = useMemo(() => {
        if (!q.data) return []
        return q.data.events.filter(e => e.teamId === q.data!.homeTeamId)
    }, [q.data])
    const awayEvents = useMemo(() => {
        if (!q.data) return []
        return q.data.events.filter(e => e.teamId === q.data!.awayTeamId)
    }, [q.data])

    if (q.isLoading) return <div className="empty-state">Loading match…</div>
    if (q.isError) return <div className="empty-state" style={{ color: 'var(--danger)' }}>Error loading match.</div>

    const m = q.data!
    const kickoffDate = m.kickoff ? new Date(m.kickoff).toLocaleDateString('en-GB', {
        weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
    }) : null

    return (
        <div>
            <div className="page-header">
                <Link to="/" className="btn btn-secondary btn-sm" style={{ marginBottom: '0.5rem' }}>← Back</Link>
                <div className="match-header-card">
                    <div className="match-header-meta">
                        {m.leagueName && <span>{m.leagueName}</span>}
                        {m.season && <span>Season {m.season}/{String((m.season + 1) % 100).padStart(2, '0')}</span>}
                        {kickoffDate && <span>{kickoffDate}</span>}
                    </div>
                    <div className="match-header-teams">
                        <div className="match-team home">{m.homeTeamName}</div>
                        <div className="match-score">
                            {m.homeScore != null && m.awayScore != null
                                ? `${m.homeScore} – ${m.awayScore}`
                                : 'vs'}
                        </div>
                        <div className="match-team away">{m.awayTeamName}</div>
                    </div>
                    {m.referee && (
                        <div className="match-header-ref">
                            Referee: <strong>{m.referee}</strong>
                        </div>
                    )}
                </div>
            </div>

            <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: '1fr 1fr' }}>
                {/* Stats comparison */}
                <div className="card">
                    <div className="card-header"><h2>Match Statistics</h2></div>
                    <div className="card-body">
                        {statPairs.length === 0 && (
                            <div className="empty-state">No statistics available for this match.</div>
                        )}
                        {statPairs.length > 0 && (
                            <div className="stat-comparison">
                                {statPairs.map((s) => {
                                    const isCard = s.type.toLowerCase().includes('card') || s.type.toLowerCase().includes('foul')
                                    return (
                                        <div key={s.type} className={`stat-row${isCard ? ' highlight-row' : ''}`}>
                                            <div className="stat-val home">{s.home ?? '—'}</div>
                                            <div className="stat-label">{s.type}</div>
                                            <div className="stat-val away">{s.away ?? '—'}</div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Events timeline */}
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