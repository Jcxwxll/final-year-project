-- Add home/away team info to fixtures
alter table fixtures
    add column if not exists home_team_id int,
    add column if not exists away_team_id int,
    add column if not exists home_team_name text,
    add column if not exists away_team_name text;

create index if not exists idx_fixtures_home_team_id on fixtures(home_team_id);
create index if not exists idx_fixtures_away_team_id on fixtures(away_team_id);
