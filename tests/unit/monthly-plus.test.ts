import { expect, it } from "vitest";
import { isMonthlyPlusPrice } from "@/lib/monthly-plus.server";

it("only accepts the approved INR monthly base price", () => {
  const price = { active: true, currency: "inr", unit_amount: 39900, recurring: { interval: "month", interval_count: 1 } };
  expect(isMonthlyPlusPrice(price)).toBe(true);
  expect(isMonthlyPlusPrice({ ...price, recurring: null })).toBe(false);
  expect(isMonthlyPlusPrice({ ...price, currency: "usd" })).toBe(false);
  expect(isMonthlyPlusPrice({ ...price, recurring: { interval: "year", interval_count: 1 } })).toBe(false);
});
