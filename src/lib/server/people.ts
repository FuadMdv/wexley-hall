import { cookies } from "next/headers";

/**
 * Who works in the office. There is no sign-in yet: the person is chosen in the menu and kept in a cookie,
 * and the first one is used when nothing is chosen. A real sign-in replaces only `currentPerson`.
 */
export type Person = { id: string; name: string; role: string; seesProfit: boolean; /** Sets the margin floor and approves quotes below it. */ isOwner: boolean };

export const people: Person[] = [
  { id: "nora", name: "Nora Whitfield", role: "Events director", seesProfit: true, isOwner: false },
  { id: "eli", name: "Eli Barnes", role: "Events coordinator", seesProfit: false, isOwner: false },
  { id: "ruth", name: "Ruth Wexley", role: "Owner", seesProfit: true, isOwner: true },
];

export const PERSON_COOKIE = "wexley-person";

export async function currentPerson(): Promise<Person> {
  const chosen = (await cookies()).get(PERSON_COOKIE)?.value;
  return people.find((person) => person.id === chosen) ?? people[0];
}
