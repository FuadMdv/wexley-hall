import type { Metadata } from "next";
import { RoomCalendar } from "@/components/office/RoomCalendar";
import { today } from "@/lib/clock";
import { monthOf } from "@/lib/dates";
import { calendarMonth } from "@/lib/server/office";
import { currentPerson } from "@/lib/server/people";
import "./calendar.css";

export const metadata: Metadata = { title: "Calendar" };

export default async function CalendarPage() {
  const person = await currentPerson();
  // The key drops the figures of the previous person when the role is switched.
  return <RoomCalendar key={person.id} first={await calendarMonth(monthOf(today()), person)} />;
}
