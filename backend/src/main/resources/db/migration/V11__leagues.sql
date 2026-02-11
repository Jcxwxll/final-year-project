CREATE TABLE IF NOT EXISTS leagues (
    league_id   INTEGER PRIMARY KEY,
    name        TEXT    NOT NULL,
    country     TEXT,
    logo_url    TEXT
);
