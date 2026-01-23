-- Add referee_id FK on fixtures

ALTER TABLE fixtures
    ADD COLUMN IF NOT EXISTS referee_id BIGINT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_fixtures_referee'
      AND table_name = 'fixtures'
  ) THEN
ALTER TABLE fixtures
    ADD CONSTRAINT fk_fixtures_referee
        FOREIGN KEY (referee_id) REFERENCES referees(id);
END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_fixtures_referee_id ON fixtures(referee_id);
