import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getReferees, getRefereeStats, type RefereeStats, type RefereeSummary } from '../api/referee'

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
    cardsPerMatch: 'Cards/Match',
    foulsPerMatch: 'Fouls/Match',
    totalCards: 'Total Cards',
    homeCards: 'Home Cards',
    awayCards: 'Away Cards',
    penalties: 'Penalties',
    totalFouls: 'Total Fouls',
}

const INPUT =
    'h-10 w-full rounded-lg border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-slate-200'

const SELECT =
    'h-10 rounded-lg border bg-white px-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-slate-200'

function cls(...xs: Array<string | false | undefined>) {
    return xs.filter(Boolean).join(' ')
}

export default function RefereeHub() {
    const refereesQ = useQuery({ queryKey: ['referees'], queryFn: getReferees })

    const [search, setSearch] = useState('')
    const [selectedRef, setSelectedRef] = useState<RefereeSummary | null>(null)

    const [fromDate, setFromDate] = useState('')
    const [toDate, setToDate] = useState('')
    const [league, setLeague] = useState('')
    const [season, setSeason] = useState('')
    const [limit, setLimit] = useState('50')

    const [sortKey, setSortKey] = useState<SortKey>('matches')
    const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')

    const statsQ = useQuery({
        queryKey: [
            'refStats',
            {
                refereeId: selectedRef?.id ?? null,
                fromDate,
                toDate,
                league,
                season,
                limit,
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
        const rows = statsQ.data ?? []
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
    }, [statsQ.data, sortKey, sortDir])

    function clearFilters() {
        setFromDate('')
        setToDate('')
        setLeague('')
        setSeason('')
        setLimit('50')
    }

    function toggleSort(key: SortKey) {
        if (sortKey === key) {
            setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
        } else {
            setSortKey(key)
            setSortDir('desc')
        }
    }

    return (
        <div className="grid gap-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-semibold">Referees + Stats</h1>
                    <p className="mt-1 text-sm text-slate-600">
                        Pick a referee to filter stats, or leave unselected to view all.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <div className="text-sm text-slate-600">
                        {selectedRef ? (
                            <>
                                Selected: <span className="font-medium text-slate-900">{selectedRef.name}</span>
                            </>
                        ) : (
                            'No referee selected'
                        )}
                    </div>
                    <button
                        onClick={() => setSelectedRef(null)}
                        className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-200"
                    >
                        Clear referee
                    </button>
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
                {/* Left: Referee list */}
                <div className="rounded-2xl border bg-white shadow-sm">
                    <div className="border-b p-4">
                        <div className="text-sm font-semibold">Referees</div>
                        <div className="mt-3">
                            <input
                                className={INPUT}
                                placeholder="Search name or country…"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="max-h-[calc(100vh-240px)] overflow-auto p-2">
                        {refereesQ.isLoading && <div className="p-3 text-sm text-slate-600">Loading…</div>}
                        {refereesQ.isError && (
                            <div className="p-3 text-sm text-red-700">Error: {(refereesQ.error as Error).message}</div>
                        )}

                        {filteredRefs.map((r) => {
                            const active = selectedRef?.id === r.id
                            return (
                                <button
                                    key={r.id}
                                    onClick={() => setSelectedRef(r)}
                                    className={cls(
                                        'mb-2 w-full rounded-xl border p-3 text-left transition',
                                        active ? 'border-slate-900 bg-slate-50' : 'hover:bg-slate-50'
                                    )}
                                >
                                    <div className="text-sm font-semibold">{r.name}</div>
                                    <div className="text-xs text-slate-500">{r.country ?? '-'}</div>
                                </button>
                            )
                        })}

                        {!refereesQ.isLoading && filteredRefs.length === 0 && (
                            <div className="p-3 text-sm text-slate-600">No referees match your search.</div>
                        )}
                    </div>
                </div>

                {/* Right: Filters + stats */}
                <div className="grid gap-6">
                    <div className="rounded-2xl border bg-white p-5 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="text-base font-semibold">Filters</h2>

                            <div className="flex items-center gap-2">
                                <button
                                    onClick={clearFilters}
                                    className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-200"
                                >
                                    Clear filters
                                </button>

                                <div className="flex items-center gap-2">
                                    <select
                                        className={SELECT}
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
                                        className="h-10 rounded-lg border bg-white px-3 text-sm font-medium text-slate-900 hover:bg-slate-50"
                                        title="Toggle sort direction"
                                    >
                                        {sortDir === 'desc' ? '↓' : '↑'}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="mt-4 grid gap-4 sm:grid-cols-5">
                            <Field label="From">
                                <input
                                    className={INPUT}
                                    type="date"
                                    value={fromDate}
                                    onChange={(e) => setFromDate(e.target.value)}
                                />
                            </Field>

                            <Field label="To">
                                <input
                                    className={INPUT}
                                    type="date"
                                    value={toDate}
                                    onChange={(e) => setToDate(e.target.value)}
                                />
                            </Field>

                            <Field label="League">
                                <input
                                    className={INPUT}
                                    value={league}
                                    onChange={(e) => setLeague(e.target.value)}
                                    placeholder="e.g. 39"
                                />
                            </Field>

                            <Field label="Season">
                                <input
                                    className={INPUT}
                                    value={season}
                                    onChange={(e) => setSeason(e.target.value)}
                                    placeholder="e.g. 2024"
                                />
                            </Field>

                            <Field label="Limit">
                                <input
                                    className={INPUT}
                                    value={limit}
                                    onChange={(e) => setLimit(e.target.value)}
                                />
                            </Field>
                        </div>

                        <div className="mt-3 text-xs text-slate-500">Stats auto-refresh when filters change.</div>
                    </div>

                    <div className="rounded-2xl border bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b p-4">
                            <h2 className="text-base font-semibold">Stats</h2>
                            {statsQ.isFetching && <div className="text-xs text-slate-500">Refreshing…</div>}
                        </div>

                        {statsQ.isLoading && <div className="p-4 text-sm text-slate-600">Loading…</div>}
                        {statsQ.isError && (
                            <div className="p-4 text-sm text-red-700">Error: {(statsQ.error as Error).message}</div>
                        )}

                        {statsQ.data && (
                            <div className="max-h-[calc(100vh-420px)] overflow-auto">
                                <table className="w-full text-sm">
                                    <thead className="sticky top-0 bg-white">
                                    <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-500">
                                        <Th>Referee</Th>
                                        <ThBtn active={sortKey === 'matches'} onClick={() => toggleSort('matches')}>
                                            Matches
                                        </ThBtn>
                                        <ThBtn active={sortKey === 'cardsPerMatch'} onClick={() => toggleSort('cardsPerMatch')}>
                                            Cards/Match
                                        </ThBtn>
                                        <ThBtn active={sortKey === 'foulsPerMatch'} onClick={() => toggleSort('foulsPerMatch')}>
                                            Fouls/Match
                                        </ThBtn>
                                        <ThBtn active={sortKey === 'totalCards'} onClick={() => toggleSort('totalCards')}>
                                            Total Cards
                                        </ThBtn>
                                        <ThBtn active={sortKey === 'homeCards'} onClick={() => toggleSort('homeCards')}>
                                            Home
                                        </ThBtn>
                                        <ThBtn active={sortKey === 'awayCards'} onClick={() => toggleSort('awayCards')}>
                                            Away
                                        </ThBtn>
                                        <ThBtn active={sortKey === 'penalties'} onClick={() => toggleSort('penalties')}>
                                            Pens
                                        </ThBtn>
                                        <ThBtn active={sortKey === 'totalFouls'} onClick={() => toggleSort('totalFouls')}>
                                            Fouls
                                        </ThBtn>
                                    </tr>
                                    </thead>

                                    <tbody>
                                    {sortedStats.map((r) => (
                                        <tr key={r.refereeId} className="border-b last:border-b-0 hover:bg-slate-50">
                                            <td className="px-4 py-3 font-medium">{r.refereeName}</td>
                                            <td className="px-4 py-3 text-right tabular-nums">{r.matches}</td>
                                            <td className="px-4 py-3 text-right tabular-nums">
                                                {Number(r.cardsPerMatch).toFixed(2)}
                                            </td>
                                            <td className="px-4 py-3 text-right tabular-nums">
                                                {(r.matches ? r.totalFouls / r.matches : 0).toFixed(2)}
                                            </td>
                                            <td className="px-4 py-3 text-right tabular-nums">{r.totalCards}</td>
                                            <td className="px-4 py-3 text-right tabular-nums">{r.homeCards}</td>
                                            <td className="px-4 py-3 text-right tabular-nums">{r.awayCards}</td>
                                            <td className="px-4 py-3 text-right tabular-nums">{r.penalties}</td>
                                            <td className="px-4 py-3 text-right tabular-nums">{r.totalFouls}</td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>

                                {sortedStats.length === 0 && (
                                    <div className="p-4 text-sm text-slate-600">No results for the current filters.</div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

function getSortValue(r: RefereeStats, key: SortKey): number {
    switch (key) {
        case 'matches':
            return r.matches
        case 'cardsPerMatch':
            return Number(r.cardsPerMatch)
        case 'foulsPerMatch':
            return r.matches ? r.totalFouls / r.matches : 0
        case 'totalCards':
            return r.totalCards
        case 'homeCards':
            return r.homeCards
        case 'awayCards':
            return r.awayCards
        case 'penalties':
            return r.penalties
        case 'totalFouls':
            return r.totalFouls
    }
}

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <label className="grid gap-1 text-sm">
            <span className="text-slate-600">{label}</span>
            {children}
        </label>
    )
}

function Th({ children }: { children: ReactNode }) {
    return <th className="px-4 py-3">{children}</th>
}

function ThBtn({
                   children,
                   active,
                   onClick,
               }: {
    children: ReactNode
    active: boolean
    onClick: () => void
}) {
    return (
        <th className="px-4 py-3 text-right">
            <button
                onClick={onClick}
                className={cls(
                    'w-full text-right hover:text-slate-900',
                    active ? 'text-slate-900 font-semibold' : 'text-slate-500'
                )}
            >
                {children}
            </button>
        </th>
    )
}
