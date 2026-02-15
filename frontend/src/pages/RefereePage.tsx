import { useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
    getReferee, getRefereeStats, getRefereeMatches,
    getRefereeTeamBreakdown, getRefereeTeamOptions,
    getLeagues, getSeasons,
    type RefereeTeamBreakdown,
} from '../api/referee'

/**
 * RefereePage - detailed profile for a single referee.
 *
 * Accessed via /referee/:id (linked from the Referee League Table rows).
 * This is the key page for investigating an individual referee's patterns.
 *
 */

/** Valid sort keys for the team breakdown table. */
type TeamSort = 'matches' | 'cards' | 'cardsPerMatch' | 'fouls' | 'penalties'

export default function RefereePage() {
    // Extract referee ID from URL params (e.g. /referee/42)
    const { id } = useParams<{ id: string }>()
    const refereeId = Number(id)

    // Filter state for the matches table - changes trigger new API calls
    const [matchLeague, setMatchLeague] = useState('')
    const [matchSeason, setMatchSeason] = useState('')
    const [matchTeam, setMatchTeam] = useState('')

    // Sort state for the team breakdown table (client-side sort)
    const [teamSort, setTeamSort] = useState<TeamSort>('matches')

    // ===== DATA QUERIES =====

    /** Basic referee info (name, country) */
    const refereeQ = useQuery({ queryKey: ['referee', refereeId], queryFn: () => getReferee(refereeId) })

    /**
     * Aggregate stats for this referee (same query as the league table, filtered to one referee).
     * Returns a single-element array since limit=1 and refereeId is specified.
     */
    const statsQ = useQuery({
        queryKey: ['refStats', { refereeId }],
        queryFn: () => getRefereeStats({ refereeId, limit: 1 }),
    })

    /**
     * Per-match history - refetches when filter values change.
     * React Query's queryKey includes the filter values, so changing any filter
     * triggers an automatic refetch with the new parameters.
     */
    const matchesQ = useQuery({
        queryKey: ['refereeMatches', refereeId, matchLeague, matchSeason, matchTeam],
        queryFn: () => getRefereeMatches(refereeId, {
            league: matchLeague ? Number(matchLeague) : undefined,
            season: matchSeason ? Number(matchSeason) : undefined,
            teamId: matchTeam ? Number(matchTeam) : undefined,
            limit: 200,
        }),
    })

    /** Per-team breakdown (cards/fouls per team this referee has officiated). */
    const teamsQ = useQuery({
        queryKey: ['refereeTeamBreakdown', refereeId],
        queryFn: () => getRefereeTeamBreakdown(refereeId),
    })

    /** List of teams this referee has officiated (for the team filter dropdown). */
    const teamOptionsQ = useQuery({
        queryKey: ['refereeTeamOptions', refereeId],
        queryFn: () => getRefereeTeamOptions(refereeId),
    })

    /** Shared lookup data for filter dropdowns (cached across pages). */
    const leaguesQ = useQuery({ queryKey: ['leagues'], queryFn: getLeagues })
    const seasonsQ = useQuery({ queryKey: ['seasons'], queryFn: getSeasons })

    // Extract the single stats row (or undefined if not yet loaded)
    const stat = statsQ.data?.[0]

    /**
     * Client-side sort of the team breakdown table.
     * Sorting is done in-memory because the dataset (teams per referee) is small
     * enough that a server round-trip would add unnecessary latency.
     */
    const sortedTeams = useMemo(() => {
        const rows = teamsQ.data ?? []
        const copy = [...rows]
        copy.sort((a, b) => getTeamSortVal(b, teamSort) - getTeamSortVal(a, teamSort))
        return copy
    }, [teamsQ.data, teamSort])

    /**
     * Derive country or primary league info for the referee header.
     * If the referee record has a country field, use it directly.
     * Otherwise, infer the primary league from match data (the league
     * with the most matches) - useful for referees where the API didn't
     * provide nationality information.
     */
    const derivedInfo = useMemo(() => {
        const ref = refereeQ.data
        if (!ref) return null
        if (ref.country) return ref.country
        const matches = matchesQ.data ?? []
        if (matches.length === 0) return null
        // Count matches per league to find the most common one
        const leagueCounts = new Map<string, number>()
        for (const m of matches) {
            if (m.leagueName) leagueCounts.set(m.leagueName, (leagueCounts.get(m.leagueName) ?? 0) + 1)
        }
        if (leagueCounts.size === 0) return null
        return [...leagueCounts.entries()].sort((a, b) => b[1] - a[1])[0][0]
    }, [refereeQ.data, matchesQ.data])

    // Loading and error states
    if (refereeQ.isLoading) return <div className="empty-state">Loading…</div>
    if (refereeQ.isError) return <div className="empty-state" style={{ color: 'var(--danger)' }}>Error loading referee.</div>

    const ref = refereeQ.data!

    return (
        <div>
            {/* ===== PAGE HEADER ===== */}
            <div className="page-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <Link to="/" className="btn btn-secondary btn-sm">← Back</Link>
                    <div>
                        <h1>{ref.name}</h1>
                        {/* Show country if available, otherwise show the inferred primary league */}
                        {derivedInfo && (
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                                {ref.country ? ref.country : <>Primary league: {derivedInfo}</>}
                            </p>
                        )}
                    </div>
                </div>
            </div>

            {/* ===== CAREER OVERVIEW STATS ===== */}
            {/* Grid of stat boxes showing aggregate metrics across all matches */}
            {stat && (
                <div className="card" style={{ marginBottom: '1.5rem' }}>
                    <div className="card-header"><h2>Career Overview</h2></div>
                    <div className="card-body">
                        <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
                            <StatBox label="Matches" value={stat.matches} />
                            {/* Cards/Match is the primary bias metric - highlighted with accent colour */}
                            <StatBox label="Cards/Match" value={Number(stat.cardsPerMatch).toFixed(2)} accent />
                            <StatBox label="Fouls/Match" value={stat.matches ? (stat.totalFouls / stat.matches).toFixed(2) : '0'} />
                            <StatBox label="Total Cards" value={stat.totalCards} />
                            {/* Home vs Away cards - the core bias indicator.
                                A consistent imbalance here suggests home-team favoritism. */}
                            <StatBox label="Home Cards" value={stat.homeCards} />
                            <StatBox label="Away Cards" value={stat.awayCards} />
                            <StatBox label="Yellows" value={stat.totalYellows} />
                            <StatBox label="Reds" value={stat.totalReds} />
                            <StatBox label="Total Fouls" value={stat.totalFouls} />
                            <StatBox label="Penalties" value={stat.penalties} />
                        </div>
                    </div>
                </div>
            )}

            <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: '1fr 1fr' }}>
                {/* ===== MATCHES TABLE (left column) ===== */}
                <div className="card">
                    <div className="card-header">
                        <h2>Matches ({matchesQ.data?.length ?? 0})</h2>
                        {matchesQ.isFetching && <span style={{ fontSize: '0.6875rem', color: 'var(--accent)' }}>Refreshing…</span>}
                    </div>
                    <div className="card-body" style={{ paddingBottom: '0.5rem' }}>
                        {/* Filter bar - each filter change updates the queryKey, triggering a refetch */}
                        <div className="filter-bar" style={{ marginBottom: '1rem' }}>
                            <label className="field">
                                <span>League</span>
                                <select value={matchLeague} onChange={(e) => setMatchLeague(e.target.value)}>
                                    <option value="">All</option>
                                    {(leaguesQ.data ?? []).map((l) => (
                                        <option key={l.id} value={l.id}>{l.name}</option>
                                    ))}
                                </select>
                            </label>
                            <label className="field">
                                <span>Season</span>
                                <select value={matchSeason} onChange={(e) => setMatchSeason(e.target.value)}>
                                    <option value="">All</option>
                                    {(seasonsQ.data ?? []).map((s) => (
                                        <option key={s.year} value={s.year}>{s.label}</option>
                                    ))}
                                </select>
                            </label>
                            <label className="field">
                                <span>Team</span>
                                <select value={matchTeam} onChange={(e) => setMatchTeam(e.target.value)}>
                                    <option value="">All</option>
                                    {(teamOptionsQ.data ?? []).map((t) => (
                                        <option key={t.id} value={t.id}>{t.name}</option>
                                    ))}
                                </select>
                            </label>
                        </div>
                    </div>

                    {/* Scrollable match history table */}
                    <div className="data-table-wrap" style={{ maxHeight: '500px' }}>
                        <table className="data-table">
                            <thead>
                            <tr>
                                <th>Date</th>
                                <th>Match</th>
                                <th>League</th>
                                <th className="num">Cards</th>
                                <th className="num">Fouls</th>
                                <th className="num">Pens</th>
                            </tr>
                            </thead>
                            <tbody>
                            {(matchesQ.data ?? []).map((m) => {
                                // Calculate per-match totals from the home/away splits
                                const totalCards = Number(m.homeYellows) + Number(m.awayYellows)
                                    + Number(m.homeReds) + Number(m.awayReds)
                                const totalFouls = Number(m.homeFouls) + Number(m.awayFouls)
                                return (
                                    <tr key={m.fixtureId}>
                                        <td style={{ whiteSpace: 'nowrap', fontSize: '0.75rem' }}>
                                            {m.kickoff ? new Date(m.kickoff).toLocaleDateString('en-GB', {
                                                day: '2-digit', month: 'short', year: '2-digit'
                                            }) : '-'}
                                        </td>
                                        <td>
                                            {/* Link to the full match detail page */}
                                            <Link to={`/match/${m.fixtureId}`} className="match-link">
                                                {m.homeTeamName} vs {m.awayTeamName}
                                            </Link>
                                        </td>
                                        <td style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                            {m.leagueName ?? '-'}
                                        </td>
                                        <td className="num highlight">{totalCards}</td>
                                        <td className="num">{totalFouls}</td>
                                        <td className="num">{m.penalties}</td>
                                    </tr>
                                )
                            })}
                            </tbody>
                        </table>
                        {matchesQ.data && matchesQ.data.length === 0 && (
                            <div className="empty-state">No matches found for the selected filters.</div>
                        )}
                    </div>
                </div>

                {/* ===== TEAM BREAKDOWN TABLE (right column) ===== */}
                {/*
                 * This is the most important table for bias analysis.
                 * It shows how many cards/fouls each team received when
                 * this referee officiated. A team receiving significantly
                 * more cards/match than others is a potential bias signal.
                 */}
                <div className="card">
                    <div className="card-header">
                        <h2>Team Breakdown</h2>
                        {/* Client-side sort selector */}
                        <select
                            value={teamSort}
                            onChange={(e) => setTeamSort(e.target.value as TeamSort)}
                            style={{
                                background: 'var(--bg-secondary)', border: '1px solid var(--border)',
                                borderRadius: '8px', padding: '0.25rem 0.5rem', color: 'var(--text-primary)',
                                fontSize: '0.75rem', fontFamily: 'inherit',
                            }}
                        >
                            <option value="matches">Sort: Matches</option>
                            <option value="cards">Sort: Cards</option>
                            <option value="cardsPerMatch">Sort: Cards/M</option>
                            <option value="fouls">Sort: Fouls</option>
                            <option value="penalties">Sort: Penalties</option>
                        </select>
                    </div>

                    <div className="data-table-wrap" style={{ maxHeight: '500px' }}>
                        <table className="data-table">
                            <thead>
                            <tr>
                                <th>Team</th>
                                <th className="num">Matches</th>
                                <th className="num">Cards</th>
                                <th className="num">Cards/M</th>
                                <th className="num">Fouls</th>
                                <th className="num">Yellows</th>
                                <th className="num">Reds</th>
                                <th className="num">Pens</th>
                            </tr>
                            </thead>
                            <tbody>
                            {sortedTeams.map((t) => (
                                <tr key={t.teamId}>
                                    <td className="name">{t.teamName}</td>
                                    <td className="num">{t.matches}</td>
                                    <td className="num highlight">{t.cards}</td>
                                    <td className="num">{Number(t.cardsPerMatch).toFixed(2)}</td>
                                    <td className="num">{t.fouls}</td>
                                    <td className="num">{t.yellows}</td>
                                    <td className="num">{t.reds}</td>
                                    <td className="num">{t.penalties}</td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                        {teamsQ.data && teamsQ.data.length === 0 && (
                            <div className="empty-state">No team data available.</div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

/** Reusable stat box for the career overview grid. */
function StatBox({ label, value, accent }: { label: string; value: string | number; accent?: boolean }) {
    return (
        <div className={`stat-box${accent ? ' accent' : ''}`}>
            <div className="label">{label}</div>
            <div className="value">{value}</div>
        </div>
    )
}

/**
 * Extract the numeric sort value from a team breakdown row.
 * Used by the client-side sort in the team breakdown table.
 * All sort operations are descending (highest value first).
 */
function getTeamSortVal(t: RefereeTeamBreakdown, key: TeamSort): number {
    switch (key) {
        case 'matches': return t.matches
        case 'cards': return t.cards
        case 'cardsPerMatch': return Number(t.cardsPerMatch)
        case 'fouls': return t.fouls
        case 'penalties': return t.penalties
    }
}