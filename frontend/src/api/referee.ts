import { api } from './client'

/**
 * Referee analysis API module - the primary data layer for the frontend.
 * Wraps all GET endpoints from RefereeAnalysisController on the backend.
 */

// ======================== TYPE DEFINITIONS ========================

/** Basic referee info (from the normalised referees table). */
export type RefereeSummary = { id: number; name: string; country: string | null }

/** League option for filter dropdowns. */
export type LeagueOption = { id: number; name: string; country: string | null }

/** Season option for filter dropdowns (e.g. { year: 2024, label: "2024/25" }). */
export type SeasonOption = { year: number; label: string }

/**
 * Aggregated referee statistics - the core data type for the League Table.
 * Each field corresponds to a column in the aggregateRefereeStats SQL query.
 */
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
    homeCards: number       // homeYellows + homeReds
    awayCards: number       // awayYellows + awayReds
    totalFouls: number
    totalYellows: number
    totalReds: number
    totalCards: number      // all cards combined
    cardsPerMatch: number   // totalCards / matches
    penalties: number
    primaryLeague: string | null
}

// ======================== LOOKUP / FILTER DATA ========================

/** Fetch all known referees (for the sidebar list on RefereeHub). */
export function getReferees() {
    return api<RefereeSummary[]>('/api/referee-analysis/referees')
}

/** Fetch all synced leagues (for league filter dropdowns). */
export function getLeagues() {
    return api<LeagueOption[]>('/api/referee-analysis/leagues')
}

/** Fetch all distinct seasons in the data (for season filter dropdowns). */
export function getSeasons() {
    return api<SeasonOption[]>('/api/referee-analysis/seasons')
}

// ======================== AGGREGATED STATS (League Table) ========================

/**
 * Fetch aggregated referee statistics with optional filters.
 * This is the main data source for the League Table.
 * All params are optional - omitting them returns all referees across all data.
 */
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

// ======================== SINGLE REFEREE DETAIL ========================

/** Fetch basic info for a single referee by ID. */
export function getReferee(id: number) {
    return api<RefereeSummary>(`/api/referee-analysis/referees/${id}`)
}

/** Per-match data for a referee's match history (with card/foul stats per match). */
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
    primaryLeague: string | null
}

/** Fetch matches officiated by a referee, with optional league/season/team filters. */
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

/**
 * Per-team breakdown: shows how many cards/fouls each team received
 * when this referee officiated.
 */
export type RefereeTeamBreakdown = {
    teamId: number
    teamName: string
    matches: number
    fouls: number
    yellows: number
    reds: number
    cards: number           // yellows + reds
    cardsPerMatch: number   // cards / matches
    penalties: number
    primaryLeague: string | null
}

/** Fetch the per-team breakdown for a referee. */
export function getRefereeTeamBreakdown(id: number) {
    return api<RefereeTeamBreakdown[]>(`/api/referee-analysis/referees/${id}/teams`)
}

/** Team option for the team filter dropdown on RefereePage. */
export type TeamOption = { id: number; name: string }

/** Fetch the list of teams a referee has officiated (for the filter dropdown). */
export function getRefereeTeamOptions(id: number) {
    return api<TeamOption[]>(`/api/referee-analysis/referees/${id}/team-options`)
}

// ======================== MATCH DETAIL ========================

/** Full match detail including events timeline and team stats comparison. */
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
    events: MatchEvent[]    // Goals, cards, subs, VAR decisions
    stats: MatchStat[]      // Per-team statistics (fouls, possession, shots, etc.)
}

/** A single match event (card, goal, substitution, VAR decision). */
export type MatchEvent = {
    elapsed: number | null   // Match minute
    extra: number | null     // Stoppage time minute (e.g. 90+3)
    teamId: number | null
    type: string             // "Goal", "Card", "subst", "Var"
    detail: string           // "Yellow Card", "Normal Goal", "Penalty", etc.
    comments: string | null
}

/** A single team statistic for a match (e.g. Fouls: "12", Possession: "55%"). */
export type MatchStat = {
    teamId: number
    statType: string
    valueText: string | null
}

/** Fetch full match detail (fixture info + events + stats) for the MatchPage. */
export function getMatchDetail(fixtureId: number) {
    return api<MatchDetail>(`/api/referee-analysis/matches/${fixtureId}`)
}

// ======================== ADMIN - DUPLICATE MANAGEMENT ========================

/** A referee flagged as a potential duplicate (shares surname with another referee). */
export type RefereeDuplicate = {
    id: number
    name: string
    country: string | null
    fixtureCount: number
}

/** Fetch potential duplicate referee groups (for the admin merge panel). */
export function getRefereeDuplicates() {
    return api<RefereeDuplicate[]>('/api/referee-analysis/duplicates')
}

/** Result of merging two referee records. */
export type MergeResult = {
    keptId: number
    keptName: string
    removedId: number
    removedName: string
    fixturesReassigned: number
}

/**
 * Merge sourceId INTO targetId (admin-only).
 * Reassigns all fixtures from the source referee to the target, then deletes the source.
 */
export function mergeReferees(sourceId: number, targetId: number) {
    return api<MergeResult>('/api/referee-analysis/merge-referees', {
        method: 'POST',
        body: JSON.stringify({ sourceId, targetId }),
    })
}

// ======================== RECENT MATCHES ========================

/** A recent match row for the Recent Matches page. */
export type RecentMatch = {
    fixtureId: number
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
    refereeId: number | null
    refereeName: string | null
    homeYellows: number
    awayYellows: number
    homeReds: number
    awayReds: number
}

/** Fetch recent matches ordered by kickoff date, with optional filters. */
export function getRecentMatches(params?: {
    league?: number; season?: number; limit?: number
}) {
    const qp = new URLSearchParams()
    if (params?.league != null) qp.set('league', String(params.league))
    if (params?.season != null) qp.set('season', String(params.season))
    if (params?.limit != null) qp.set('limit', String(params.limit))
    return api<RecentMatch[]>(`/api/referee-analysis/recent-matches?${qp}`)
}

// ======================== BIAS INDEX ========================

/** League-wide baseline stats used as the reference point. */
export type LeagueBaseline = {
    meanCardsPerMatch: number
    stdCardsPerMatch: number
    meanHomeCardPct: number
    stdHomeCardPct: number
    refereesAnalysed: number
    minMatchesThreshold: number
}

/** Per-referee bias index result with full statistical breakdown. */
export type BiasIndexResult = {
    refereeId: number
    refereeName: string
    matches: number
    cardsPerMatch: number        // Raw observed
    homeCardPct: number          // Raw observed (0-100)
    shrunkCpm: number            // After Bayesian shrinkage
    shrunkHomeCardPct: number    // After Bayesian shrinkage
    cpmZScore: number            // Std devs from league mean
    homeCardPctZScore: number    // Std devs from league mean
    biasIndex: number
    primaryLeague: string | null
}

/** Full bias index response: per-referee results + league baseline. */
export type BiasIndexResponse = {
    referees: BiasIndexResult[]
    baseline: LeagueBaseline
}

/** Fetch bias indices for all qualifying referees. */
export function getBiasIndex(params?: {
    league?: number; season?: number; minMatches?: number
}) {
    const qp = new URLSearchParams()
    if (params?.league != null) qp.set('league', String(params.league))
    if (params?.season != null) qp.set('season', String(params.season))
    if (params?.minMatches != null) qp.set('minMatches', String(params.minMatches))
    return api<BiasIndexResponse>(`/api/referee-analysis/bias-index?${qp}`)
}