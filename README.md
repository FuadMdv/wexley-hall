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

No keys are needed. Data is sample data in memory and starts fresh with the server. "Today" is always Tuesday, June 2,
2026 (`src/lib/clock.ts`).

For real Stripe test payments, copy `.env.example` to `.env.local` and add test keys, then forward the webhook with
`stripe listen --forward-to localhost:3000/api/stripe/webhook`. Live keys are refused.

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

## Who sees what

- The public gets free, held or booked, and prices. Never names, costs or profit.
- The events coordinator works with the calendar, leads and holds. Costs and profit are not in any answer the server
  gives them.
- The events director sees costs and profit, and enters the real numbers after an event.
- The owner also sets the margin floor and approves quotes below it. The server refuses to send or book them otherwise.

The home is about profit, so the coordinator starts with the calendar. The person in the top right corner can be changed.

## No AI here

Prices, dates and seating are exact rules, so there is nothing for a model to guess. The contract email is a template.

## The public demo

On a host with several servers the demo needs one Postgres database, or each server would show its own data.

1. Run `supabase/migrations/0003_public_demo.sql` in the database. The demo needs no other table.
2. Set `DATABASE_URL` on the host. Stripe test keys are optional.

The whole state is one row (`src/lib/shared-state.ts`), and it starts over every day at 8:00 UTC and with every release. One change is
saved at a time. That is enough for a demo. A real customer gets the tables from the other migration files.

## Limits

- Leads and new bookings use the usual start time for their kind of event. Customers cannot pick one yet.
- An event can be cancelled in the data and the database, but there is no button or route for it yet.
- Payroll taxes on the gratuity are not counted.
- There is no sign-in. The office opens for whoever visits, and the role is a cookie. Add a sign-in in
  `src/lib/server/people.ts` before real use.
- The venue's own tables in `supabase/migrations` are written and tested, but the app does not use them yet.
- The Stripe code follows its documentation, and the webhook signature is tested. A payment through Stripe itself has not
  been run, because the project has no keys.
- The program sends no email. The office opens the contract draft in its own mail and attaches the contract there.
- Anyone can keep a date for 30 minutes without paying, while the checkout is open. The website's routes need a rate limit.
- Prices, costs, people and companies are invented.
