CREATE TABLE fixtures (
                          fixture_id BIGINT PRIMARY KEY,
                          referee TEXT,
                          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
