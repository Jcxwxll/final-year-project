CREATE TABLE sync_state (
                            id BIGSERIAL PRIMARY KEY,
                            job_name TEXT NOT NULL UNIQUE,
                            last_success_at TIMESTAMPTZ,
                            last_cursor TEXT,
                            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
