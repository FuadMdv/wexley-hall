-- Event profit: real guests, hours and bills, a margin floor, and the owner's word on low quotes.
-- Money is in cents. Profit itself is never stored: the app works it out from these facts.

alter type staff_role add value 'owner';

-- Compared as text, because a new enum value cannot be used in the transaction that adds it.
create function sees_costs() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(my_role()::text in ('owner', 'director'), false);
$$;
create function is_owner() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(my_role()::text = 'owner', false);
$$;

alter table bookings
  add column starts_at time not null default '17:00',
  add column cancelled_on date,
  add column fee_kept int not null default 0 check (fee_kept >= 0),
  add constraint fee_only_when_cancelled check (cancelled_on is not null or fee_kept = 0);

-- Takes the place of event_costs, which had three sums and could not say why an event missed its plan.
-- 0001 has not been run on a real database, so there are no rows to carry over.
drop table event_costs;
create table event_actuals (
  booking_id uuid primary key references bookings on delete cascade,
  -- A cancelled event has a row too, with no guests and only the bills that could not be undone.
  guests int not null check (guests between 0 and 1000),
  ended_at time,
  shifts jsonb not null default '[]' check (jsonb_typeof(shifts) = 'array'),
  food int not null check (food >= 0),
  drinks int not null check (drinks >= 0),
  cleaning int not null check (cleaning >= 0),
  utilities int not null check (utilities >= 0),
  wear int not null check (wear >= 0),
  hired int not null check (hired >= 0),
  extras_billed int not null default 0 check (extras_billed >= 0)
);

create table venue_settings (
  only_row boolean primary key default true check (only_row),
  margin_floor_percent int not null check (margin_floor_percent between 0 and 60)
);
insert into venue_settings (margin_floor_percent) values (15);

-- No margin here: the whole office reads this table.
create table quote_approvals (
  lead_id uuid primary key references leads on delete cascade,
  state text not null default 'asked' check (state in ('asked', 'approved', 'refused')),
  asked_by uuid not null references staff,
  asked_at timestamptz not null default now(),
  decided_by uuid references staff,
  decided_at timestamptz,
  check ((state = 'asked') = (decided_by is null)),
  check ((decided_by is null) = (decided_at is null))
);

-- An approval is for one quote. A new quote starts without it.
create function drop_old_approval() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from quote_approvals where lead_id = new.id;
  return new;
end $$;
create trigger quote_changed after update on leads for each row
  when (old.quote is distinct from new.quote or old.package is distinct from new.package)
  execute function drop_old_approval();

create function free_cancelled_rooms() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from room_days where booking_id = new.id;
  return new;
end $$;
create trigger booking_cancelled after update on bookings for each row
  when (old.cancelled_on is null and new.cancelled_on is not null)
  execute function free_cancelled_rooms();

alter table event_actuals enable row level security;
alter table venue_settings enable row level security;
alter table quote_approvals enable row level security;

create policy "costs are for the owner and the director" on event_actuals for all using (sees_costs()) with check (sees_costs());
create policy "the same people read the floor" on venue_settings for select using (sees_costs());
create policy "the owner sets the floor" on venue_settings for update using (is_owner()) with check (is_owner());
create policy "staff read approvals" on quote_approvals for select using (my_role() is not null);
create policy "staff ask" on quote_approvals for insert with check (my_role() is not null and state = 'asked');
create policy "the owner answers" on quote_approvals for update using (is_owner()) with check (is_owner());
