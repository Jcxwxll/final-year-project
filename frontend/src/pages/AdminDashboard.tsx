import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { syncByDate } from '../api/fixtures'
import { Link } from 'react-router-dom'

function todayISO() {
    return new Date().toISOString().slice(0, 10)
}

export default function AdminDashboard() {
    const [date, setDate] = useState(todayISO())
    const [league, setLeague] = useState<string>('')
    const [season, setSeason] = useState<string>('')
    const [timezone, setTimezone] = useState('Europe/London')
    const [doEnrich, setDoEnrich] = useState(true)

    const m = useMutation({
        mutationFn: () =>
            syncByDate({
                date,
                league: league ? Number(league) : undefined,
                season: season ? Number(season) : undefined,
                timezone,
                doEnrich,
            }),
    })

    return (
        <div style={{ display: 'grid', gap: 12, maxWidth: 720 }}>
            <h3 style={{ margin: 0 }}>Admin Dashboard</h3>

            <div style={{ display: 'grid', gap: 8, padding: 12, border: '1px solid #333', borderRadius: 8 }}>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <label>
                        Date<br />
                        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                    </label>

                    <label>
                        League (optional)<br />
                        <input value={league} onChange={(e) => setLeague(e.target.value)} placeholder="e.g. 39" />
                    </label>

                    <label>
                        Season (optional)<br />
                        <input value={season} onChange={(e) => setSeason(e.target.value)} placeholder="e.g. 2024" />
                    </label>

                    <label>
                        Timezone<br />
                        <input value={timezone} onChange={(e) => setTimezone(e.target.value)} />
                    </label>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input type="checkbox" checked={doEnrich} onChange={(e) => setDoEnrich(e.target.checked)} />
                    Do enrich (events + stats)
                </label>

                <button
                    onClick={() => m.mutate()}
                    disabled={m.isPending}
                    style={{ padding: '8px 10px', width: 'fit-content' }}
                >
                    {m.isPending ? 'Running…' : 'Sync fixtures (default: sync + enrich)'}
                </button>

                {m.isError && (
                    <div style={{ color: 'tomato' }}>
                        Error: {(m.error as Error).message}
                    </div>
                )}

                {m.data && (
                    <div style={{ display: 'grid', gap: 6 }}>
                        <div><b>fixturesUpserted:</b> {m.data.fixturesUpserted}</div>
                        <div><b>fixturesEnriched:</b> {m.data.fixturesEnriched}</div>
                        <div><b>eventsUpserted:</b> {m.data.eventsUpserted}</div>
                        <div><b>statsUpserted:</b> {m.data.statsUpserted}</div>

                        <div style={{ marginTop: 8 }}>
                            Next: <Link to="/referee-stats">view referee stats</Link>
                        </div>
                    </div>
                )}
            </div>

            <div style={{ opacity: 0.85 }}>
            </div>
        </div>
    )
}
