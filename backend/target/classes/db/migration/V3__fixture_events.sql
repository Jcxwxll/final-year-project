create table if not exists fixture_events (
                                              id bigserial primary key,
                                              fixture_id bigint not null,
                                              elapsed int,
                                              extra int,
                                              team_id int,
                                              player_id int,
                                              assist_id int,
                                              type varchar(32),
    detail varchar(64),
    comments text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
    );

create index if not exists idx_fixture_events_fixture on fixture_events(fixture_id);

alter table fixture_events
    add constraint fk_fixture_events_fixture
        foreign key (fixture_id) references fixtures(fixture_id)
            on delete cascade;
