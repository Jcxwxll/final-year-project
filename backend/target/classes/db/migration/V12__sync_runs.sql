CREATE TABLE sync_runs (
    id              BIGSERIAL       PRIMARY KEY,
    from_date       DATE            NOT NULL,
    to_date         DATE            NOT NULL,
    league_id       INTEGER,
    season          INTEGER,
    days_processed  INTEGER         NOT NULL,
    fixtures_upserted   INTEGER     NOT NULL,
    fixtures_enriched   INTEGER     NOT NULL,
    events_upserted     INTEGER     NOT NULL,
    stats_upserted      INTEGER     NOT NULL,
    status          TEXT            NOT NULL DEFAULT 'SUCCESS',
    error_message   TEXT,
    started_at      TIMESTAMPTZ     NOT NULL,
    finished_at     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    triggered_by    TEXT
);
