import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate } from "../src/expenses/calculator";

const ok = (expr: string, minor: number, currency = "INR") =>
  assert.deepEqual(evaluate(expr, currency), { ok: true, minor }, expr);
const fails = (expr: string, error: string | RegExp, currency = "INR") => {
  const result = evaluate(expr, currency);
  assert.equal(result.ok, false, expr);
  if (!result.ok) assert.match(result.error, typeof error === "string" ? new RegExp("^" + error) : error);
};

test("exact decimal arithmetic rounds once, half-up", () => {
  ok("0.1+0.2", 30);
  ok("100/3", 3333);
  ok("200/3", 6667);
  ok("(12.5+7.5)*2", 4000);
  ok("(12.5+7.5)×2", 4000);
  ok("10÷4", 250);
  ok("10 − 2.5", 750);
  ok("2+3*4", 1400);
  ok("2*(3+4)", 1400);
  ok("-5+10", 500);
  ok("1,250.50", 125050);
  ok("0.005", 1);
  ok("0.004+0.001", 1);
  ok("1500.5", 1501, "JPY");
  ok("1500.4", 1500, "JPY");
});

test("rejects bad results and input", () => {
  fails("5-10", "Amount must be more than zero");
  fails("0", "Amount must be more than zero");
  fails("0.004", "Amount must be more than zero");
  fails("1/0", "Can't divide by zero");
  fails("1000000000", /maximum/);
  fails("999999999.99+1", /maximum/);
  fails("", /Enter an amount/);
  fails("1.2.3", /Check/);
  fails("2+", /Check/);
  fails("(2+3", /Check/);
  fails("2+3)", /Check/);
  fails("abc", /Check/);
  fails("1e5", /Check/);
});
