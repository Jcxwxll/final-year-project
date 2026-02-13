import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { getReferees, getRefereeStats, getLeagues, getSeasons, type RefereeStats, type RefereeSummary } from '../api/referee'

type SortKey =
    | 'matches'
    | 'cardsPerMatch'
    | 'foulsPerMatch'
    | 'totalCards'
    | 'penalties'
    | 'totalFouls'
    | 'homeCards'
    | 'awayCards'

const sortLabels: Record<SortKey, string> = {
    matches: 'Matches',
    cardsPerMatch: 'Cards / Match',
    foulsPerMatch: 'Fouls / Match',
    totalCards: 'Total Cards',
    homeCards: 'Home Cards',
    awayCards: 'Away Cards',
    penalties: 'Penalties',
    totalFouls: 'Total Fouls',
}

export default function RefereeHub() {
    const refereesQ = useQuery({ queryKey: ['referees'], queryFn: getReferees })
    const leaguesQ = useQuery({ queryKey: ['leagues'], queryFn: getLeagues })
    const seasonsQ = useQuery({ queryKey: ['seasons'], queryFn: getSeasons })

    const [search, setSearch] = useState('')
    const [selectedRef, setSelectedRef] = useState<RefereeSummary | null>(null)

    const [fromDate, setFromDate] = useState('')
    const [toDate, setToDate] = useState('')
    const [league, setLeague] = useState('')
    const [season, setSeason] = useState('')
    const [limit, setLimit] = useState('50')
    const [minMatches, setMinMatches] = useState('1')

    const [sortKey, setSortKey] = useState<SortKey>('matches')
    const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')

    const statsQ = useQuery({
        queryKey: [
            'refStats',
            {
                refereeId: selectedRef?.id ?? null,
                fromDate, toDate, league, season, limit,
            },
        ],
        queryFn: () =>
            getRefereeStats({
                refereeId: selectedRef?.id ?? undefined,
                fromDate: fromDate || undefined,
                toDate: toDate || undefined,
                league: league ? Number(league) : undefined,
                season: season ? Number(season) : undefined,
                limit: limit ? Number(limit) : undefined,
            }),
    })

    const filteredRefs = useMemo(() => {
        const q = search.trim().toLowerCase()
        const list = refereesQ.data ?? []
        if (!q) return list
        return list.filter((r) => {
            const name = (r.name ?? '').toLowerCase()
            const country = (r.country ?? '').toLowerCase()
            return name.includes(q) || country.includes(q)
        })
    }, [refereesQ.data, search])

    const sortedStats = useMemo(() => {
        const min = Math.max(1, Number(minMatches) || 1)
        const rows = (statsQ.data ?? []).filter((r) => r.matches >= min)
        const dir = sortDir === 'desc' ? -1 : 1
        const copy = [...rows]
        copy.sort((a, b) => {
            const av = getSortValue(a, sortKey)
            const bv = getSortValue(b, sortKey)
            if (av < bv) return -1 * dir
            if (av > bv) return 1 * dir
            return (a.refereeName ?? '').localeCompare(b.refereeName ?? '')
        })
        return copy
    }, [statsQ.data, sortKey, sortDir, minMatches])

    function clearFilters() {
        setFromDate('')
        setToDate('')
        setLeague('')
        setSeason('')
        setLimit('50')
        setMinMatches('1')
    }

    function toggleSort(key: SortKey) {
        if (sortKey === key) {
            setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
        } else {
            setSortKey(key)
            setSortDir('desc')
        }
    }

    // Build active filter summary
    const activeFilters: string[] = []
    if (league) {
        const l = leaguesQ.data?.find((x) => String(x.id) === league)
        activeFilters.push(l ? l.name : `League ${league}`)
    }
    if (season) {
        const s = seasonsQ.data?.find((x) => String(x.year) === season)
        activeFilters.push(s ? s.label : `Season ${season}`)
    }
    if (fromDate || toDate) {
        activeFilters.push([fromDate, toDate].filter(Boolean).join(' → '))
    }
    if (Number(minMatches) > 1) {
        activeFilters.push(`Min ${minMatches} matches`)
    }

    return (
        <div>
            {/* Page header */}
            <div className="page-header" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}>
                <div>
                    <h1>Referee League Table</h1>
                    <p>Analyse refereeing patterns across Europe's top leagues</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    {selectedRef && (
                        <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                            Viewing: <strong style={{ color: 'var(--accent)' }}>{selectedRef.name}</strong>
                        </span>
                    )}
                    {selectedRef && (
                        <button onClick={() => setSelectedRef(null)} className="btn btn-secondary btn-sm">
                            Clear
                        </button>
                    )}
                </div>
            </div>

            {/* Two-column layout */}
            <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: '340px 1fr' }}>
                {/* Left: Referee sidebar */}
                <div className="card">
                    <div className="card-header">
                        <h2>Referees</h2>
                        <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                            {filteredRefs.length} found
                        </span>
                    </div>
                    <div style={{ padding: '0.75rem' }}>
                        <div className="field">
                            <input
                                placeholder="Search name or country…"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="ref-list">
                        {refereesQ.isLoading && (
                            <div className="empty-state">Loading referees…</div>
                        )}
                        {refereesQ.isError && (
                            <div style={{ padding: '1rem', fontSize: '0.8125rem', color: 'var(--danger)' }}>
                                Error: {(refereesQ.error as Error).message}
                            </div>
                        )}

                        {filteredRefs.map((r) => (
                            <button
                                key={r.id}
                                onClick={() => setSelectedRef(r)}
                                className={`ref-list-item${selectedRef?.id === r.id ? ' active' : ''}`}
                            >
                                <div className="ref-name">{r.name}</div>
                                <div className="ref-country">{r.country ?? '—'}</div>
                            </button>
                        ))}

                        {!refereesQ.isLoading && filteredRefs.length === 0 && (
                            <div className="empty-state">No referees match your search.</div>
                        )}
                    </div>
                </div>

                {/* Right: Filters + stats table */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    {/* Filters */}
                    <div className="card">
                        <div className="card-header">
                            <h2>Filters</h2>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <div className="sort-control">
                                    <select
                                        value={sortKey}
                                        onChange={(e) => setSortKey(e.target.value as SortKey)}
                                    >
                                        {(Object.keys(sortLabels) as SortKey[]).map((k) => (
                                            <option key={k} value={k}>
                                                Sort: {sortLabels[k]}
                                            </option>
                                        ))}
                                    </select>
                                    <button
                                        onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
                                        title="Toggle sort direction"
                                    >
                                        {sortDir === 'desc' ? '↓' : '↑'}
                                    </button>
                                </div>
                                <button onClick={clearFilters} className="btn btn-secondary btn-sm">
                                    Clear filters
                                </button>
                            </div>
                        </div>

                        <div className="card-body">
                            <div className="filter-bar">
                                <Field label="From">
                                    <input
                                        type="date"
                                        value={fromDate}
                                        onChange={(e) => setFromDate(e.target.value)}
                                    />
                                </Field>
                                <Field label="To">
                                    <input
                                        type="date"
                                        value={toDate}
                                        onChange={(e) => setToDate(e.target.value)}
                                    />
                                </Field>
                                <Field label="League">
                                    <select value={league} onChange={(e) => setLeague(e.target.value)}>
                                        <option value="">All Leagues</option>
                                        {(leaguesQ.data ?? []).map((l) => (
                                            <option key={l.id} value={l.id}>
                                                {l.name}{l.country ? ` (${l.country})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                                <Field label="Season">
                                    <select value={season} onChange={(e) => setSeason(e.target.value)}>
                                        <option value="">All Seasons</option>
                                        {(seasonsQ.data ?? []).map((s) => (
                                            <option key={s.year} value={s.year}>
                                                {s.label}
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                                <Field label="Limit">
                                    <input
                                        value={limit}
                                        onChange={(e) => setLimit(e.target.value)}
                                    />
                                </Field>
                                <Field label="Min Matches">
                                    <input
                                        type="number"
                                        min="1"
                                        value={minMatches}
                                        onChange={(e) => setMinMatches(e.target.value)}
                                    />
                                </Field>
                            </div>

                            {activeFilters.length > 0 && (
                                <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                    {activeFilters.map((f, i) => (
                                        <span key={i} className="filter-tag">{f}</span>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Stats table */}
                    <div className="card" style={{ flex: 1 }}>
                        <div className="card-header">
                            <h2>Statistics</h2>
                            {statsQ.isFetching && (
                                <span style={{ fontSize: '0.6875rem', color: 'var(--accent)' }}>
                                    Refreshing…
                                </span>
                            )}
                        </div>

                        {statsQ.isLoading && <div className="empty-state">Loading statistics…</div>}
                        {statsQ.isError && (
                            <div style={{ padding: '1rem', fontSize: '0.8125rem', color: 'var(--danger)' }}>
                                Error: {(statsQ.error as Error).message}
                            </div>
                        )}

                        {statsQ.data && (
                            <div className="data-table-wrap" style={{ maxHeight: 'calc(100vh - 420px)' }}>
                                <table className="data-table">
                                    <thead>
                                        <tr>
                                            <th style={{ width: '32px' }}>#</th>
                                            <th>Referee</th>
                                            <SortTh active={sortKey === 'matches'} onClick={() => toggleSort('matches')}>
                                                Matches
                                            </SortTh>
                                            <SortTh active={sortKey === 'cardsPerMatch'} onClick={() => toggleSort('cardsPerMatch')}>
                                                Cards/M
                                            </SortTh>
                                            <SortTh active={sortKey === 'foulsPerMatch'} onClick={() => toggleSort('foulsPerMatch')}>
                                                Fouls/M
                                            </SortTh>
                                            <SortTh active={sortKey === 'totalCards'} onClick={() => toggleSort('totalCards')}>
                                                Cards
                                            </SortTh>
                                            <SortTh active={sortKey === 'homeCards'} onClick={() => toggleSort('homeCards')}>
                                                Home
                                            </SortTh>
                                            <SortTh active={sortKey === 'awayCards'} onClick={() => toggleSort('awayCards')}>
                                                Away
                                            </SortTh>
                                            <SortTh active={sortKey === 'penalties'} onClick={() => toggleSort('penalties')}>
                                                Pens
                                            </SortTh>
                                            <SortTh active={sortKey === 'totalFouls'} onClick={() => toggleSort('totalFouls')}>
                                                Fouls
                                            </SortTh>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {sortedStats.map((r, i) => (
                                            <tr key={r.refereeId}>
                                                <td className="num" style={{ color: 'var(--text-muted)' }}>{i + 1}</td>
                                                <td className="name">
                                                    <Link to={`/referee/${r.refereeId}`} className="match-link">
                                                        {r.refereeName}
                                                    </Link>
                                                </td>
                                                <td className={`num${sortKey === 'matches' ? ' highlight' : ''}`}>{r.matches}</td>
                                                <td className={`num${sortKey === 'cardsPerMatch' ? ' highlight' : ''}`}>
                                                    {Number(r.cardsPerMatch).toFixed(2)}
                                                </td>
                                                <td className={`num${sortKey === 'foulsPerMatch' ? ' highlight' : ''}`}>
                                                    {(r.matches ? r.totalFouls / r.matches : 0).toFixed(2)}
                                                </td>
                                                <td className={`num${sortKey === 'totalCards' ? ' highlight' : ''}`}>{r.totalCards}</td>
                                                <td className={`num${sortKey === 'homeCards' ? ' highlight' : ''}`}>{r.homeCards}</td>
                                                <td className={`num${sortKey === 'awayCards' ? ' highlight' : ''}`}>{r.awayCards}</td>
                                                <td className={`num${sortKey === 'penalties' ? ' highlight' : ''}`}>{r.penalties}</td>
                                                <td className={`num${sortKey === 'totalFouls' ? ' highlight' : ''}`}>{r.totalFouls}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                {sortedStats.length === 0 && (
                                    <div className="empty-state">No results for the current filters.</div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

/* ===== Helpers ===== */

function getSortValue(r: RefereeStats, key: SortKey): number {
    switch (key) {
        case 'matches':       return r.matches
        case 'cardsPerMatch': return Number(r.cardsPerMatch)
        case 'foulsPerMatch': return r.matches ? r.totalFouls / r.matches : 0
        case 'totalCards':    return r.totalCards
        case 'homeCards':     return r.homeCards
        case 'awayCards':     return r.awayCards
        case 'penalties':     return r.penalties
        case 'totalFouls':    return r.totalFouls
    }
}

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <label className="field">
            <span>{label}</span>
            {children}
        </label>
    )
}

function SortTh({
    children,
    active,
    onClick,
}: {
    children: ReactNode
    active: boolean
    onClick: () => void
}) {
    return (
        <th className="num">
            <button className={active ? 'active' : ''} onClick={onClick}>
                {children}
            </button>
        </th>
    )
}
