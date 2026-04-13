import { useMemo, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getMatchDetail, type MatchEvent } from '../api/referee'
import {
    getIncidents, createIncident, castVote, deleteIncident,
    getComments, addComment, deleteComment,
    type IncidentSummary,
} from '../api/incidents'
import { useAuth } from '../context/AuthContext'

/**
 * MatchPage - detailed view of a single fixture.
 *
 * Sections:
 *   1. Match header (teams, score, referee, metadata)
 *   2. Match statistics comparison (left) + Events timeline (right)
 *   3. Incidents panel - voting & discussion on controversial decisions
 *
 * Anti-herding design:
 *   Vote tallies are hidden until the user casts their own vote.
 *   This prevents social influence bias (users following the majority).
 */

// ======================== EVENT HELPERS ========================

const EVENT_ICONS: Record<string, string> = {
    'Goal': '⚽',
    'Card': '🟨',
    'subst': '🔄',
    'Var': '📺',
}

function eventIcon(type: string, detail: string) {
    if (type === 'Card' && detail?.toLowerCase().includes('red')) return '🟥'
    if (type === 'Card' && detail?.toLowerCase().includes('yellow')) return '🟨'
    return EVENT_ICONS[type] ?? '•'
}

/** Check if an event is the kind users might want to flag (cards, penalties, VAR). */
function isFlaggableEvent(e: MatchEvent) {
    if (e.type === 'Card') return true
    if (e.type === 'Var') return true
    if (e.detail?.toLowerCase().includes('penalty')) return true
    return false
}

/** Format an ISO timestamp as a relative time string (e.g. "2 hours ago"). */
function formatRelative(iso: string) {
    const diff = Date.now() - new Date(iso).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'just now'
    if (mins < 60) return `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h ago`
    const days = Math.floor(hrs / 24)
    if (days < 30) return `${days}d ago`
    return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

// ======================== TALLY BAR COMPONENT ========================

function TallyBar({ label, count, total, className }: {
    label: string; count: number; total: number; className: string
}) {
    const pct = total > 0 ? Math.round((count / total) * 100) : 0
    return (
        <div className={`tally-row ${className}`}>
            <span className="tally-label">{label}</span>
            <div className="tally-bar-track">
                <div className="tally-bar-fill" style={{ width: `${pct}%` }} />
            </div>
            <span className="tally-pct">{pct}%</span>
            <span className="tally-count">({count})</span>
        </div>
    )
}

// ======================== INCIDENT CARD COMPONENT ========================

function IncidentCard({
    incident,
    user,
    isAdmin,
}: {
    incident: IncidentSummary
    user: { id: number; username: string } | null
    isAdmin: boolean
}) {
    const queryClient = useQueryClient()
    const [showComments, setShowComments] = useState(false)
    const [commentText, setCommentText] = useState('')

    // Fetch comments only when the section is expanded
    const commentsQ = useQuery({
        queryKey: ['comments', incident.id],
        queryFn: () => getComments(incident.id),
        enabled: showComments,
    })

    const voteMut = useMutation({
        mutationFn: (verdict: 'FAIR' | 'UNFAIR' | 'UNSURE') => castVote(incident.id, verdict),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['incidents', incident.fixtureId] })
        },
    })

    const commentMut = useMutation({
        mutationFn: (body: string) => addComment(incident.id, body),
        onSuccess: () => {
            setCommentText('')
            queryClient.invalidateQueries({ queryKey: ['comments', incident.id] })
        },
    })

    const deleteIncidentMut = useMutation({
        mutationFn: () => deleteIncident(incident.id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['incidents', incident.fixtureId] })
        },
    })

    const deleteCommentMut = useMutation({
        mutationFn: (commentId: number) => deleteComment(commentId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['comments', incident.id] })
        },
    })

    const tally = incident.voteTally
    const hasVoted = incident.userVerdict != null

    return (
        <div className="incident-card">
            <div className="incident-header">
                <div style={{ flex: 1 }}>
                    <div className="incident-title">{incident.title}</div>
                    {incident.description && (
                        <div className="incident-desc">{incident.description}</div>
                    )}
                    <div className="incident-meta">
                        Flagged by {incident.createdByUsername} · {formatRelative(incident.createdAt)}
                    </div>
                </div>
                {isAdmin && (
                    <button
                        className="btn btn-danger btn-sm"
                        onClick={() => { if (confirm('Delete this incident?')) deleteIncidentMut.mutate() }}
                        disabled={deleteIncidentMut.isPending}
                    >
                        Remove
                    </button>
                )}
            </div>

            {/* ===== VOTING ===== */}
            <div className="vote-section">
                {!user ? (
                    <div className="vote-login-prompt">
                        <Link to="/login">Sign in</Link> to vote on this decision
                    </div>
                ) : (
                    <div className="vote-buttons">
                        {(['FAIR', 'UNFAIR', 'UNSURE'] as const).map(v => (
                            <button
                                key={v}
                                className={`vote-btn vote-${v.toLowerCase()}${incident.userVerdict === v ? ' active' : ''}`}
                                onClick={() => voteMut.mutate(v)}
                                disabled={voteMut.isPending}
                            >
                                {v === 'FAIR' ? '✓ Fair' : v === 'UNFAIR' ? '✗ Unfair' : '? Unsure'}
                            </button>
                        ))}
                    </div>
                )}

                {/* Tallies: only shown after the user has voted (anti-herding) */}
                {hasVoted && tally && (
                    <div className="vote-tally">
                        <TallyBar label="Fair" count={tally.fair} total={tally.total} className="tally-fair" />
                        <TallyBar label="Unfair" count={tally.unfair} total={tally.total} className="tally-unfair" />
                        <TallyBar label="Unsure" count={tally.unsure} total={tally.total} className="tally-unsure" />
                        <div className="tally-total">{tally.total} vote{tally.total !== 1 ? 's' : ''}</div>
                    </div>
                )}

                {user && !hasVoted && (
                    <div className="vote-hint">Cast your vote to see the results</div>
                )}
            </div>

            {/* ===== COMMENTS ===== */}
            <div className="comment-section">
                <button
                    className="comment-toggle"
                    onClick={() => setShowComments(prev => !prev)}
                >
                    {showComments ? '▾ Hide discussion' : '▸ Discussion'}
                    {commentsQ.data ? ` (${commentsQ.data.length})` : ''}
                </button>

                {showComments && (
                    <div className="comment-thread">
                        {commentsQ.isLoading && (
                            <div className="comment-loading">Loading comments…</div>
                        )}

                        {commentsQ.data?.length === 0 && (
                            <div className="comment-empty">No comments yet. Be the first to share your view.</div>
                        )}

                        {commentsQ.data?.map(c => (
                            <div key={c.id} className="comment-item">
                                <div className="comment-meta">
                                    <span className="comment-author">{c.username}</span>
                                    <span className="comment-time">{formatRelative(c.createdAt)}</span>
                                    {isAdmin && (
                                        <button
                                            className="comment-delete"
                                            onClick={() => deleteCommentMut.mutate(c.id)}
                                            title="Delete comment"
                                        >
                                            ×
                                        </button>
                                    )}
                                </div>
                                <div className="comment-body">{c.body}</div>
                            </div>
                        ))}

                        {user ? (
                            <div className="comment-form">
                                <textarea
                                    className="comment-input"
                                    placeholder="Share your thoughts on this decision…"
                                    value={commentText}
                                    onChange={e => setCommentText(e.target.value)}
                                    rows={2}
                                />
                                <button
                                    className="btn btn-primary btn-sm"
                                    onClick={() => { if (commentText.trim()) commentMut.mutate(commentText.trim()) }}
                                    disabled={commentMut.isPending || !commentText.trim()}
                                >
                                    {commentMut.isPending ? 'Posting…' : 'Post'}
                                </button>
                            </div>
                        ) : (
                            <div className="vote-login-prompt" style={{ marginTop: '0.5rem' }}>
                                <Link to="/login">Sign in</Link> to join the discussion
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}

// ======================== CREATE INCIDENT FORM ========================

function CreateIncidentForm({
    fixtureId,
    events,
    onClose,
}: {
    fixtureId: number
    events: MatchEvent[]
    onClose: () => void
}) {
    const queryClient = useQueryClient()
    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [selectedEventIdx, setSelectedEventIdx] = useState<string>('')

    const flaggable = events
        .map((e, i) => ({ ...e, idx: i }))
        .filter(e => isFlaggableEvent(e))

    const createMut = useMutation({
        mutationFn: () => createIncident({
            fixtureId,
            title,
            description: description || undefined,
        }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['incidents', fixtureId] })
            onClose()
        },
    })

    return (
        <div className="create-incident-form">
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '0.9375rem' }}>Flag a Controversial Decision</h3>
                <button className="btn btn-secondary btn-sm" onClick={onClose}>Cancel</button>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {flaggable.length > 0 && (
                    <div>
                        <label className="form-label">Link to event (optional)</label>
                        <select
                            className="form-input"
                            value={selectedEventIdx}
                            onChange={e => setSelectedEventIdx(e.target.value)}
                        >
                            <option value="">— Select an event —</option>
                            {flaggable.map(e => (
                                <option key={e.idx} value={e.idx}>
                                    {e.elapsed != null ? `${e.elapsed}'` : ''} {e.detail} ({e.type})
                                </option>
                            ))}
                        </select>
                    </div>
                )}
                <div>
                    <label className="form-label">Title *</label>
                    <input
                        className="form-input"
                        placeholder="e.g. Soft penalty given to home side"
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        maxLength={200}
                    />
                </div>
                <div>
                    <label className="form-label">Description</label>
                    <textarea
                        className="form-input"
                        placeholder="Describe what happened and why you think it was controversial…"
                        value={description}
                        onChange={e => setDescription(e.target.value)}
                        rows={3}
                        maxLength={1000}
                    />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                        className="btn btn-primary"
                        onClick={() => createMut.mutate()}
                        disabled={createMut.isPending || !title.trim()}
                    >
                        {createMut.isPending ? 'Creating…' : 'Submit Incident'}
                    </button>
                </div>
                {createMut.isError && (
                    <div style={{ color: 'var(--danger)', fontSize: '0.8125rem' }}>
                        Failed to create incident. Please try again.
                    </div>
                )}
            </div>
        </div>
    )
}

// ======================== MAIN PAGE COMPONENT ========================

export default function MatchPage() {
    const { fixtureId } = useParams<{ fixtureId: string }>()
    const navigate = useNavigate()
    const id = Number(fixtureId)
    const { user } = useAuth()
    const isAdmin = user?.role === 'ADMIN'

    const [showCreateForm, setShowCreateForm] = useState(false)

    const q = useQuery({ queryKey: ['matchDetail', id], queryFn: () => getMatchDetail(id) })

    const incidentsQ = useQuery({
        queryKey: ['incidents', id],
        queryFn: () => getIncidents(id),
        enabled: !!q.data,
    })

    const statPairs = useMemo(() => {
        if (!q.data) return []
        const map = new Map<string, { home: string | null; away: string | null }>()
        for (const s of q.data.stats) {
            const key = s.statType
            if (!map.has(key)) map.set(key, { home: null, away: null })
            const entry = map.get(key)!
            if (s.teamId === q.data.homeTeamId) entry.home = s.valueText
            else entry.away = s.valueText
        }
        return Array.from(map.entries()).map(([type, vals]) => ({ type, ...vals }))
    }, [q.data])

    if (q.isLoading) return <div className="empty-state">Loading match…</div>
    if (q.isError) return <div className="empty-state" style={{ color: 'var(--danger)' }}>Error loading match.</div>

    const m = q.data!

    const kickoffDate = m.kickoff ? new Date(m.kickoff).toLocaleDateString('en-GB', {
        weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
    }) : null

    return (
        <div>
            {/* ===== MATCH HEADER ===== */}
            <div className="page-header">
                <Link to="/" onClick={(e) => { e.preventDefault(); navigate(-1) }} className="btn btn-secondary btn-sm" style={{ marginBottom: '0.5rem' }}>← Back</Link>
                <div className="match-header-card">
                    <div className="match-header-meta">
                        {m.leagueName && <span>{m.leagueName}</span>}
                        {m.season && <span>Season {m.season}/{String((m.season + 1) % 100).padStart(2, '0')}</span>}
                        {kickoffDate && <span>{kickoffDate}</span>}
                    </div>
                    <div className="match-header-teams">
                        <div className="match-team home">{m.homeTeamName}</div>
                        <div className="match-score">
                            {m.homeScore != null && m.awayScore != null
                                ? `${m.homeScore} – ${m.awayScore}`
                                : 'vs'}
                        </div>
                        <div className="match-team away">{m.awayTeamName}</div>
                    </div>
                    {m.referee && (
                        <div className="match-header-ref">
                            Referee: <strong>{m.referee}</strong>
                        </div>
                    )}
                </div>
            </div>

            <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: '1fr 1fr' }}>
                {/* ===== STATS COMPARISON ===== */}
                <div className="card">
                    <div className="card-header"><h2>Match Statistics</h2></div>
                    <div className="card-body">
                        {statPairs.length === 0 && (
                            <div className="empty-state">No statistics available for this match.</div>
                        )}
                        {statPairs.length > 0 && (
                            <div className="stat-comparison">
                                {statPairs.map((s) => {
                                    const isCard = s.type.toLowerCase().includes('card') || s.type.toLowerCase().includes('foul')
                                    return (
                                        <div key={s.type} className={`stat-row${isCard ? ' highlight-row' : ''}`}>
                                            <div className="stat-val home">{s.home ?? '-'}</div>
                                            <div className="stat-label">{s.type}</div>
                                            <div className="stat-val away">{s.away ?? '-'}</div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* ===== EVENTS TIMELINE ===== */}
                <div className="card">
                    <div className="card-header"><h2>Match Events</h2></div>
                    <div className="card-body">
                        {m.events.length === 0 && (
                            <div className="empty-state">No events available for this match.</div>
                        )}
                        {m.events.length > 0 && (
                            <div className="events-timeline">
                                {m.events.map((e, i) => {
                                    const isHome = e.teamId === m.homeTeamId
                                    const teamName = isHome ? m.homeTeamName : m.awayTeamName
                                    const minute = e.elapsed != null
                                        ? `${e.elapsed}'${e.extra ? `+${e.extra}` : ''}`
                                        : ''
                                    return (
                                        <div key={i} className={`event-row ${isHome ? 'home' : 'away'}`}>
                                            <div className="event-minute">{minute}</div>
                                            <div className="event-icon">{eventIcon(e.type, e.detail)}</div>
                                            <div className="event-info">
                                                <span className="event-detail">{e.detail}</span>
                                                {e.comments && (
                                                    <span className="event-comment">{e.comments}</span>
                                                )}
                                            </div>
                                            <span className={`team-pill ${isHome ? 'team-pill-home' : 'team-pill-away'}`}>
                                                {teamName}
                                            </span>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ===== INCIDENTS PANEL ===== */}
            <div className="card" style={{ marginTop: '1.5rem' }}>
                <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2>Controversial Decisions</h2>
                    {user && !showCreateForm && (
                        <button
                            className="btn btn-primary btn-sm"
                            onClick={() => setShowCreateForm(true)}
                        >
                            + Flag Incident
                        </button>
                    )}
                </div>
                <div className="card-body">
                    {showCreateForm && (
                        <CreateIncidentForm
                            fixtureId={id}
                            events={m.events}
                            onClose={() => setShowCreateForm(false)}
                        />
                    )}

                    {incidentsQ.isLoading && (
                        <div className="empty-state">Loading incidents…</div>
                    )}

                    {incidentsQ.data?.length === 0 && !showCreateForm && (
                        <div className="empty-state">
                            No incidents flagged for this match yet.
                            {user ? ' Click "Flag Incident" to highlight a controversial decision.' : ''}
                        </div>
                    )}

                    {incidentsQ.data && incidentsQ.data.length > 0 && (
                        <div className="incidents-list">
                            {incidentsQ.data.map(inc => (
                                <IncidentCard
                                    key={inc.id}
                                    incident={inc}
                                    user={user ? { id: user.id, username: user.username } : null}
                                    isAdmin={isAdmin}
                                />
                            ))}
                        </div>
                    )}

                    {!user && (
                        <div className="vote-login-prompt" style={{ marginTop: '0.75rem' }}>
                            <Link to="/login">Sign in</Link> to flag incidents, vote, and discuss
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
