import { useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
    getReferee, getRefereeStats, getRefereeMatches,
    getRefereeTeamBreakdown, getRefereeTeamOptions,
    getLeagues, getSeasons, getBiasIndex,
    type RefereeStats, type RefereeTeamBreakdown, type BiasIndexResult,
} from '../api/referee'

/**
 * RefereePage - detailed profile for a single referee.
 *
 * Visual design:
 *   - Avatar circle with initials + bias index donut gauge
 *   - Semantic stat colours (red for reds, amber for yellows, green for home)
 *   - Home/away split bar showing card distribution
 *   - Sparkline showing cards-per-match trend over recent matches
 *   - Team breakdown with heatmap-tinted cells
 */

type TeamSort = 'matches' | 'cards' | 'cardsPerMatch' | 'fouls' | 'penalties'

// ======================== HELPER COMPONENTS ========================

/** Initials avatar circle. Generates a consistent colour from the name. */
function RefereeAvatar({ name, size = 64 }: { name: string; size?: number }) {
    const initials = name.split(' ')
        .filter(Boolean)
        .map(w => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()

    // Generate a hue from the name for a unique-ish colour
    let hash = 0
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
    const hue = Math.abs(hash) % 360

    return (
        <div
            className="referee-avatar"
            style={{
                width: size,
                height: size,
                fontSize: size * 0.35,
                background: `hsl(${hue}, 45%, 35%)`,
                border: `3px solid hsl(${hue}, 45%, 50%)`,
            }}
        >
            {initials}
        </div>
    )
}

/** Bias index donut gauge (0–10 scale). */
function BiasDonut({ value, size = 72 }: { value: number; size?: number }) {
    const clamped = Math.max(0, Math.min(10, value))
    const pct = clamped / 10
    const radius = (size - 10) / 2
    const circumference = 2 * Math.PI * radius
    const offset = circumference * (1 - pct)

    // Green (low bias) → amber → red (high bias)
    const hue = (1 - pct) * 120 // 120=green, 60=yellow, 0=red
    const colour = `hsl(${hue}, 80%, 55%)`

    return (
        <div className="bias-donut" style={{ width: size, height: size }}>
            <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
                <circle
                    cx={size / 2} cy={size / 2} r={radius}
                    fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={5}
                />
                <circle
                    cx={size / 2} cy={size / 2} r={radius}
                    fill="none" stroke={colour} strokeWidth={5}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
            </svg>
            <div className="bias-donut-value" style={{ color: colour }}>
                {clamped.toFixed(1)}
            </div>
        </div>
    )
}

/** Home/Away split bar showing card distribution. */
function SplitBar({ home, away }: { home: number; away: number }) {
    const total = home + away
    if (total === 0) return null
    const homePct = (home / total) * 100

    return (
        <div className="split-bar-container">
            <div className="split-bar-label">Home vs away card split</div>
            <div className="split-bar">
                <div className="split-bar-home" style={{ width: `${homePct}%` }}>
                    Home {home}
                </div>
                <div className="split-bar-away" style={{ width: `${100 - homePct}%` }}>
                    Away {away}
                </div>
            </div>
        </div>
    )
}

/** SVG sparkline showing cards-per-match trend. */
function Sparkline({ dataPoints, average }: { dataPoints: number[]; average: number }) {
    if (dataPoints.length < 2) return null

    const width = 500
    const height = 80
    const padY = 10
    const max = Math.max(...dataPoints, average) + 1
    const min = Math.max(0, Math.min(...dataPoints, average) - 1)
    const range = max - min || 1

    const points = dataPoints.map((v, i) => {
        const x = (i / (dataPoints.length - 1)) * width
        const y = padY + ((max - v) / range) * (height - 2 * padY)
        return { x, y, v }
    })

    const avgY = padY + ((max - average) / range) * (height - 2 * padY)
    const polyline = points.map(p => `${p.x},${p.y}`).join(' ')

    return (
        <div className="sparkline-container">
            <div className="sparkline-label">
                Cards per match — last {dataPoints.length} matches
            </div>
            <svg viewBox={`0 0 ${width} ${height}`} className="sparkline-svg">
                {/* Average dashed line */}
                <line
                    x1={0} y1={avgY} x2={width} y2={avgY}
                    stroke="rgba(255,255,255,0.2)" strokeWidth={1}
                    strokeDasharray="6,4"
                />
                <text
                    x={width - 4} y={avgY - 4}
                    fill="rgba(255,255,255,0.35)" fontSize={11}
                    textAnchor="end" fontFamily="inherit"
                >
                    avg {average.toFixed(1)}
                </text>

                {/* Line */}
                <polyline
                    points={polyline}
                    fill="none" stroke="#60a5fa" strokeWidth={2}
                    strokeLinejoin="round"
                />

                {/* Dots */}
                {points.map((p, i) => (
                    <circle key={i} cx={p.x} cy={p.y} r={3} fill="#60a5fa" />
                ))}
            </svg>
        </div>
    )
}

// ======================== MAIN COMPONENT ========================

export default function RefereePage() {
    const { id } = useParams<{ id: string }>()
    const refereeId = Number(id)

    const [matchLeague, setMatchLeague] = useState('')
    const [matchSeason, setMatchSeason] = useState('')
    const [matchTeam, setMatchTeam] = useState('')
    const [teamSort, setTeamSort] = useState<TeamSort>('matches')

    // ===== DATA QUERIES =====
    const refereeQ = useQuery({ queryKey: ['referee', refereeId], queryFn: () => getReferee(refereeId) })

    const statsQ = useQuery({
        queryKey: ['refStats', { refereeId }],
        queryFn: () => getRefereeStats({ refereeId, limit: 1 }),
    })

    const matchesQ = useQuery({
        queryKey: ['refereeMatches', refereeId, matchLeague, matchSeason, matchTeam],
        queryFn: () => getRefereeMatches(refereeId, {
            league: matchLeague ? Number(matchLeague) : undefined,
            season: matchSeason ? Number(matchSeason) : undefined,
            teamId: matchTeam ? Number(matchTeam) : undefined,
            limit: 200,
        }),
    })

    const teamsQ = useQuery({
        queryKey: ['refereeTeamBreakdown', refereeId],
        queryFn: () => getRefereeTeamBreakdown(refereeId),
    })

    const teamOptionsQ = useQuery({
        queryKey: ['refereeTeamOptions', refereeId],
        queryFn: () => getRefereeTeamOptions(refereeId),
    })

    const leaguesQ = useQuery({ queryKey: ['leagues'], queryFn: getLeagues })
    const seasonsQ = useQuery({ queryKey: ['seasons'], queryFn: getSeasons })

    /** Fetch bias index data — uses the same league/season context as this referee's primary league. */
    const biasQ = useQuery({
        queryKey: ['biasIndex'],
        queryFn: () => getBiasIndex({ minMatches: 5 }),
    })

    const stat = statsQ.data?.[0]

    /** Look up this referee's bias result from the league-wide computation. */
    const biasResult = useMemo(() => {
        if (!biasQ.data) return null
        return biasQ.data.referees.find(r => r.refereeId === refereeId) ?? null
    }, [biasQ.data, refereeId])

    const baseline = biasQ.data?.baseline ?? null

    const sortedTeams = useMemo(() => {
        const rows = teamsQ.data ?? []
        const copy = [...rows]
        copy.sort((a, b) => getTeamSortVal(b, teamSort) - getTeamSortVal(a, teamSort))
        return copy
    }, [teamsQ.data, teamSort])

    /** Derive primary league from match data. */
    const primaryLeague = useMemo(() => {
        const matches = matchesQ.data ?? []
        if (matches.length === 0) return null
        const counts = new Map<string, number>()
        for (const m of matches) {
            if (m.leagueName) counts.set(m.leagueName, (counts.get(m.leagueName) ?? 0) + 1)
        }
        if (counts.size === 0) return null
        return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0]
    }, [matchesQ.data])

    /** Build sparkline data from most recent matches (cards per match). */
    const sparklineData = useMemo(() => {
        const matches = matchesQ.data ?? []
        // Take the last 20 matches (they come newest-first, reverse for chronological)
        const recent = matches.slice(0, 20).reverse()
        return recent.map(m =>
            Number(m.homeYellows) + Number(m.awayYellows) +
            Number(m.homeReds) + Number(m.awayReds)
        )
    }, [matchesQ.data])

    /** Compute team average cards/match for heatmap tinting. */
    const teamAvgCpm = useMemo(() => {
        const teams = teamsQ.data ?? []
        if (teams.length === 0) return 0
        const total = teams.reduce((sum, t) => sum + Number(t.cardsPerMatch), 0)
        return total / teams.length
    }, [teamsQ.data])

    if (refereeQ.isLoading) return <div className="empty-state">Loading…</div>
    if (refereeQ.isError) return <div className="empty-state" style={{ color: 'var(--danger)' }}>Error loading referee.</div>

    const ref = refereeQ.data!

    return (
        <div>
            {/* ===== BACK BUTTON ===== */}
            <div style={{ marginBottom: '1rem' }}>
                <Link to="/" className="btn btn-secondary btn-sm">← Back</Link>
            </div>

            {/* ===== PROFILE CARD ===== */}
            <div className="referee-profile-card">
                <div className="referee-profile-header">
                    <RefereeAvatar name={ref.name} size={72} />
                    <div className="referee-profile-info">
                        <h1 className="referee-profile-name">{ref.name}</h1>
                        <p className="referee-profile-meta">
                            {ref.country ?? primaryLeague ?? ''}
                            {stat ? ` · ${stat.matches} matches` : ''}
                        </p>
                    </div>
                    {biasResult && (
                        <div className="referee-profile-bias">
                            <div className="bias-label">BIAS INDEX</div>
                            <BiasDonut value={biasResult.biasIndex} size={72} />
                        </div>
                    )}
                </div>

                {stat && (
                    <div className="referee-profile-body">
                        {/* Z-score context bar (if bias data available) */}
                        {biasResult && baseline && (
                            <div className="bias-context">
                                <div className="bias-context-row">
                                    <span className="bias-context-label">Cards/match z-score</span>
                                    <span className={`bias-z ${zScoreClass(biasResult.cpmZScore)}`}>
                                        {biasResult.cpmZScore > 0 ? '+' : ''}{biasResult.cpmZScore.toFixed(2)}σ
                                    </span>
                                    <span className="bias-context-detail">
                                        {biasResult.shrunkCpm.toFixed(2)} shrunk · league avg {baseline.meanCardsPerMatch.toFixed(2)}
                                    </span>
                                </div>
                                <div className="bias-context-row">
                                    <span className="bias-context-label">Home card % z-score</span>
                                    <span className={`bias-z ${zScoreClass(biasResult.homeCardPctZScore)}`}>
                                        {biasResult.homeCardPctZScore > 0 ? '+' : ''}{biasResult.homeCardPctZScore.toFixed(2)}σ
                                    </span>
                                    <span className="bias-context-detail">
                                        {biasResult.shrunkHomeCardPct.toFixed(1)}% shrunk · league avg {baseline.meanHomeCardPct.toFixed(1)}%
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Stat boxes with semantic colours */}
                        <div className="profile-stat-grid">
                            <div className="profile-stat">
                                <div className="profile-stat-label">Cards/match</div>
                                <div className="profile-stat-value">{Number(stat.cardsPerMatch).toFixed(2)}</div>
                            </div>
                            <div className="profile-stat">
                                <div className="profile-stat-label">Fouls/match</div>
                                <div className="profile-stat-value">
                                    {stat.matches ? (stat.totalFouls / stat.matches).toFixed(1) : '0'}
                                </div>
                            </div>
                            <div className="profile-stat">
                                <div className="profile-stat-label">Penalties</div>
                                <div className="profile-stat-value">{stat.penalties}</div>
                            </div>
                            <div className="profile-stat profile-stat-red">
                                <div className="profile-stat-label">Red cards</div>
                                <div className="profile-stat-value">{stat.totalReds}</div>
                            </div>
                        </div>

                        {/* Home/Away split bar */}
                        <SplitBar home={Number(stat.homeCards)} away={Number(stat.awayCards)} />

                        {/* Sparkline */}
                        {sparklineData.length >= 2 && (
                            <Sparkline
                                dataPoints={sparklineData}
                                average={Number(stat.cardsPerMatch)}
                            />
                        )}
                    </div>
                )}
            </div>

            {/* ===== DETAILED STATS ===== */}
            {stat && (
                <div className="card" style={{ marginTop: '1.5rem', marginBottom: '1.5rem' }}>
                    <div className="card-header"><h2>Full Statistics</h2></div>
                    <div className="card-body">
                        <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
                            <StatBox label="Matches" value={stat.matches} />
                            <StatBox label="Cards/Match" value={Number(stat.cardsPerMatch).toFixed(2)} accent />
                            <StatBox label="Total Cards" value={stat.totalCards} />
                            <StatBox label="Home Cards" value={stat.homeCards} variant="home" />
                            <StatBox label="Away Cards" value={stat.awayCards} variant="away" />
                            <StatBox label="Yellows" value={stat.totalYellows} variant="yellow" />
                            <StatBox label="Reds" value={stat.totalReds} variant="red" />
                            <StatBox label="Total Fouls" value={stat.totalFouls} />
                            <StatBox label="Penalties" value={stat.penalties} />
                        </div>
                    </div>
                </div>
            )}

            <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: '1fr 1fr' }}>
                {/* ===== MATCHES TABLE ===== */}
                <div className="card">
                    <div className="card-header">
                        <h2>Matches ({matchesQ.data?.length ?? 0})</h2>
                        {matchesQ.isFetching && <span style={{ fontSize: '0.6875rem', color: 'var(--accent)' }}>Refreshing…</span>}
                    </div>
                    <div className="card-body" style={{ paddingBottom: '0.5rem' }}>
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

                {/* ===== TEAM BREAKDOWN TABLE (with heatmap tinting) ===== */}
                <div className="card">
                    <div className="card-header">
                        <h2>Team Breakdown</h2>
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
                            {sortedTeams.map((t) => {
                                const cpm = Number(t.cardsPerMatch)
                                return (
                                    <tr key={t.teamId}>
                                        <td className="name">{t.teamName}</td>
                                        <td className="num">{t.matches}</td>
                                        <td className="num highlight">{t.cards}</td>
                                        <td className={`num ${heatmapClass(cpm, teamAvgCpm)}`}>
                                            {cpm.toFixed(2)}
                                        </td>
                                        <td className="num">{t.fouls}</td>
                                        <td className="num cell-yellow">{t.yellows}</td>
                                        <td className={`num ${Number(t.reds) > 0 ? 'cell-red' : ''}`}>{t.reds}</td>
                                        <td className="num">{t.penalties}</td>
                                    </tr>
                                )
                            })}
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

// ======================== HELPERS ========================

/** Stat box with optional colour variant. */
function StatBox({ label, value, accent, variant }: {
    label: string; value: string | number; accent?: boolean
    variant?: 'home' | 'away' | 'yellow' | 'red'
}) {
    let className = 'stat-box'
    if (accent) className += ' accent'
    if (variant) className += ` stat-${variant}`
    return (
        <div className={className}>
            <div className="label">{label}</div>
            <div className="value">{value}</div>
        </div>
    )
}

/** Return a CSS class for heatmap-tinting a cell based on deviation from average. */
function heatmapClass(value: number, average: number): string {
    if (average === 0) return ''
    const ratio = value / average
    if (ratio >= 1.4) return 'heat-high'
    if (ratio >= 1.15) return 'heat-med'
    if (ratio <= 0.7) return 'heat-low'
    return ''
}

function getTeamSortVal(t: RefereeTeamBreakdown, key: TeamSort): number {
    switch (key) {
        case 'matches': return t.matches
        case 'cards': return t.cards
        case 'cardsPerMatch': return Number(t.cardsPerMatch)
        case 'fouls': return t.fouls
        case 'penalties': return t.penalties
    }
}

/** Return a CSS class based on z-score magnitude for colour coding. */
function zScoreClass(z: number): string {
    const abs = Math.abs(z)
    if (abs >= 2.0) return 'z-extreme'
    if (abs >= 1.0) return 'z-notable'
    return 'z-normal'
}
