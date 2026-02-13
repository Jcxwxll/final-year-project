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

export function getReferee(id: number) {
    return api<RefereeSummary>(`/api/referee-analysis/referees/${id}`)
}

export type RefereeMatch = {
    fixtureId: number
    kickoff: string | null
    leagueId: number | null
    leagueName: string | null
    season: number | null
    homeTeamId: number
    homeTeamName: string
    awayTeamId: number
    awayTeamName: string
    homeFouls: number
    awayFouls: number
    homeYellows: number
    awayYellows: number
    homeReds: number
    awayReds: number
    penalties: number
}

export function getRefereeMatches(id: number, params?: {
    league?: number; season?: number; teamId?: number; limit?: number
}) {
    const qp = new URLSearchParams()
    if (params?.league != null) qp.set('league', String(params.league))
    if (params?.season != null) qp.set('season', String(params.season))
    if (params?.teamId != null) qp.set('teamId', String(params.teamId))
    if (params?.limit != null) qp.set('limit', String(params.limit))
    return api<RefereeMatch[]>(`/api/referee-analysis/referees/${id}/matches?${qp}`)
}

export type RefereeTeamBreakdown = {
    teamId: number
    teamName: string
    matches: number
    fouls: number
    yellows: number
    reds: number
    cards: number
    cardsPerMatch: number
    penalties: number
}

export function getRefereeTeamBreakdown(id: number) {
    return api<RefereeTeamBreakdown[]>(`/api/referee-analysis/referees/${id}/teams`)
}

export type TeamOption = { id: number; name: string }

export function getRefereeTeamOptions(id: number) {
    return api<TeamOption[]>(`/api/referee-analysis/referees/${id}/team-options`)
}

export type MatchDetail = {
    fixtureId: number
    referee: string
    kickoff: string | null
    leagueId: number | null
    leagueName: string | null
    season: number | null
    homeTeamId: number
    homeTeamName: string
    awayTeamId: number
    awayTeamName: string
    homeScore: number | null
    awayScore: number | null
    events: MatchEvent[]
    stats: MatchStat[]
}

export type MatchEvent = {
    elapsed: number | null
    extra: number | null
    teamId: number | null
    type: string
    detail: string
    comments: string | null
}

export type MatchStat = {
    teamId: number
    statType: string
    valueText: string | null
}

export function getMatchDetail(fixtureId: number) {
    return api<MatchDetail>(`/api/referee-analysis/matches/${fixtureId}`)
}

// -------- Referee Duplicates & Merge --------

export type RefereeDuplicate = {
    id: number
    name: string
    country: string | null
    fixtureCount: number
}

export function getRefereeDuplicates() {
    return api<RefereeDuplicate[]>('/api/referee-analysis/duplicates')
}

export type MergeResult = {
    keptId: number
    keptName: string
    removedId: number
    removedName: string
    fixturesReassigned: number
}

export function mergeReferees(sourceId: number, targetId: number) {
    return api<MergeResult>('/api/referee-analysis/merge-referees', {
        method: 'POST',
        body: JSON.stringify({ sourceId, targetId }),
    })
}