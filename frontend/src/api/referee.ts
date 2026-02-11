import { api } from './client'

export type RefereeSummary = { id: number; name: string; country: string | null }

export type LeagueOption = { id: number; name: string; country: string | null }
export type SeasonOption = { year: number; label: string }

export type RefereeStats = {
    refereeId: number
    refereeName: string
    matches: number
    homeFouls: number
    awayFouls: number
    homeYellows: number
    awayYellows: number
    homeReds: number
    awayReds: number
    homeCards: number
    awayCards: number
    totalFouls: number
    totalYellows: number
    totalReds: number
    totalCards: number
    cardsPerMatch: number
    penalties: number
}

export function getReferees() {
    return api<RefereeSummary[]>('/api/referee-analysis/referees')
}

export function getRefereeStats(params: {
    refereeId?: number
    league?: number
    season?: number
    fromDate?: string
    toDate?: string
    limit?: number
}) {
    const qp = new URLSearchParams()
    if (params.refereeId != null) qp.set('refereeId', String(params.refereeId))
    if (params.league != null) qp.set('league', String(params.league))
    if (params.season != null) qp.set('season', String(params.season))
    if (params.fromDate) qp.set('fromDate', params.fromDate)
    if (params.toDate) qp.set('toDate', params.toDate)
    if (params.limit != null) qp.set('limit', String(params.limit))

    return api<RefereeStats[]>(`/api/referee-analysis/stats?${qp.toString()}`)
}

export function getLeagues() {
    return api<LeagueOption[]>('/api/referee-analysis/leagues')
}

export function getSeasons() {
    return api<SeasonOption[]>('/api/referee-analysis/seasons')
}
