-- The public demo. Its whole state is one row, so that every copy of the server shows the same data.
-- Several demos can share one database: each has its own row.

create table if not exists demo_state (
  app     text primary key,
  -- The release and the day. When it no longer matches, the demo starts from the example data again.
  edition text not null default '',
  version bigint not null default 0,
  data    bytea
);

-- No policies: only the server reads and writes it.
alter table demo_state enable row level security;
