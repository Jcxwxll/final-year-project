import { useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { syncByDate } from '../api/fixtures'

function todayISO() {
    return new Date().toISOString().slice(0, 10)
}

const INPUT =
    'h-10 rounded-lg border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-slate-200'

export default function AdminDashboard() {
    const [date, setDate] = useState(todayISO())
    const [league, setLeague] = useState<string>('')
    const [season, setSeason] = useState<string>('')
    const [doEnrich, setDoEnrich] = useState(true)

    const params = useMemo(
        () => ({
            date,
            league: league ? Number(league) : undefined,
            season: season ? Number(season) : undefined,
            timezone: 'Europe/London',
            doEnrich,
        }),
        [date, league, season, doEnrich]
    )

    const m = useMutation({
        mutationFn: () => syncByDate(params),
    })

    function reset() {
        setDate(todayISO())
        setLeague('')
        setSeason('')
        setDoEnrich(true)
    }

    return (
        <div className="grid gap-6">
            <div>
                <h1 className="text-2xl font-semibold">Admin Dashboard</h1>
                <p className="mt-1 text-sm text-slate-600">
                    Bulk sync fixtures for a date (optionally league/season), and enrich with events + stats.
                </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                {/* Left: Form */}
                <div className="rounded-2xl border bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-semibold">Bulk Sync by Date</h2>
                    </div>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <label className="grid gap-1 text-sm">
                            <span className="text-slate-600">Date</span>
                            <input
                                className={INPUT}
                                type="date"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                            />
                        </label>

                        <label className="grid gap-1 text-sm">
                            <span className="text-slate-600">League (optional)</span>
                            <input
                                className={INPUT}
                                value={league}
                                onChange={(e) => setLeague(e.target.value)}
                                placeholder="e.g. 39"
                            />
                        </label>

                        <label className="grid gap-1 text-sm">
                            <span className="text-slate-600">Season (optional)</span>
                            <input
                                className={INPUT}
                                value={season}
                                onChange={(e) => setSeason(e.target.value)}
                                placeholder="e.g. 2024"
                            />
                        </label>
                    </div>

                    <label className="mt-4 flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={doEnrich}
                            onChange={(e) => setDoEnrich(e.target.checked)}
                            className="h-4 w-4"
                        />
                        <span className="text-slate-700">Do enrich (events + stats)</span>
                    </label>

                    <div className="mt-4 flex flex-wrap gap-3">
                        <button
                            onClick={() => m.mutate()}
                            disabled={m.isPending}
                            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                        >
                            {m.isPending ? 'Running…' : 'Sync fixtures'}
                        </button>

                        <button
                            onClick={reset}
                            className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-200"
                            type="button"
                        >
                            Reset
                        </button>
                    </div>

                    {m.isError && (
                        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                            Error: {(m.error as Error).message}
                        </div>
                    )}
                </div>

                {/* Right: Results / Demo panel */}
                <div className="rounded-2xl border bg-white p-5 shadow-sm">
                    <h2 className="text-base font-semibold">Latest Run</h2>

                    {!m.data && !m.isPending && !m.isError && (
                        <div className="mt-4 rounded-xl border bg-slate-50 p-4">
                            <div className="text-sm font-medium text-slate-800">No runs yet</div>
                            <div className="mt-1 text-sm text-slate-600"></div>
                        </div>
                    )}

                    {m.isPending && (
                        <div className="mt-4 rounded-xl border bg-slate-50 p-4 text-sm text-slate-700">
                            Working… pulling fixtures and enriching data.
                        </div>
                    )}

                    {m.data && (
                        <div className="mt-4 grid gap-3">
                            <div className="grid grid-cols-2 gap-3">
                                <Stat label="fixturesUpserted" value={m.data.fixturesUpserted} />
                                <Stat label="fixturesEnriched" value={m.data.fixturesEnriched} />
                                <Stat label="eventsUpserted" value={m.data.eventsUpserted} />
                                <Stat label="statsUpserted" value={m.data.statsUpserted} />
                            </div>

                            <div className="mt-2 rounded-xl border bg-slate-50 p-4">
                                <div className="text-sm font-medium text-slate-800">Demo flow</div>
                                <ol className="mt-2 list-decimal pl-5 text-sm text-slate-700 space-y-1">
                                    <li>Run sync for a known matchday.</li>
                                    <li>Open <span className="font-medium">Referees + Stats</span>.</li>
                                    <li>Filter by date range and sort by Cards/Match.</li>
                                </ol>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

function Stat({ label, value }: { label: string; value: number }) {
    return (
        <div className="rounded-xl border bg-white p-3">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="mt-1 text-lg font-semibold">{value}</div>
        </div>
    )
}
