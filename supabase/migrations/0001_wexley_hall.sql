-- Wexley Hall: rooms, bookings, 72 hour holds, leads and event costs.
-- Money is in cents. Public visitors read free days through one function and never touch a table.

create type room as enum ('main-hall', 'loft', 'courtyard');
create type event_type as enum ('wedding', 'company-dinner', 'launch', 'conference', 'party');
create type staff_role as enum ('director', 'coordinator');

create table staff (
  user_id uuid primary key,
  name text not null,
  role staff_role not null
);

create table price_rules (
  version text primary key,
  rules jsonb not null,
  created_at timestamptz not null default now()
);

create table leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_name text not null check (length(contact_name) between 2 and 80),
  contact_email text not null check (position('@' in contact_email) > 1),
  company text,
  type event_type not null,
  event_date date not null,
  guests int not null check (guests between 20 and 500),
  package jsonb not null,
  quote jsonb not null,
  price_version text not null references price_rules,
  status text not null default 'New'
    check (status in ('New', 'Quoted', 'Tour booked', 'Holding', 'Contract sent', 'Booked', 'Lost')),
  source text not null check (source in ('Website', 'Phone')),
  note text not null default '' check (length(note) <= 500),
  tour_at timestamptz unique,
  received_at timestamptz not null default now()
);

create table holds (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  lead_id uuid not null references leads on delete cascade,
  event_date date not null,
  rooms room[] not null check (cardinality(rooms) between 1 and 3),
  quote jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  deposit text not null check (deposit in ('none', 'waiting', 'paid', 'refunded')),
  payment_id text unique,
  closed text check (closed in ('released', 'booked')),
  check (expires_at > created_at)
);
create index holds_lead on holds (lead_id);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references leads,
  name text not null,
  event_date date not null,
  rooms room[] not null check (cardinality(rooms) between 1 and 3),
  package jsonb not null,
  quote jsonb not null,
  deposit_paid int not null default 0 check (deposit_paid >= 0)
);
create index bookings_date on bookings (event_date);
create index bookings_lead on bookings (lead_id);

-- Costs stand apart from bookings, so that a coordinator can read a booking and not its costs.
create table event_costs (
  booking_id uuid primary key references bookings on delete cascade,
  staff int not null check (staff >= 0),
  food int not null check (food >= 0),
  venue int not null check (venue >= 0)
);

-- One row for each room taken on a day. The primary key is what stops two events in one room.
create table room_days (
  room room not null,
  day date not null,
  hold_id uuid references holds on delete cascade,
  booking_id uuid references bookings on delete cascade,
  primary key (room, day),
  check ((hold_id is null) <> (booking_id is null))
);
create index room_days_hold on room_days (hold_id);
create index room_days_booking on room_days (booking_id);

-- Holds that have run out give their rooms back when the next person asks for them.
create function place_hold(p_lead uuid, p_day date, p_rooms room[], p_quote jsonb, p_deposit text, p_ends timestamptz)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  new_hold uuid;
begin
  delete from room_days d using holds h
    where d.hold_id = h.id and d.day = p_day and (h.expires_at <= now() or h.closed = 'released');
  insert into holds (lead_id, event_date, rooms, quote, deposit, expires_at)
    values (p_lead, p_day, p_rooms, p_quote, p_deposit, p_ends) returning id into new_hold;
  insert into room_days (room, day, hold_id) select unnest(p_rooms), p_day, new_hold;
  return new_hold;
exception when unique_violation then
  return null; -- someone else was faster; the hold above is rolled back with this block
end $$;

-- All the public may know: which rooms are taken, and whether by a hold or a booking.
create function taken_rooms(p_from date, p_to date)
returns table (room room, day date, state text) language sql stable security definer set search_path = public as $$
  select d.room, d.day, case when d.booking_id is null then 'held' else 'booked' end
  from room_days d left join holds h on h.id = d.hold_id
  where d.day between p_from and p_to
    and (d.booking_id is not null or (h.expires_at > now() and h.closed is null));
$$;

create function my_role() returns staff_role language sql stable security definer set search_path = public as $$
  select role from staff where user_id = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

alter table staff enable row level security;
alter table price_rules enable row level security;
alter table leads enable row level security;
alter table holds enable row level security;
alter table bookings enable row level security;
alter table event_costs enable row level security;
alter table room_days enable row level security;

create policy "staff read staff" on staff for select using (my_role() is not null);
create policy "staff read prices" on price_rules for select using (my_role() is not null);
create policy "staff use leads" on leads for all using (my_role() is not null) with check (my_role() is not null);
create policy "staff use holds" on holds for all using (my_role() is not null) with check (my_role() is not null);
create policy "staff use bookings" on bookings for all using (my_role() is not null) with check (my_role() is not null);
create policy "staff read room days" on room_days for select using (my_role() is not null);
create policy "director uses costs" on event_costs for all using (my_role() = 'director') with check (my_role() = 'director');

-- Functions are open to everyone by default in Postgres. Only the server may place a hold.
revoke execute on function place_hold(uuid, date, room[], jsonb, text, timestamptz) from public;
