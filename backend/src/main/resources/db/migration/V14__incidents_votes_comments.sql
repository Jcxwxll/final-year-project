-- ============================================================
-- Incidents: a controversial match event users can vote/discuss
-- ============================================================
CREATE TABLE incidents (
    id          BIGSERIAL    PRIMARY KEY,
    fixture_id  BIGINT       NOT NULL REFERENCES fixtures(fixture_id) ON DELETE CASCADE,
    event_id    BIGINT       REFERENCES fixture_events(id) ON DELETE SET NULL,
    title       TEXT         NOT NULL,
    description TEXT,
    created_by  BIGINT       NOT NULL REFERENCES users(id),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ
);

CREATE INDEX idx_incidents_fixture ON incidents(fixture_id);
CREATE INDEX idx_incidents_event   ON incidents(event_id);

-- ============================================================
-- Votes: one per user per incident (fair / unfair / unsure)
-- ============================================================
CREATE TABLE votes (
    id          BIGSERIAL    PRIMARY KEY,
    incident_id BIGINT       NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    user_id     BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    verdict     TEXT         NOT NULL CHECK (verdict IN ('FAIR', 'UNFAIR', 'UNSURE')),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (incident_id, user_id)
);

CREATE INDEX idx_votes_incident ON votes(incident_id);

-- ============================================================
-- Comments: threaded discussion on an incident
-- ============================================================
CREATE TABLE comments (
    id          BIGSERIAL    PRIMARY KEY,
    incident_id BIGINT       NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    user_id     BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body        TEXT         NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ
);

CREATE INDEX idx_comments_incident ON comments(incident_id);
