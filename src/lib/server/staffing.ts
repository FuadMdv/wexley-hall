import type { EventType, Package } from "../venue";

/** Who works at an event, when, and what it costs. Internal, like everything about costs. */
export const STAFF_ROLES = ["captain", "server", "cook", "bartender"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export const staffRoleNames: Record<StaffRole, string> = { captain: "Event captain", server: "Servers", cook: "Cooks", bartender: "Bartenders" };

/** Clock times in Nashville. A shift that ends before its start time ends on the next day. */
export type Shift = { role: StaffRole; people: number; from: string; to: string };

/** Cents an hour, before payroll taxes. */
const hourly: Record<StaffRole, number> = { captain: 4100, server: 2850, cook: 3400, bartender: 3200 };
/** House rule: a shift longer than this is paid time and a half from here on. */
export const OVERTIME_AFTER_HOURS = 10;
/** Payroll taxes and insurance the venue pays on top of wages. */
const payrollPercent = 12;

/** Until customers pick a time, an event starts at the usual time for its kind. */
export const usualStart: Record<EventType, string> = {
  wedding: "17:00", "company-dinner": "18:00", launch: "17:00", conference: "09:00", party: "17:00",
};

/** Hours before the doors open and after the event ends. */
const around: Record<StaffRole, { setup: number; teardown: number }> = {
  captain: { setup: 2, teardown: 2 }, server: { setup: 2, teardown: 1 }, cook: { setup: 2, teardown: 0 }, bartender: { setup: 1, teardown: 1 },
};
const guestsPerServer = { none: 80, canapes: 30, buffet: 28, family: 16, plated: 10 };
const guestsPerCook = 40;
const guestsPerBartender = 60;

const DAY = 24 * 60;
export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
/** Minutes past 24:00 belong to the next morning. */
export const clockTime = (minutes: number) => {
  const inDay = ((minutes % DAY) + DAY) % DAY;
  return `${String(Math.floor(inDay / 60)).padStart(2, "0")}:${String(inDay % 60).padStart(2, "0")}`;
};
export const minutesBetween = (from: string, to: string) => (minutesOf(to) - minutesOf(from) + DAY) % DAY;
export const addMinutes = (time: string, minutes: number) => clockTime(minutesOf(time) + minutes);

export function planShifts(p: Package, startsAt: string): Shift[] {
  const shift = (role: StaffRole, people: number, hours: number): Shift => ({
    role, people,
    from: addMinutes(startsAt, -around[role].setup * 60),
    to: addMinutes(startsAt, (hours + around[role].teardown) * 60),
  });
  const shifts = [shift("captain", 1, p.hours), shift("server", Math.ceil(p.guests / guestsPerServer[p.menu]), p.hours)];
  if (p.menu !== "none") shifts.push(shift("cook", Math.ceil(p.guests / guestsPerCook), p.hours));
  if (p.bar !== "none") shifts.push(shift("bartender", Math.ceil(p.guests / guestsPerBartender), p.barHours));
  return shifts.filter((item) => item.people > 0);
}

export type StaffLine = Omit<Shift, "role"> & {
  role: string;
  /** Hours for one person. Setup, event and teardown add up to `hours`; overtime is a part of them. */
  setupHours: number;
  eventHours: number;
  teardownHours: number;
  hours: number;
  overtimeHours: number;
  hourly: number;
  regularPay: number;
  overtimePay: number;
  payroll: number;
  cents: number;
  /** The part of `cents` that is overtime, with its payroll taxes. */
  overtimeCents: number;
};

function staffLine({ role, people, from, to }: Shift, startsAt: string, eventMinutes: number): StaffLine {
  const minutes = minutesBetween(from, to);
  const overtime = Math.max(0, minutes - OVERTIME_AFTER_HOURS * 60);
  const regularPay = Math.round((people * (minutes - overtime) * hourly[role]) / 60);
  const overtimePay = Math.round((people * overtime * hourly[role] * 3) / 120);
  // Rounded one by one, so that regular and overtime cost always add up to the line.
  const regularPayroll = Math.round((regularPay * payrollPercent) / 100);
  const overtimePayroll = Math.round((overtimePay * payrollPercent) / 100);

  // Counted from the start of the event. Someone who seems to come half a day early in fact comes after midnight.
  let arrives = minutesOf(from) - minutesOf(startsAt);
  if (arrives < -DAY / 2) arrives += DAY;
  const leaves = arrives + minutes;
  const setup = Math.max(0, Math.min(leaves, 0) - arrives);
  const teardown = Math.max(0, leaves - Math.max(arrives, eventMinutes));

  return {
    role: staffRoleNames[role], people, from, to,
    setupHours: setup / 60, eventHours: (minutes - setup - teardown) / 60, teardownHours: teardown / 60,
    hours: minutes / 60, overtimeHours: overtime / 60, hourly: hourly[role],
    regularPay, overtimePay, payroll: regularPayroll + overtimePayroll,
    cents: regularPay + overtimePay + regularPayroll + overtimePayroll,
    overtimeCents: overtimePay + overtimePayroll,
  };
}

export function staffCost(shifts: Shift[], startsAt: string, eventMinutes: number) {
  const lines = shifts.map((shift) => staffLine(shift, startsAt, eventMinutes));
  const add = (key: "regularPay" | "overtimePay" | "payroll" | "cents" | "overtimeCents") => lines.reduce((sum, line) => sum + line[key], 0);
  return { lines, regularPay: add("regularPay"), overtimePay: add("overtimePay"), payroll: add("payroll"), overtimeCents: add("overtimeCents"), total: add("cents") };
}
