create table if not exists referees (
                                        id bigserial primary key,
                                        name text not null unique,
                                        created_at timestamptz not null default now()
    );
