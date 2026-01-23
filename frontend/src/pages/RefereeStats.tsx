import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { getRefereeStats } from '../api/referee'

export default function RefereeStats() {
    const [fromDate, setFromDate] = useState('')
    const [toDate, setToDate] = useState('')
    const [league, setLeague] = useState('')
    const [season, setSeason] = useState('')
    const [limit, setLimit] = useState('50')

    const q = useQuery({
        queryKey: ['refStats', { fromDate, toDate, league, season, limit }],
        queryFn: () =>
            getRefereeStats({
                fromDate: fromDate || undefined,
                toDate: toDate || undefined,
                league: league ? Number(league) : undefined,
                season: season ? Number(season) : undefined,
                limit: limit ? Number(limit) : undefined,
            }),
    })

    return (
        <div style={{ maxWidth: 1000 }}>
            <h3>Referee Stats</h3>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
                <label>
                    From<br />
                    <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                </label>
                <label>
                    To<br />
                    <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
                </label>
                <label>
                    League<br />
                    <input value={league} onChange={(e) => setLeague(e.target.value)} placeholder="e.g. 39" />
                </label>
                <label>
                    Season<br />
                    <input value={season} onChange={(e) => setSeason(e.target.value)} placeholder="e.g. 2024" />
                </label>
                <label>
                    Limit<br />
                    <input value={limit} onChange={(e) => setLimit(e.target.value)} />
                </label>
            </div>

            {q.isLoading && <div>Loading…</div>}
            {q.isError && <div style={{ color: 'tomato' }}>Error: {(q.error as Error).message}</div>}

            {q.data && (
                <table width="100%" cellPadding={6} style={{ borderCollapse: 'collapse' }}>
                    <thead>
                    <tr>
                        <th align="left">Referee</th>
                        <th align="right">Matches</th>
                        <th align="right">Cards/Match</th>
                        <th align="right">Total Cards</th>
                        <th align="right">Home Cards</th>
                        <th align="right">Away Cards</th>
                        <th align="right">Penalties</th>
                    </tr>
                    </thead>
                    <tbody>
                    {q.data.map((r) => (
                        <tr key={r.refereeId} style={{ borderTop: '1px solid #333' }}>
                            <td>{r.refereeName}</td>
                            <td align="right">{r.matches}</td>
                            <td align="right">{Number(r.cardsPerMatch).toFixed(2)}</td>
                            <td align="right">{r.totalCards}</td>
                            <td align="right">{r.homeCards}</td>
                            <td align="right">{r.awayCards}</td>
                            <td align="right">{r.penalties}</td>
                        </tr>
                    ))}
                    </tbody>
                </table>
            )}
        </div>
    )
}
