# Wexley Hall

Website and events office for a made-up event venue in Germantown, Nashville: a Main Hall, a Loft and a Courtyard.

A couple used to write "Are you free on June 13 for 120 people, and how much?" and wait two days. Here they pick the date,
see the room set up to scale for their guests with the full price, and hold it for 72 hours with a $500 refundable deposit.
The office works from the same calendar and sees what each event really earns.

Next.js 16, React 19, TypeScript, Zod, Stripe, Postgres (tested with PGlite), Vitest.

![The events office: a week of the three rooms and a quote to send](docs/home.png)

## Screens

**Office** (`/office`, the address opens here; the public site is at `/site`)

- **Home**: a week of the three rooms with every event, its guests and its planned profit, and the quote to send. Press an event to open its account. Below, income and profit by month with the booked months in a lighter blue, and three figures of the year.
  A month lists its events, and an event opens its full account. Next to it, the quote for a new lead: try a discount and
  see what you would earn. The owner also answers the quotes that wait for approval here.
- **Calendar**: the month of the hall. Each event carries its profit. Pick an event for its
  account; pick a hold to book or release it; pick a free day to hold a room by phone.
- **Leads**: the quote of each lead with what the venue keeps, next to the floor plan. The guest and discount sliders
  redraw both, and a quote below the margin floor goes to the owner. The contract email is drafted for a person to send.
- **Holds**: the room and how much is left of the 72 hours of a hold, and the deposits to send back.
- **Profit**: the events of each week on top of each other, losses below the line. Pick an event type or a day
  of the week to light its events, and an event for its full account.

**Public site**

- **Home**: event, date and guests give the full price on the first screen, in the smallest room that fits and is free.
  Below it, the Main Hall to scale with a guest slider, the rooms, and a year of weekends: free, held or booked.
- **Check a date**: a month of room prices for the chosen number of guests, and the rooms of the picked day.
- **Build your event**: the floor plan and the total stay in sight while every choice changes them. Each line of the price
  shows how much of the total it takes.
- **Hold the date**: 72 hours for a $500 deposit, the test checkout, and the customer's page with what happens next.
- **Book a tour**: two weeks of tour times.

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

The home is about profit, so the coordinator starts with the calendar. The person at the bottom of the menu can be changed.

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
- The site sends no email. The office opens the contract draft in its own mail and attaches the contract there.
- Anyone can keep a date for 30 minutes without paying, while the checkout is open. A public site needs a rate limit.
- Prices, costs, people and companies are invented. The photographs of the public site are linked from Unsplash.
