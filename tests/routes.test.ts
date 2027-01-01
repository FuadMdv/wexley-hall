import Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { quote } from "@/lib/pricing";
import type { Package } from "@/lib/venue";
import { pack } from "./helpers";

const cookie = { person: "" };
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (cookie.person ? { value: cookie.person } : undefined) }) }));

const post = (body: unknown, headers?: HeadersInit) => new Request("http://localhost/api", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });
const params = <T>(value: T) => ({ params: Promise.resolve(value) });
const contact = { name: "Priya Kendall", email: "priya@mail.example" };
const hold = async (chosen: Package) => (await import("@/app/api/holds/route")).POST(post({ package: chosen, contact }));
const records = async () => (await import("@/lib/server/store")).store.read();

// Every test starts with fresh sample records.
beforeEach(() => {
  vi.resetModules();
  delete (globalThis as { wexleyStore?: unknown }).wexleyStore;
  cookie.person = "";
});
afterEach(() => vi.unstubAllEnvs());

describe("holding a date", () => {
  it("goes from the form through the test checkout to a 72 hour hold", async () => {
    const answer = await hold(pack());
    expect(answer.status).toBe(201);
    const { checkout } = await answer.json();
    const token = checkout.match(/\/hold\/(.+)\/checkout$/)![1];
    const { POST } = await import("@/app/api/holds/[token]/test-payment/route");
    expect((await POST(post({}), params({ token }))).status).toBe(200);
    const saved = (await records()).holds.find((item) => item.token === token)!;
    expect(saved).toMatchObject({ deposit: "paid", expiresAt: "2026-06-05T15:00:00.000Z" });
  });

  it("answers the second person that the date is gone", async () => {
    const [first, second] = await Promise.all([hold(pack()), hold(pack({ space: "whole" }))]);
    expect([first.status, second.status]).toEqual([201, 409]);
  });

  it("ignores a price sent by the browser", async () => {
    await hold({ ...pack(), total: 1, quote: { total: 1 } } as Package);
    expect((await records()).holds.at(-1)!.quote.total).toBe(quote(pack()).total);
  });

  it("refuses too many guests, a past date and a broken body", async () => {
    expect((await hold(pack({ guests: 230 }))).status).toBe(400);
    expect((await hold(pack({ date: "2026-06-01" }))).status).toBe(400);
    expect((await (await import("@/app/api/holds/route")).POST(post("{"))).status).toBe(400);
  });
});

describe("Stripe", () => {
  it("refuses a live key and lets the date go", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_" + "live_made_up_for_this_test");
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await hold(pack())).status).toBe(502);
    expect((await records()).holds.at(-1)!.closed).toBe("released");
  });

  it("marks a deposit as paid only when the webhook signature is right", async () => {
    const { checkout } = await (await hold(pack())).json();
    const token = checkout.match(/\/hold\/(.+)\/checkout$/)![1];
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_made_up");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_made_up");
    const { POST } = await import("@/app/api/stripe/webhook/route");
    const payload = JSON.stringify({ type: "checkout.session.completed", data: { object: { payment_status: "paid", metadata: { token }, payment_intent: "pi_1" } } });
    const deposit = async () => (await records()).holds.at(-1)!.deposit;

    expect((await POST(post(payload, { "stripe-signature": "t=1,v1=wrong" }))).status).toBe(400);
    expect(await deposit()).toBe("waiting");
    const signature = await Stripe.webhooks.generateTestHeaderStringAsync({ payload, secret: "whsec_made_up" });
    expect((await POST(post(payload, { "stripe-signature": signature }))).status).toBe(200);
    expect(await deposit()).toBe("paid");
  });

  it("turns the test payment off once a Stripe key is set", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_made_up");
    const { POST } = await import("@/app/api/holds/[token]/test-payment/route");
    expect((await POST(post({}), params({ token: "sample-hold-41" }))).status).toBe(404);
  });
});

describe("roles", () => {
  const eventJson = async (id: string) => {
    const { GET } = await import("@/app/api/office/events/[id]/route");
    return (await GET(post({}), params({ id }))).text();
  };
  it("gives a coordinator no costs or profit in any answer", async () => {
    cookie.person = "eli";
    const { GET: calendar } = await import("@/app/api/office/calendar/route");
    const { GET: profit } = await import("@/app/api/office/profit/route");
    const { leadDetails } = await import("@/lib/server/office");
    const { currentPerson } = await import("@/lib/server/people");
    const answers = [
      await (await calendar(new Request("http://localhost/api?month=2026-06"))).text(),
      await eventJson("B-240"),
      await eventJson("B-222"),
      await eventJson("B-264"),
      JSON.stringify(await leadDetails(await currentPerson())),
    ];
    for (const text of answers) expect(text).not.toMatch(/profit|cost|margin|staffPlan|ledger|"account"|"money"/i);
    expect((await profit(new Request("http://localhost/api?period=finished"))).status).toBe(403);
  });
  it("saves the real numbers after the event, and only for people who see profit", async () => {
    const { PUT } = await import("@/app/api/office/events/[id]/actuals/route");
    const { actualsFromPlan } = await import("@/lib/server/costs");
    const put = (id: string, body: unknown) => PUT(post(body), params({ id }));
    const booking = (await records()).bookings.find((item) => item.id === "B-237")!;
    const plan = actualsFromPlan(booking.package, booking.startsAt);

    cookie.person = "eli";
    expect((await put("B-237", plan)).status).toBe(403);
    cookie.person = "nora";
    expect((await put("B-240", plan)).status).toBe(409); // still ahead
    expect((await put("B-264", plan)).status).toBe(409); // cancelled
    expect((await put("B-237", { ...plan, food: -1 })).status).toBe(400);
    expect((await put("B-237", { ...plan, endedAt: booking.startsAt })).status).toBe(400);
    expect((await put("B-237", { ...plan, endedAt: "25:00" })).status).toBe(400);
    const saved = await (await put("B-237", { ...plan, food: plan.food + 40000 })).json();
    expect(saved.money.costsAreFinal).toBe(true);
    expect(saved.account.comparison).toMatchObject({ gap: -40000, reasons: [{ key: "catering", cents: -40000 }] });
  });
  it("cancels an event once, keeps the fee and frees the room", async () => {
    const { POST } = await import("@/app/api/office/events/[id]/cancel/route");
    const cancel = (id: string, body: unknown) => POST(post(body), params({ id }));
    const { takenPackages } = await import("@/lib/server/records");
    const taken = async () => takenPackages((await records()).bookings).length;
    const bills = { feeKept: 200000, food: 30000, hired: 5000 };
    const before = await taken();

    cookie.person = "eli";
    expect((await cancel("B-240", bills)).status).toBe(403);
    cookie.person = "nora";
    expect((await cancel("B-237", bills)).status).toBe(409); // already took place
    expect((await cancel("B-240", { ...bills, feeKept: 90_000_00 })).status).toBe(400);
    const saved = await (await cancel("B-240", bills)).json();
    expect(saved).toMatchObject({ cancelledOn: "2026-06-02", money: { totalIncome: 200000, totalCosts: 35000, profit: 165000 } });
    expect((await cancel("B-240", bills)).status).toBe(409);
    expect(await taken()).toBe(before - 1);
  });
});

describe("the margin floor", () => {
  const lead = async (id: string) => (await records()).leads.find((item) => item.id === id)!;
  const patch = async (id: string, body: unknown) => (await import("@/app/api/office/leads/[id]/route")).PATCH(post(body), params({ id }));
  const answer = async (id: string, body: unknown) => (await import("@/app/api/office/leads/[id]/approval/route")).POST(post(body), params({ id }));
  const tryOut = async (id: string, body: unknown) => (await import("@/app/api/office/leads/[id]/what-if/route")).POST(post(body), params({ id }));
  const setFloor = async (percent: number) => (await import("@/app/api/office/margin-floor/route")).PUT(post({ percent }));

  it("stops a low quote until the owner approves this very quote", async () => {
    cookie.person = "eli";
    expect((await patch("L-61", { discountPercent: 35 })).status).toBe(200);
    expect((await patch("L-61", { status: "Quoted" })).status).toBe(409);
    expect((await answer("L-61", { action: "ask" })).status).toBe(200);
    const { total } = (await lead("L-61")).quote;
    expect((await answer("L-61", { action: "approve", total })).status).toBe(403);
    cookie.person = "nora";
    expect((await answer("L-61", { action: "approve", total })).status).toBe(403);
    cookie.person = "ruth";
    expect((await answer("L-61", { action: "approve", total: total - 1 })).status).toBe(409);
    expect((await answer("L-61", { action: "approve", total })).status).toBe(200);
    cookie.person = "eli";
    expect((await patch("L-61", { status: "Quoted" })).status).toBe(200);
    // Another discount is another quote.
    expect((await patch("L-61", { discountPercent: 38 })).status).toBe(200);
    expect((await patch("L-61", { status: "Contract sent" })).status).toBe(409);
  });

  it("does not let a refused quote be asked again or go out", async () => {
    cookie.person = "ruth";
    const { total } = (await lead("L-66")).quote;
    expect((await answer("L-66", { action: "refuse", total })).status).toBe(200);
    cookie.person = "eli";
    expect((await answer("L-66", { action: "ask" })).status).toBe(409);
    expect((await patch("L-66", { status: "Quoted" })).status).toBe(409);
    expect((await patch("L-66", { status: "Lost" })).status).toBe(200);
  });

  it("holds a low price for the lead, but does not book it without the owner", async () => {
    const { POST: place } = await import("@/app/api/office/holds/route");
    const { POST: act } = await import("@/app/api/office/holds/[id]/route");
    const { id } = await (await place(post({ leadId: "L-66" }))).json();
    expect((await records()).holds.at(-1)!.quote).toEqual((await lead("L-66")).quote); // the discount stays
    expect((await act(post({ action: "book" }), params({ id }))).status).toBe(409);
    cookie.person = "ruth";
    await answer("L-66", { action: "approve", total: (await lead("L-66")).quote.total });
    expect((await act(post({ action: "book" }), params({ id }))).status).toBe(200);
  });

  it("is set by the owner alone and works at once", async () => {
    cookie.person = "nora";
    expect((await setFloor(5)).status).toBe(403);
    expect((await patch("L-61", { status: "Quoted" })).status).toBe(200);
    cookie.person = "ruth";
    expect((await setFloor(61)).status).toBe(400);
    expect((await setFloor(50)).status).toBe(200);
    expect((await patch("L-61", { status: "Contract sent" })).status).toBe(409);
  });

  it("tries a change without saving it, and shows a coordinator the price only", async () => {
    const before = await lead("L-61");
    const full = await (await tryOut("L-61", { guests: 150, discountPercent: 10 })).json();
    expect(full.quote).toEqual(quote({ ...before.package, guests: 150 }, 10));
    expect(full.money.change.profit).toBe(full.money.after.profit - full.money.before.profit);
    expect(await lead("L-61")).toEqual(before);
    cookie.person = "eli";
    const text = await (await tryOut("L-61", { discountPercent: 40 })).text();
    expect(JSON.parse(text).approval).toBe("needed");
    expect(text).not.toMatch(/profit|cost|margin|break|staff|money/i);
    expect((await (await import("@/app/api/office/margin-floor/route")).GET()).status).toBe(403);
    expect((await tryOut("L-61", { discountPercent: 41 })).status).toBe(400);
    expect((await tryOut("L-61", { guests: 221 })).status).toBe(400);
  });

  it("never takes a discount from the public", async () => {
    await hold({ ...pack(), discountPercent: 40, quote: { discountPercent: 40 } } as Package);
    expect((await records()).holds.at(-1)!.quote).toEqual(quote(pack()));
  });
});

describe("the office", () => {
  const act = async (id: string, action: string) => (await import("@/app/api/office/holds/[id]/route")).POST(post({ action }), params({ id }));

  it("books a hold with its agreed price and marks the lead", async () => {
    const before = await records();
    const live = before.holds.find((item) => item.contact.name === "Megan Sutter")!;
    expect((await act(live.id, "book")).status).toBe(200);
    expect((await act(live.id, "book")).status).toBe(409);
    const after = await records();
    expect(after.bookings.at(-1)).toMatchObject({ name: "Sutter and Walsh", quote: live.quote, depositPaid: 50000 });
    expect(after.leads.find((lead) => lead.id === live.leadId)!.status).toBe("Booked");
  });

  it("sends a deposit back once, and not while the hold is live", async () => {
    const { holds } = await records();
    const ended = holds.find((item) => item.contact.name === "Kate Dorsey")!;
    const live = holds.find((item) => item.contact.name === "Megan Sutter")!;
    expect((await act(live.id, "refund")).status).toBe(409);
    expect((await act(ended.id, "refund")).status).toBe(200);
    expect((await act(ended.id, "refund")).status).toBe(409);
  });

  it("prices a lead again when the guests change, but not under a hold", async () => {
    const { PATCH } = await import("@/app/api/office/leads/[id]/route");
    expect((await PATCH(post({ guests: 150 }), params({ id: "L-61" }))).status).toBe(200);
    expect((await records()).leads.find((lead) => lead.id === "L-61")).toMatchObject({ package: { guests: 150 } });
    expect((await PATCH(post({ guests: 221 }), params({ id: "L-61" }))).status).toBe(400);
    expect((await PATCH(post({ guests: 150 }), params({ id: "L-62" }))).status).toBe(409);
  });

  it("gives one tour time to one person", async () => {
    const { POST } = await import("@/app/api/tours/route");
    const tour = { contact, type: "wedding", date: "2026-10-17", guests: 100, tourDate: "2026-06-03", tourTime: "10:00 AM" };
    expect((await POST(post(tour))).status).toBe(201);
    expect((await POST(post(tour))).status).toBe(409);
  });
});
