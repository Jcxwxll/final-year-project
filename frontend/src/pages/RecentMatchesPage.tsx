import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getRecentMatches, getLeagues, getSeasons, type RecentMatch } from '../api/referee'

/**
 * RecentMatchesPage - list of recent matches grouped by date
 *
 * Each match card shows teams, score, referee, league, and card counts.
 * Filterable by league and season. Clicking a match navigates to its detail page.
 */

/** Group matches by their kickoff date for display. */
function groupByDate(matches: RecentMatch[]): Map<string, RecentMatch[]> {
    const groups = new Map<string, RecentMatch[]>()
    for (const m of matches) {
        const date = m.kickoff
            ? new Date(m.kickoff).toLocaleDateString('en-GB', {
                  weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
              })
            : 'Unknown date'
        if (!groups.has(date)) groups.set(date, [])
        groups.get(date)!.push(m)
    }
    return groups
}

/** Format kickoff time as HH:MM. */
function formatTime(kickoff: string | null) {
    if (!kickoff) return ''
    return new Date(kickoff).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export default function RecentMatchesPage() {
    const [league, setLeague] = useState<string>('')
    const [season, setSeason] = useState<string>('')

    const leaguesQ = useQuery({ queryKey: ['leagues'], queryFn: getLeagues })
    const seasonsQ = useQuery({ queryKey: ['seasons'], queryFn: getSeasons })

    const matchesQ = useQuery({
        queryKey: ['recentMatches', league, season],
        queryFn: () => getRecentMatches({
            league: league ? Number(league) : undefined,
            season: season ? Number(season) : undefined,
            limit: 100,
        }),
    })

    const grouped = useMemo(() => {
        if (!matchesQ.data) return new Map<string, RecentMatch[]>()
        return groupByDate(matchesQ.data)
    }, [matchesQ.data])

    return (
        <div>
            <div className="page-header">
                <h1 className="page-title">Recent Matches</h1>
                <p className="page-subtitle">Browse recent fixtures across all leagues</p>
            </div>

            {/* ===== FILTERS ===== */}
            <div className="card" style={{ marginBottom: '1.5rem' }}>
                <div className="card-body">
                    <div className="rm-filters">
                        <div className="field">
                            <label>League</label>
                            <select value={league} onChange={e => setLeague(e.target.value)}>
                                <option value="">All Leagues</option>
                                {leaguesQ.data?.map(l => (
                                    <option key={l.id} value={l.id}>{l.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="field">
                            <label>Season</label>
                            <select value={season} onChange={e => setSeason(e.target.value)}>
                                <option value="">All Seasons</option>
                                {seasonsQ.data?.map(s => (
                                    <option key={s.year} value={s.year}>{s.label}</option>
                                ))}
                            </select>
                        </div>
                        {(league || season) && (
                            <button
                                className="btn btn-secondary btn-sm"
                                onClick={() => { setLeague(''); setSeason('') }}
                                style={{ alignSelf: 'flex-end' }}
                            >
                                Clear filters
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* ===== MATCH LIST ===== */}
            {matchesQ.isLoading && (
                <div className="empty-state">Loading matches…</div>
            )}

            {matchesQ.data?.length === 0 && (
                <div className="empty-state">No matches found for the selected filters.</div>
            )}

            {[...grouped.entries()].map(([date, matches]) => (
                <div key={date} className="rm-date-group">
                    <div className="rm-date-header">{date}</div>
                    <div className="rm-match-list">
                        {matches.map(m => (
                            <Link
                                key={m.fixtureId}
                                to={`/match/${m.fixtureId}`}
                                className="rm-match-card"
                            >
                                {/* League + Time */}
                                <div className="rm-match-meta">
                                    <span className="rm-league">{m.leagueName ?? 'Unknown'}</span>
                                    <span className="rm-time">{formatTime(m.kickoff)}</span>
                                </div>

                                {/* Teams + Score */}
                                <div className="rm-match-teams">
                                    <span className="rm-team">{m.homeTeamName}</span>
                                    <span className="rm-score">
                                        {m.homeScore != null && m.awayScore != null
                                            ? `${m.homeScore} – ${m.awayScore}`
                                            : 'vs'}
                                    </span>
                                    <span className="rm-team">{m.awayTeamName}</span>
                                </div>

                                {/* Footer: Referee + Cards */}
                                <div className="rm-match-footer">
                                    {m.refereeName ? (
                                        <span className="rm-referee">
                                            Ref: {m.refereeName}
                                        </span>
                                    ) : (
                                        <span />
                                    )}
                                    <span className="rm-cards">
                                        <span className="rm-card-badge yellow">
                                            {m.homeYellows + m.awayYellows}
                                        </span>
                                        <span className="rm-card-badge red">
                                            {m.homeReds + m.awayReds}
                                        </span>
                                    </span>
                                </div>
                            </Link>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    )
}
