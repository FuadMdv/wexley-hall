import { expect, it } from "vitest";
import { isTooOften } from "@/lib/server/visit-limit";

const from = (address?: string) => new Request("http://localhost/", { headers: address ? { "x-forwarded-for": address } : {} });
const MINUTE = 60_000;

it("lets a visitor send six forms in ten minutes, and again later", () => {
  const tries = Array.from({ length: 7 }, (_, i) => isTooOften(from("192.0.2.1"), i * MINUTE));
  expect(tries).toEqual([false, false, false, false, false, false, true]);
  expect(isTooOften(from("192.0.2.2"), 7 * MINUTE)).toBe(false);
  expect(isTooOften(from("192.0.2.1"), 11 * MINUTE)).toBe(false);
});

it("does not trust an address the visitor made up", () => {
  const tries = Array.from({ length: 7 }, (_, i) => isTooOften(from(`198.51.100.${i}, 192.0.2.9`), 0));
  expect(tries.at(-1)).toBe(true);
});
