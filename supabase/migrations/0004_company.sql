-- What a venue needs to work on these tables every day: the full package of a hold, and sign-in.

alter table staff rename column user_id to id;
create or replace function my_role() returns staff_role language sql stable security definer set search_path = public as $$
  select role from staff where id = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

alter table holds add column package jsonb not null default '{}';
alter table bookings
  add column short_name text not null default '',   -- one or two words for a calendar cell
  add column contact_name text not null default '',
  add column contact_email text not null default '',
  add column company text;

-- The name as it was that day, so an old answer stays readable after somebody has left.
alter table quote_approvals drop constraint quote_approvals_asked_by_fkey, drop constraint quote_approvals_decided_by_fkey;
alter table quote_approvals alter column asked_by type text, alter column decided_by type text;

-- A hold that ran out gives its rooms back when the next one wants them. `place_hold` did this only for its own callers.
create function free_ended_holds() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from room_days d using holds h
    where d.hold_id = h.id and d.room = new.room and d.day = new.day and (h.id = new.hold_id or h.expires_at <= now() or h.closed is not null);
  return new;
end $$;
create trigger room_wanted before insert on room_days for each row execute function free_ended_holds();

-- The list every quote points to. The prices themselves are worked out in src/lib/pricing.ts.
insert into price_rules (version, rules) values ('2026-1', '{"version":"2026-1","room":{"main-hall":{"saturday":680000,"friday":520000,"sunday":460000,"weekday":340000},"loft":{"saturday":260000,"friday":210000,"sunday":190000,"weekday":150000},"courtyard":{"saturday":180000,"friday":150000,"sunday":130000,"weekday":90000},"whole":{"saturday":980000,"friday":760000,"sunday":670000,"weekday":510000}},"minimum":{"main-hall":{"saturday":1800000,"friday":1200000,"sunday":1000000,"weekday":600000},"loft":{"saturday":600000,"friday":450000,"sunday":400000,"weekday":200000},"courtyard":{"saturday":500000,"friday":350000,"sunday":300000,"weekday":150000},"whole":{"saturday":3000000,"friday":2200000,"sunday":1800000,"weekday":1000000}},"season":{"peak":1,"standard":0.9,"quiet":0.75},"includedHours":6,"extraHour":{"main-hall":45000,"loft":20000,"courtyard":15000,"whole":70000},"menu":{"none":0,"canapes":3400,"buffet":4800,"family":6200,"plated":7800},"barPerHour":{"none":0,"soft":300,"beer-wine":900,"full":1300},"chair":{"standard":0,"crossback":600},"linenPerTable":2800,"danceFloor":90000,"stage":80000,"sound":{"none":0,"speakers":35000,"projector":60000},"serviceRate":0.2,"taxRate":0.0925}') on conflict do nothing;

-- The order in which rows were added. The app reads them back in it.
alter table venue_settings add column seq bigint generated always as identity;
alter table leads add column seq bigint generated always as identity;
alter table quote_approvals add column seq bigint generated always as identity;
alter table holds add column seq bigint generated always as identity;
alter table bookings add column seq bigint generated always as identity;
alter table event_actuals add column seq bigint generated always as identity;
alter table room_days add column seq bigint generated always as identity;

-- ---------- Sign-in ----------

create table accounts (
  person_id uuid primary key references staff on delete cascade,
  email text not null unique check (email = lower(email) and email like '%_@_%'),
  password_hash text not null,               -- scrypt, with a salt of its own
  failed_tries integer not null default 0 check (failed_tries >= 0),
  locked_until timestamptz
);

create table sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'), -- the token itself is only in the browser
  person_id uuid not null references accounts on delete cascade,
  expires_at timestamptz not null
);
create index on sessions (person_id);

-- Only the server reads these: there are no policies and no grants.
alter table accounts enable row level security;
alter table sessions enable row level security;
revoke all on accounts, sessions from anon, authenticated;
