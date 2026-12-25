# Decisions

**Half of the service charge is income.** The other half is a gratuity: it goes to the event team in full, so the ledger
shows it beside sales tax and the refundable deposit, as money that only passes through. None of the three is in a total.
The split is this venue's own rule, in `ledger.ts`.

**Contribution and profit are two numbers.** Contribution is income less staff, catering and venue costs: is this event
better than an empty hall? Profit also carries the event's share of lease, insurance and salaries, by the hour the hall is
taken. A weekday conference can have a good contribution and almost no profit, and both are worth knowing.

**Each reason for a gap is counted in cents, and together they are the gap.** More guests are priced at the planned cost per
guest, so they are not mixed up with a kitchen that charged more. Overtime is the full price of the late hours, with payroll
taxes, apart from regular hours.

**Break-even is found by trying every guest count.** Staff comes in whole people and the minimum spend bends the line, so a
formula would be wrong. A small event can pay for itself where a middle one does not, so the answer keeps every range.

**A low quote waits for the owner.** The server checks the margin floor before a quote or a contract goes out and before a
hold becomes a booking. An approval is for one price: a new quote drops it. A coordinator sees only "needed" or "approved".
By trying many discounts they could guess where the limit lies, but not the costs behind it.

**Overtime starts after ten hours in one shift.** This is a house rule, not a reading of labor law. A shift through midnight
is one shift.

**A cancelled event keeps its fee and its lost bills.** It gives the room back and stays out of the averages.

**A booking keeps its own quote.** Prices change every year. An agreed price must not, so bookings, holds and leads store
the quote with the version of the price list it came from.

**The minimum spend is a line of its own.** The customer sees why the total went up, and the lines always add up to the
total. In the profit it counts as room income.

**Paying customers block the date too.** Two people could otherwise pay for one Saturday. The date is kept for 30 minutes,
the shortest Stripe checkout, and the 72 hours start when the money arrives. If a payment comes too late and the room is
gone, the hold stays ended and the office sees a deposit to send back.

**A hold ends by the clock, not by a job.** Every reading compares the end time with now, so no timer can fail. In Postgres,
old holds give up their rooms when the next person asks.

**Two holds at once: one wins.** In memory the check and the write happen in one step. In Postgres the primary key
(room, day) decides.

**The price is worked out in the browser and again on the server.** The browser needs it at once while someone moves a
slider. The server never reads a price from a request.

**Tables never move.** The places in a room depend on the room and its furniture, not on the guest count. More guests add
tables, and the ones already standing stay where they are.

**Costs live in their own table.** Row level security works on rows, not columns. With costs apart, a coordinator can read
a booking without them.

**Planned costs until the event is over.** They come from staffing rules and hired items. Afterwards the director enters
the guests, hours and bills, and the ledger keeps both, so it can say why they differ.

**Friday to Sunday are wider in the calendar.** That is where most events and most of the profit are.
