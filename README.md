# Wexley Hall

[![Checks](https://github.com/FuadMdv/wexley-hall/actions/workflows/checks.yml/badge.svg)](https://github.com/FuadMdv/wexley-hall/actions/workflows/checks.yml)

The events office of a made-up event venue in Germantown, Nashville: a Main Hall, a Loft and a Courtyard.

A couple used to write "Are you free on June 13 for 120 people, and how much?" and wait two days. Here the
office sees at once which room is free, draws it to scale for their guests, and answers with the full price. A date is held
for 72 hours, and the owner sees what each event really earns.

Next.js 16, React 19, TypeScript, Zod, Stripe, Postgres (tested with PGlite), Vitest.

![The events office: a quote with its room and its price, the dates on hold, and the profit of each month](docs/home.png)

## Screens

**Office** (`/office`, the address opens here)

- **Home**: the hall as it would stand for the party that waits for a price. Move the guests and tables come and go, try a
  discount, and the price and the profit follow. The owner also answers the quotes that wait for approval here. Below are
  the next booked evenings, each with its own floor plan. An evening opens its full account.
- **Calendar**: the month of the hall. Each event carries its profit. Pick an event for its
  account; pick a hold to book or release it; pick a free day to hold a room by phone.
- **Leads**: the quote of each lead with what the venue keeps, next to the floor plan. The guest and discount sliders
  redraw both, and a quote below the margin floor goes to the owner. The contract email is drafted for a person to send.
- **Holds**: the room and how much is left of the 72 hours of a hold, and the deposits to send back.
- **Profit**: the events of each week on top of each other, losses below the line. Pick an event type or a day
  of the week to light its events, and an event for its full account.

## For the hall's website

The website itself is not part of this project. The server has the routes it would call, each with tests:

| Route | What it does |
| --- | --- |
| `GET /api/availability` | Which rooms are free on each day of a month, and their prices. No names |
| `POST /api/holds` | Keeps a date for 30 minutes and starts the $500 deposit through Stripe Checkout |
| `POST /api/stripe/webhook` | A paid deposit turns that into a 72 hour hold. Only a signed message counts |
| `POST /api/tours` | Books a tour time and adds the lead |

A hold from the website stands in the office calendar like one made by phone. Customers come back from Stripe to
`/hold/[token]` on the website, whose address is `SITE_URL`.

## Run it

```
npm install
npm run dev
```

No keys are needed. Data is sample data in memory and starts fresh with the server. In the demo "today" is always Tuesday,
June 2, 2026 (`src/lib/clock.ts`).

For real Stripe test payments, copy `.env.example` to `.env.local` and add test keys, then forward the webhook with
`stripe listen --forward-to localhost:3000/api/stripe/webhook`. The demo refuses live keys.

```
npm run typecheck
npm run lint
npm test
npm run build
```

## Where the rules are

| File | Rule |
| --- | --- |
| `src/lib/pricing.ts` | Day and season prices, minimum spend, service, tax |
| `src/lib/venue.ts` | Rooms, capacity by layout, what a package may contain |
| `src/lib/availability.ts`, `holds.ts` | Which rooms are free, 72 hour holds, refunds |
| `src/lib/floorplan.ts` | Tables, chairs, stage and bar in feet |
| `src/lib/server/staffing.ts` | Shifts, overtime, payroll taxes, shifts through midnight |
| `src/lib/server/costs.ts` | Catering, venue and fixed costs, planned and real |
| `src/lib/server/ledger.ts` | One event's account, and the reasons it missed its plan |
| `src/lib/server/whatIf.ts`, `approvals.ts` | Break-even, discounts, the margin floor, the owner's approval |
| `src/lib/server/profit.ts` | Sums by event type, weekday and weekend |
| `src/lib/server/store.ts` | The only way to the data |
| `supabase/migrations/` | The same rules as constraints and row level security |
| `src/company/` | How a venue's own tables and accounts work |

## Who sees what

- The public gets free, held or booked, and prices. Never names, costs or profit.
- The events coordinator works with the calendar, leads and holds. Costs and profit are not in any answer the server
  gives them.
- The events director sees costs and profit, and enters the real numbers after an event.
- The owner also sets the margin floor and approves quotes below it. The server refuses to send or book them otherwise.

The home is about profit, so the coordinator starts with the calendar. In the demo the person in the top right corner can be changed.

## No AI here

Prices, dates and seating are exact rules, so there is nothing for a model to guess. The contract email is a template.

## For a venue: its own tables and accounts

The demo needs no sign-in, and a visitor can look at it as any of the example people. With `COMPANY_DATABASE_URL` set, the
switch between people is gone: everybody signs in with an email and a password, "today" is the real day, and everything is
kept in the tables of `supabase/migrations`. Any Postgres works; on a plain one the setup adds the few parts of Supabase the
tables expect.

```
export COMPANY_DATABASE_URL=postgres://...
npm run db:setup -- --example     # tables, example people and their records, moved to this week
npm run account -- ruth@wexley.example "Ruth Wexley"
npm run build && npm start
```

Leave out `-- --example` for an empty venue, and add a role after the name to create the first person.

- Passwords are saved as scrypt hashes, session tokens as SHA-256 hashes. A session lasts 12 hours, and a new password ends all of them.
- After five wrong passwords the account waits 15 minutes. Whoever knows an email can cause that wait on purpose.
- There is no screen for accounts and no "forgot password": both go through `npm run account`.
- One change is saved at a time, and a page reads all the tables. That fits one office, not a chain of them.
- `tests/company.test.ts` runs in memory with PGlite, and in GitHub Actions on a Postgres 17 server with an ordinary user.
- No real company has worked on it yet.
- The roles are `owner`, `director` and `coordinator`. Every route of the office asks who is there.
- Holds from a website need Stripe: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `SITE_URL`. Live keys are accepted only here, never in the demo, and have not been tried. Holds by phone work without it.
- Prices, costs and the hours for tours are constants in `src/lib`. A venue changes them there.

## The public demo

On a host with several servers the demo needs one Postgres database, or each server would show its own data.

1. Run `supabase/migrations/0003_public_demo.sql` in the database. The demo needs no other table.
2. Set `DATABASE_URL` on the host. Stripe test keys are optional.

The whole state is one row (`src/lib/shared-state.ts`), and it starts over every day at 8:00 UTC and with every release. One change is
saved at a time. That is enough for a demo. A real customer gets the tables described above.

## Limits

- Leads and new bookings use the usual start time for their kind of event. Customers cannot pick one yet.
- Cancelling an event says what to send back, but the refund itself is made by hand.
- Payroll taxes on the gratuity are not counted.
- The Stripe code follows its documentation, and the webhook signature is tested. A payment through Stripe itself has not
  been run, because the project has no keys.
- The program sends no email. The office opens the contract draft in its own mail and attaches the contract there.
- Anyone can keep a date for 30 minutes without paying, while the checkout is open. One visitor can send six
  forms in ten minutes, counted by each server on its own; an attack from many places needs the host's firewall.
- Prices, costs, people and companies are invented.
