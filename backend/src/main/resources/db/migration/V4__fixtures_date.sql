ALTER TABLE fixtures
    ADD COLUMN IF NOT EXISTS kickoff TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS league_id INT,
    ADD COLUMN IF NOT EXISTS season INT;

CREATE INDEX IF NOT EXISTS idx_fixtures_kickoff ON fixtures (kickoff);
CREATE INDEX IF NOT EXISTS idx_fixtures_league_season ON fixtures (league_id, season);
