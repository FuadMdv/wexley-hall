import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { saveAccount } from "@/company/accounts";
import { companyDatabase } from "@/company/database";

/**
 * `npm run account -- <email> "<Full Name>" [role]` gives somebody a password, and adds them first when they are new.
 * The password is asked for, so it does not stay in the shell's history.
 */
const [email, name, role] = process.argv.slice(2);
const db = companyDatabase();
if (!db) throw new Error("Set COMPANY_DATABASE_URL first.");
if (!email || !name) throw new Error('Write it like this: npm run account -- name@company.example "Full Name" role');

let [person] = await db.query("select id from staff where name = $1", [name]);
if (!person && !role) throw new Error(`There is no ${name} yet. Add a role at the end to create this person.`);

const input = createInterface({ input: process.stdin, output: process.stdout });
const password = await input.question("New password, at least 12 characters: ");
input.close();
if (!person) [person] = await db.query("insert into staff (id, name, role) values ($1, $2, $3) returning id", [randomUUID(), name, role]);
await saveAccount(db, String(person.id), email, password);
console.log(`${name} can sign in as ${email} now.`);
process.exit(0);
