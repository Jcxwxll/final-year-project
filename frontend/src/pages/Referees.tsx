import { useQuery } from '@tanstack/react-query'
import { getReferees } from '../api/referee'

export default function Referees() {
    const q = useQuery({ queryKey: ['referees'], queryFn: getReferees })

    return (
        <div style={{ maxWidth: 720 }}>
            <h3>Referees</h3>
            {q.isLoading && <div>Loading…</div>}
            {q.isError && <div style={{ color: 'tomato' }}>Error: {(q.error as Error).message}</div>}
            {q.data && (
                <table width="100%" cellPadding={6} style={{ borderCollapse: 'collapse' }}>
                    <thead>
                    <tr>
                        <th align="left">ID</th>
                        <th align="left">Name</th>
                        <th align="left">Country</th>
                    </tr>
                    </thead>
                    <tbody>
                    {q.data.map((r) => (
                        <tr key={r.id} style={{ borderTop: '1px solid #333' }}>
                            <td>{r.id}</td>
                            <td>{r.name}</td>
                            <td>{r.country ?? '-'}</td>
                        </tr>
                    ))}
                    </tbody>
                </table>
            )}
        </div>
    )
}
