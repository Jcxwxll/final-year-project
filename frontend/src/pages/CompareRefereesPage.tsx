import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
    getReferees, getRefereeStats, getBiasIndex,
    type RefereeStats, type BiasIndexResult,
} from '../api/referee'
import {
    RefereeAvatar, BiasDonut, SplitBar,
    zScoreClass, formatZScore,
} from '../components/RefereeVisuals'

/**
 * CompareRefereesPage — pick two referees and view their stats side by side.
 *
 * Useful for the dissertation analysis chapter when picking illustrative
 * examples (e.g. comparing the most "biased" referee with a "neutral" one,
 * or comparing two referees from the same league).
 */

export default function CompareRefereesPage() {
    const [refereeAId, setRefereeAId] = useState<string>('')
    const [refereeBId, setRefereeBId] = useState<string>('')

    const refereesQ = useQuery({ queryKey: ['referees'], queryFn: getReferees })

    const statsAQ = useQuery({
        queryKey: ['refStats', { refereeId: refereeAId }],
        queryFn: () => getRefereeStats({ refereeId: Number(refereeAId), limit: 1 }),
        enabled: !!refereeAId,
    })

    const statsBQ = useQuery({
        queryKey: ['refStats', { refereeId: refereeBId }],
        queryFn: () => getRefereeStats({ refereeId: Number(refereeBId), limit: 1 }),
        enabled: !!refereeBId,
    })

    /** Bias index data for both referees (single fetch covers all). */
    const biasQ = useQuery({
        queryKey: ['biasIndex'],
        queryFn: () => getBiasIndex({ minMatches: 5 }),
    })

    const statA = statsAQ.data?.[0]
    const statB = statsBQ.data?.[0]

    const biasA = useMemo(() => {
        if (!biasQ.data || !refereeAId) return null
        return biasQ.data.referees.find(r => r.refereeId === Number(refereeAId)) ?? null
    }, [biasQ.data, refereeAId])

    const biasB = useMemo(() => {
        if (!biasQ.data || !refereeBId) return null
        return biasQ.data.referees.find(r => r.refereeId === Number(refereeBId)) ?? null
    }, [biasQ.data, refereeBId])

    const refereeOptions = refereesQ.data ?? []

    return (
        <div>
            {/* ===== HEADER ===== */}
            <div className="page-header">
                <h1 className="page-title">Compare Referees</h1>
                <p className="page-subtitle">
                    Pick two referees to view their stats side by side.
                </p>
            </div>

            {/* ===== SELECTORS ===== */}
            <div className="card" style={{ marginBottom: '1.5rem' }}>
                <div className="card-body">
                    <div className="compare-selectors">
                        <label className="field">
                            <span>Referee A</span>
                            <select
                                value={refereeAId}
                                onChange={e => setRefereeAId(e.target.value)}
                            >
                                <option value="">— Select referee —</option>
                                {refereeOptions.map(r => (
                                    <option
                                        key={r.id}
                                        value={r.id}
                                        disabled={String(r.id) === refereeBId}
                                    >
                                        {r.name}{r.country ? ` (${r.country})` : ''}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <div className="compare-vs">vs</div>

                        <label className="field">
                            <span>Referee B</span>
                            <select
                                value={refereeBId}
                                onChange={e => setRefereeBId(e.target.value)}
                            >
                                <option value="">— Select referee —</option>
                                {refereeOptions.map(r => (
                                    <option
                                        key={r.id}
                                        value={r.id}
                                        disabled={String(r.id) === refereeAId}
                                    >
                                        {r.name}{r.country ? ` (${r.country})` : ''}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>
                </div>
            </div>

            {/* ===== EMPTY STATE ===== */}
            {(!refereeAId || !refereeBId) && (
                <div className="empty-state" style={{ padding: '3rem' }}>
                    Select two referees above to begin comparing.
                </div>
            )}

            {/* ===== COMPARISON VIEW ===== */}
            {refereeAId && refereeBId && statA && statB && (
                <div className="compare-grid">
                    <ComparePanel side="left" stat={statA} bias={biasA} />
                    <CompareDivider statA={statA} statB={statB} biasA={biasA} biasB={biasB} />
                    <ComparePanel side="right" stat={statB} bias={biasB} />
                </div>
            )}

            {(refereeAId && statsAQ.isLoading) || (refereeBId && statsBQ.isLoading) ? (
                <div className="empty-state">Loading referee stats…</div>
            ) : null}
        </div>
    )
}

// ======================== PANEL ========================

function ComparePanel({
    side, stat, bias,
}: {
    side: 'left' | 'right'
    stat: RefereeStats
    bias: BiasIndexResult | null
}) {
    const cpm = Number(stat.cardsPerMatch)
    const fpm = stat.matches ? stat.totalFouls / stat.matches : 0
    const homeCards = Number(stat.homeCards)
    const awayCards = Number(stat.awayCards)

    return (
        <div className={`compare-panel compare-${side}`}>
            {/* Avatar + name */}
            <div className="compare-panel-header">
                <RefereeAvatar name={stat.refereeName} size={64} />
                <div className="compare-panel-name">{stat.refereeName}</div>
                <div className="compare-panel-meta">{stat.matches} matches</div>
            </div>

            {/* Bias donut */}
            {bias && (
                <div className="compare-panel-bias">
                    <BiasDonut value={bias.biasIndex} size={88} />
                    <div className="compare-bias-label">BIAS INDEX</div>
                </div>
            )}

            {/* Headline stats */}
            <div className="compare-stat-list">
                <CompareStatRow label="Cards / match" value={cpm.toFixed(2)} />
                <CompareStatRow label="Fouls / match" value={fpm.toFixed(1)} />
                <CompareStatRow label="Total cards" value={String(stat.totalCards)} />
                <CompareStatRow label="Home cards" value={String(homeCards)} colour="home" />
                <CompareStatRow label="Away cards" value={String(awayCards)} colour="away" />
                <CompareStatRow label="Yellows" value={String(stat.totalYellows)} colour="yellow" />
                <CompareStatRow label="Reds" value={String(stat.totalReds)} colour="red" />
                <CompareStatRow label="Penalties" value={String(stat.penalties)} />
            </div>

            {/* Z-score breakdown */}
            {bias && (
                <div className="compare-zscores">
                    <div className="compare-zscore-row">
                        <span className="compare-zscore-label">Cards/m z-score</span>
                        <span className={`bias-z ${zScoreClass(bias.cpmZScore)}`}>
                            {formatZScore(bias.cpmZScore)}
                        </span>
                    </div>
                    <div className="compare-zscore-row">
                        <span className="compare-zscore-label">Home % z-score</span>
                        <span className={`bias-z ${zScoreClass(bias.homeCardPctZScore)}`}>
                            {formatZScore(bias.homeCardPctZScore)}
                        </span>
                    </div>
                </div>
            )}

            {/* Split bar */}
            <SplitBar home={homeCards} away={awayCards} />
        </div>
    )
}

// ======================== STAT ROW ========================

function CompareStatRow({
    label, value, colour,
}: {
    label: string
    value: string
    colour?: 'home' | 'away' | 'yellow' | 'red'
}) {
    const colourClass = colour ? `compare-stat-${colour}` : ''
    return (
        <div className="compare-stat-row">
            <span className="compare-stat-label">{label}</span>
            <span className={`compare-stat-value ${colourClass}`}>{value}</span>
        </div>
    )
}

// ======================== DIVIDER WITH DIFFS ========================

function CompareDivider({
    statA, statB, biasA, biasB,
}: {
    statA: RefereeStats; statB: RefereeStats
    biasA: BiasIndexResult | null; biasB: BiasIndexResult | null
}) {
    const cpmA = Number(statA.cardsPerMatch)
    const cpmB = Number(statB.cardsPerMatch)
    const fpmA = statA.matches ? statA.totalFouls / statA.matches : 0
    const fpmB = statB.matches ? statB.totalFouls / statB.matches : 0

    return (
        <div className="compare-divider">
            <DiffArrow label="Cards/m" a={cpmA} b={cpmB} format={n => n.toFixed(2)} />
            <DiffArrow label="Fouls/m" a={fpmA} b={fpmB} format={n => n.toFixed(1)} />
            <DiffArrow label="Total cards" a={statA.totalCards} b={statB.totalCards} />
            <DiffArrow label="Reds" a={statA.totalReds} b={statB.totalReds} />
            <DiffArrow label="Penalties" a={statA.penalties} b={statB.penalties} />
            {biasA && biasB && (
                <DiffArrow
                    label="Bias index"
                    a={biasA.biasIndex} b={biasB.biasIndex}
                    format={n => n.toFixed(1)}
                />
            )}
        </div>
    )
}

/** Renders an arrow pointing toward the higher value, with the difference. */
function DiffArrow({
    label, a, b, format = (n: number) => String(Math.round(n)),
}: {
    label: string; a: number; b: number; format?: (n: number) => string
}) {
    const diff = Math.abs(a - b)
    const diffStr = format(diff)
    const direction: 'left' | 'right' | 'equal' =
        a > b ? 'left' : b > a ? 'right' : 'equal'

    return (
        <div className="diff-arrow-row">
            <div className="diff-arrow-label">{label}</div>
            <div className="diff-arrow-value">
                <span className="diff-arrow-slot left">
                    {direction === 'left' && '◀'}
                </span>
                <span className="diff-arrow-amount">{diffStr}</span>
                <span className="diff-arrow-slot right">
                    {direction === 'right' && '▶'}
                    {direction === 'equal' && '='}
                </span>
            </div>
        </div>
    )
}
