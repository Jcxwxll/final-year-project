import { api } from './client'

export type BulkSyncAndEnrichResult = {
    date: string
    league: number | null
    season: number | null
    timezone: string
    fixturesUpserted: number
    fixturesEnriched: number
    eventsUpserted: number
    statsUpserted: number
}

export async function syncByDate(params: {
    date: string
    league?: number
    season?: number
    timezone?: string
    doEnrich?: boolean
}) {
    const qp = new URLSearchParams()
    qp.set('date', params.date)
    if (params.league != null) qp.set('league', String(params.league))
    if (params.season != null) qp.set('season', String(params.season))
    if (params.timezone) qp.set('timezone', params.timezone)
    qp.set('doEnrich', String(params.doEnrich ?? true))

    return api<BulkSyncAndEnrichResult>(`/api/fixtures/sync?${qp.toString()}`, { method: 'POST' })
}
