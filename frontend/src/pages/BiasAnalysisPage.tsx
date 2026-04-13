import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getBiasIndex, getLeagues, getSeasons, type BiasIndexResult } from '../api/referee'
import { BiasDonut, RefereeAvatar, zScoreClass, formatZScore } from '../components/RefereeVisuals'
import { downloadCsv } from '../lib/csvExport'

/**
 * BiasAnalysisPage
 *
 * Displays a leaderboard of referees ranked by their bias index, with the
 * full statistical breakdown visible inline (z-scores for cards per match
 * and home-card-percentage, shrunk values, league baselines).
 *
 * The bias index is computed server-side using
 *   - League wide baselines (mean + std dev across qualifying referees)
 *   - Bayesian shrinkage (k=10) to handle small sample sizes
 *   - Z-scores combined via Euclidean distance, scaled to 0-10
 */

export default function BiasAnalysisPage() {
    const [league, setLeague] = useState('')
    const [season, setSeason] = useState('')
    const [minMatches, setMinMatches] = useState(5)

    const leaguesQ = useQuery({ queryKey: ['leagues'], queryFn: getLeagues })
    const seasonsQ = useQuery({ queryKey: ['seasons'], queryFn: getSeasons })

    const biasQ = useQuery({
        queryKey: ['biasIndex', { league, season, minMatches }],
        queryFn: () => getBiasIndex({
            league: league ? Number(league) : undefined,
            season: season ? Number(season) : undefined,
            minMatches,
        }),
    })

    const baseline = biasQ.data?.baseline ?? null
    const referees = biasQ.data?.referees ?? []

    return (
        <div>
            {/* ===== HEADER ===== */}
            <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                <div>
                    <h1 className="page-title">Bias Analysis</h1>
                    <p className="page-subtitle">
                        Referees ranked by statistical deviation from league norms,
                        using z-scores with Bayesian shrinkage for small sample sizes.
                    </p>
                </div>
                <button
                    className="btn btn-secondary btn-sm"
                    disabled={referees.length === 0}
                    onClick={() => {
                        // Resolve the active league filter to a readable name for the CSV
                        const leagueName = league
                            ? (leaguesQ.data?.find(l => String(l.id) === league)?.name ?? `League ${league}`)
                            : 'All Leagues'
                        const seasonLabel = season
                            ? (seasonsQ.data?.find(s => String(s.year) === season)?.label ?? season)
                            : 'All Seasons'
                        // Build rows with explicit rank, league, season fields for the CSV
                        const rankedRows = referees.map((r, i) => ({
                            rank: i + 1,
                            league: leagueName,
                            season: seasonLabel,
                            ...r,
                        }))
                        downloadCsv(
                            `bias-index-${new Date().toISOString().slice(0, 10)}`,
                            rankedRows,
                            [
                                { header: 'Rank', value: r => r.rank },
                                { header: 'Primary League', value: r => r.primaryLeague ?? 'Unknown' },
                                { header: 'Season', value: r => r.season },
                                { header: 'Referee', value: r => r.refereeName },
                                { header: 'Matches', value: r => r.matches },
                                { header: 'Cards/Match', value: r => r.cardsPerMatch },
                                { header: 'Home Card %', value: r => r.homeCardPct },
                                { header: 'Shrunk Cards/Match', value: r => r.shrunkCpm },
                                { header: 'Shrunk Home Card %', value: r => r.shrunkHomeCardPct },
                                { header: 'Cards/M Z-Score', value: r => r.cpmZScore },
                                { header: 'Home % Z-Score', value: r => r.homeCardPctZScore },
                                { header: 'Bias Index', value: r => r.biasIndex },
                            ]
                        )
                    }}
                >
                    ⬇ Export CSV
                </button>
            </div>

            {/* ===== FILTERS ===== */}
            <div className="card" style={{ marginBottom: '1.5rem' }}>
                <div className="card-body">
                    <div className="filter-bar">
                        <label className="field">
                            <span>League</span>
                            <select value={league} onChange={e => setLeague(e.target.value)}>
                                <option value="">All Leagues</option>
                                {leaguesQ.data?.map(l => (
                                    <option key={l.id} value={l.id}>{l.name}</option>
                                ))}
                            </select>
                        </label>
                        <label className="field">
                            <span>Season</span>
                            <select value={season} onChange={e => setSeason(e.target.value)}>
                                <option value="">All Seasons</option>
                                {seasonsQ.data?.map(s => (
                                    <option key={s.year} value={s.year}>{s.label}</option>
                                ))}
                            </select>
                        </label>
                        <label className="field">
                            <span>Min Matches</span>
                            <input
                                type="number" min="1" max="50"
                                value={minMatches}
                                onChange={e => setMinMatches(Math.max(1, Number(e.target.value) || 5))}
                            />
                        </label>
                    </div>
                </div>
            </div>

            {/* ===== LEAGUE BASELINE CARD ===== */}
            {baseline && (
                <div className="card" style={{ marginBottom: '1.5rem' }}>
                    <div className="card-header">
                        <h2>League Baseline</h2>
                        <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                            {baseline.refereesAnalysed} referees analysed
                            {baseline.minMatchesThreshold > 1 && ` (min ${baseline.minMatchesThreshold} matches)`}
                        </span>
                    </div>
                    <div className="card-body">
                        <div className="baseline-grid">
                            <div className="baseline-stat">
                                <div className="baseline-label">Mean Cards/Match</div>
                                <div className="baseline-value">{baseline.meanCardsPerMatch.toFixed(2)}</div>
                                <div className="baseline-detail">σ = {baseline.stdCardsPerMatch.toFixed(2)}</div>
                            </div>
                            <div className="baseline-stat">
                                <div className="baseline-label">Mean Home Card %</div>
                                <div className="baseline-value">{baseline.meanHomeCardPct.toFixed(1)}%</div>
                                <div className="baseline-detail">σ = {baseline.stdHomeCardPct.toFixed(2)}</div>
                            </div>
                            <div className="baseline-method">
                                <div className="baseline-label">Method</div>
                                <div className="baseline-method-text">
                                    Bayesian shrinkage (k=10) + z-scores combined
                                    via Euclidean distance, scaled to 0–10.
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ===== LEADERBOARD ===== */}
            <div className="card">
                <div className="card-header">
                    <h2>Leaderboard</h2>
                    {biasQ.isFetching && (
                        <span style={{ fontSize: '0.6875rem', color: 'var(--accent)' }}>Refreshing…</span>
                    )}
                </div>

                {biasQ.isLoading && <div className="empty-state">Computing bias indices…</div>}
                {biasQ.isError && (
                    <div style={{ padding: '1rem', fontSize: '0.8125rem', color: 'var(--danger)' }}>
                        Error loading bias data.
                    </div>
                )}

                {biasQ.data && referees.length === 0 && (
                    <div className="empty-state">
                        No referees meet the minimum match threshold for the current filters.
                    </div>
                )}

                {referees.length > 0 && (
                    <div className="bias-leaderboard">
                        {referees.map((r, i) => (
                            <BiasLeaderboardRow key={r.refereeId} rank={i + 1} result={r} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}

// ======================== LEADERBOARD ROW ========================

function BiasLeaderboardRow({ rank, result }: { rank: number; result: BiasIndexResult }) {
    return (
        <Link to={`/referee/${result.refereeId}`} className="bias-row">
            <div className="bias-row-rank">#{rank}</div>
            <RefereeAvatar name={result.refereeName} size={44} />
            <div className="bias-row-info">
                <div className="bias-row-name">{result.refereeName}</div>
                <div className="bias-row-meta">{result.matches} matches</div>
            </div>

            <div className="bias-row-metric">
                <div className="bias-row-metric-label">Cards/match</div>
                <div className="bias-row-metric-value">{result.cardsPerMatch.toFixed(2)}</div>
                <div className={`bias-row-metric-z ${zScoreClass(result.cpmZScore)}`}>
                    {formatZScore(result.cpmZScore)}
                </div>
            </div>

            <div className="bias-row-metric">
                <div className="bias-row-metric-label">Home card %</div>
                <div className="bias-row-metric-value">{result.homeCardPct.toFixed(1)}%</div>
                <div className={`bias-row-metric-z ${zScoreClass(result.homeCardPctZScore)}`}>
                    {formatZScore(result.homeCardPctZScore)}
                </div>
            </div>

            <div className="bias-row-donut">
                <BiasDonut value={result.biasIndex} size={56} />
            </div>
        </Link>
    )
}
