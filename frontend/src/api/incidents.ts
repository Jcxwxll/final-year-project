import { api } from './client'

/**
 * Incident voting & discussion API module.
 *
 * Wraps all endpoints from IncidentController on the backend.
 * Anti-herding: voteTally is null until the current user has voted.
 */

// ======================== TYPE DEFINITIONS ========================

export type VoteTally = {
    fair: number
    unfair: number
    unsure: number
    total: number
}

export type IncidentSummary = {
    id: number
    fixtureId: number
    eventId: number | null
    title: string
    description: string | null
    createdByUsername: string
    createdAt: string
    voteTally: VoteTally | null   // null until the current user has voted (anti-herding)
    userVerdict: string | null    // null if user hasn't voted or isn't logged in
}

export type CommentDto = {
    id: number
    userId: number
    username: string
    body: string
    createdAt: string
}

// ======================== INCIDENTS ========================

/** Fetch all incidents for a fixture (includes user's own verdict if logged in). */
export function getIncidents(fixtureId: number) {
    return api<IncidentSummary[]>(`/api/incidents/fixture/${fixtureId}`)
}

/** Create a new incident on a fixture. */
export function createIncident(params: {
    fixtureId: number
    eventId?: number | null
    title: string
    description?: string
}) {
    return api<IncidentSummary>('/api/incidents', {
        method: 'POST',
        body: JSON.stringify(params),
    })
}

/** Soft-delete an incident (admin only). */
export function deleteIncident(id: number) {
    return api<{ message: string }>(`/api/incidents/${id}`, { method: 'DELETE' })
}

// ======================== VOTING ========================

/** Cast or update a vote on an incident. Returns the updated incident with tallies. */
export function castVote(incidentId: number, verdict: 'FAIR' | 'UNFAIR' | 'UNSURE') {
    return api<IncidentSummary>(`/api/incidents/${incidentId}/vote`, {
        method: 'POST',
        body: JSON.stringify({ verdict }),
    })
}

// ======================== COMMENTS ========================

/** Fetch comments for an incident. */
export function getComments(incidentId: number) {
    return api<CommentDto[]>(`/api/incidents/${incidentId}/comments`)
}

/** Add a comment to an incident. */
export function addComment(incidentId: number, body: string) {
    return api<CommentDto>(`/api/incidents/${incidentId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body }),
    })
}

/** Soft-delete a comment (admin only). */
export function deleteComment(commentId: number) {
    return api<{ message: string }>(`/api/incidents/comments/${commentId}`, { method: 'DELETE' })
}
