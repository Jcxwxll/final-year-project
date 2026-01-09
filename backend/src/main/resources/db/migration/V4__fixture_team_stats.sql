create table if not exists fixture_team_stats (
                                                  id bigserial primary key,
                                                  fixture_id bigint not null,
                                                  team_id int not null,
                                                  stat_type varchar(64) not null,
    value_text varchar(64),
    value_number numeric,
    updated_at timestamptz not null default now()
    );

create index if not exists idx_fixture_team_stats_fixture on fixture_team_stats(fixture_id);
create index if not exists idx_fixture_team_stats_team on fixture_team_stats(team_id);

alter table fixture_team_stats
    add constraint fk_fixture_team_stats_fixture
        foreign key (fixture_id) references fixtures(fixture_id)
            on delete cascade;
