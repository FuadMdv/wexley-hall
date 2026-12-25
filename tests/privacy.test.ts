import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { monthOffers, tourDays } from "@/lib/server/public";

const files = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((item) => (item.isDirectory() ? files(join(folder, item.name)) : [join(folder, item.name)])).filter((name) => /\.tsx?$/.test(name));

it("sends the public only the state and the price of a room", async () => {
  const [day] = await monthOffers("2026-06", 120, "seated");
  expect(Object.keys(day).sort()).toEqual(["date", "past", "spaces"]);
  for (const space of day.spaces) expect(Object.keys(space).sort()).toEqual(["fits", "minimum", "room", "space", "state"]);
  expect(Object.keys((await tourDays())[0]).sort()).toEqual(["date", "times"]);
});

it("keeps costs and profit out of the public pages and out of browser code", () => {
  const publicFiles = [...files("src/app/(site)"), ...files("src/components/site"), ...files("src/app/api").filter((name) => !name.includes("/office/")), "src/lib/server/public.ts", "src/lib/server/customers.ts"];
  for (const name of publicFiles) expect(readFileSync(name, "utf8"), name).not.toMatch(/server\/(costs|profit|office|ledger|staffing|whatIf|approvals)|\.\/(costs|profit|office|ledger|staffing|whatIf|approvals)"/);
  // Office screens run in the browser too: they may use the types, never the code.
  for (const name of files("src/components")) {
    for (const line of readFileSync(name, "utf8").split("\n")) {
      if (line.includes("@/lib/server/")) expect(line, name).toMatch(/^import type/);
    }
  }
});
