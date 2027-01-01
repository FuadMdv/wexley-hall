import { companyDatabase } from "@/company/database";
import { migrate } from "@/company/migrate";
import { addExample } from "@/company/tables";

/** `npm run db:setup` creates the tables. With `-- --example` it also adds the example people and their work. */
const db = companyDatabase();
if (!db) throw new Error("Set COMPANY_DATABASE_URL first.");

const added = await migrate(db, (sql) => db.query(sql));
console.log(added.length ? `Added: ${added.join(", ")}` : "The tables are up to date.");

if (process.argv.includes("--example")) {
  if ((await db.query("select 1 from staff limit 1")).length) throw new Error("There are people in this database. The example goes only into an empty one.");
  await addExample(db);
  console.log("Added the example. Give somebody a password next, see README.");
}
process.exit(0);
