import { api } from './client'

/**
 * Fixtures sync API module - wraps the admin-only sync/enrich endpoints.
 * Used exclusively by the AdminDashboard page. All POST endpoints require
 * ADMIN role (enforced by SecurityConfig on the backend).
 */

/** Response from a single-date sync + enrich operation. */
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

/** Sync all fixtures for a single date (+ optional enrichment with events/stats). */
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

/** Response from a date-range sync operation (the primary admin workflow). */
export type RangeSyncResult = {
    fromDate: string
    toDate: string
    league: number | null
    season: number | null
    timezone: string
    daysProcessed: number
    fixturesUpserted: number
    fixturesEnriched: number
    eventsUpserted: number
    statsUpserted: number
}

/**
 * Sync fixtures for a date range (up to 90 days).
 * This is the primary admin workflow - iterates day-by-day through the range,
 * syncing fixtures and enriching them with events + stats for each date.
 */
export async function syncByDateRange(params: {
    fromDate: string
    toDate: string
    league?: number
    season?: number
    timezone?: string
    doEnrich?: boolean
}) {
    const qp = new URLSearchParams()
    qp.set('fromDate', params.fromDate)
    qp.set('toDate', params.toDate)
    if (params.league != null) qp.set('league', String(params.league))
    if (params.season != null) qp.set('season', String(params.season))
    if (params.timezone) qp.set('timezone', params.timezone)
    qp.set('doEnrich', String(params.doEnrich ?? true))

    return api<RangeSyncResult>(`/api/fixtures/sync-range?${qp.toString()}`, { method: 'POST' })
}

/**
 * Audit trail record - one row per sync-range execution.
 * Includes: date range, counts of what was synced, duration, status, who triggered it.
 */
export type SyncRun = {
    id: number
    fromDate: string
    toDate: string
    leagueId: number | null
    season: number | null
    daysProcessed: number
    fixturesUpserted: number
    fixturesEnriched: number
    eventsUpserted: number
    statsUpserted: number
    status: string              // "SUCCESS" or "FAILED"
    errorMessage: string | null // Populated on failure
    startedAt: string
    finishedAt: string
    triggeredBy: string | null  // Username of the admin who triggered the sync
}

/** Fetch the sync run audit history (most recent first). */
export function getSyncRuns(limit = 50) {
    return api<SyncRun[]>(`/api/fixtures/sync-runs?limit=${limit}`)
}