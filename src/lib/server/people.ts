import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { companyDatabase } from "@/company/database";
import { signedInStaff } from "@/company/session";

export type Role = "owner" | "director" | "coordinator";
export type Person = { id: string; name: string; /** What the person does, in words. */ role: string; seesProfit: boolean; /** Sets the margin floor and approves quotes below it. */ isOwner: boolean };

const TITLES: Record<Role, string> = { owner: "Owner", director: "Events director", coordinator: "Events coordinator" };
const personOf = (id: string, name: string, role: Role): Person => ({ id, name, role: TITLES[role], seesProfit: role !== "coordinator", isOwner: role === "owner" });

export const exampleStaff: { id: string; name: string; role: Role }[] = [
  { id: "nora", name: "Nora Whitfield", role: "director" },
  { id: "eli", name: "Eli Barnes", role: "coordinator" },
  { id: "ruth", name: "Ruth Wexley", role: "owner" },
];
/** The people a visitor of the demo can be. */
export const people = exampleStaff.map(({ id, name, role }) => personOf(id, name, role));

export const PERSON_COOKIE = "wexley-person";

/** A venue with its own tables has accounts. The demo has a switch between made-up people instead. */
export const isDemo = () => companyDatabase() === null;

/** Null when nobody is signed in, which cannot happen in the demo. */
export async function signedInPerson(): Promise<Person | null> {
  if (isDemo()) {
    const chosen = (await cookies()).get(PERSON_COOKIE)?.value;
    return people.find((person) => person.id === chosen) ?? people[0];
  }
  const staff = await signedInStaff();
  return staff && personOf(String(staff.id), String(staff.name), staff.role as Role);
}

/** For pages. Routes use `requirePerson`, which answers instead of sending somebody to the sign-in. */
export const currentPerson = async (): Promise<Person> => (await signedInPerson()) ?? redirect("/sign-in");
