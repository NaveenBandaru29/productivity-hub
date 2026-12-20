import { test } from "node:test";
import assert from "node:assert/strict";
import { recordSchema, type Row } from "../src/hub/backup";
import { financeView, totals } from "../src/expenses/ledger";
import {
  activeFilterCount,
  filterProblem,
  groupByDay,
  groupByMonth,
  matcher,
  queryEntries,
} from "../src/expenses/history/query";

let n = 0;
const entry = (value: Record<string, unknown>, id = "e" + ++n) =>
  recordSchema.parse({
    kind: "expenses.entry",
    id,
    updated: ++n,
    deleted: false,
    value: { currency: "INR", date: "2026-12-10", title: "", ...value },
  });
const account = (id: string, name: string) =>
  recordSchema.parse({
    kind: "expenses.account",
    id,
    updated: 1,
    deleted: false,
    value: { id, name, type: "bank", opening: 0, currency: "INR", color: "#336699", icon: "bank", order: 1 },
  });
const rows: Row[] = [
  account("bank", "Bank"),
  recordSchema.parse({
    kind: "expenses.category",
    id: "groceries",
    updated: 1,
    deleted: false,
    value: { id: "groceries", name: "Groceries", type: "expense", parent: "food", icon: "cart", color: "#336699", order: 0 },
  }),
  entry({ type: "expense", amount: 250_00, account: "cash", category: "groceries", title: "Crème brûlée", tags: ["Treat"], method: "upi", date: "2026-12-01" }, "a"),
  entry({ type: "expense", amount: 100_00, account: "bank", category: "travel", title: "Bus", date: "2026-12-02" }, "b"),
  entry({ type: "income", amount: 5000_00, account: "bank", category: "salary", title: "Pay", note: "December", date: "2026-12-02" }, "c"),
  entry({ type: "transfer", amount: 100_00, fee: 2_00, account: "bank", toAccount: "cash", date: "2026-11-30" }, "d"),
  entry({ type: "expense", amount: 100_00, account: "cash", category: "food", title: "Lunch", date: "2026-12-03" }, "e"),
];
const f = financeView(rows);
const ids = (filter: Parameters<typeof queryEntries>[1], sort = { by: "date" as const, dir: "desc" as const }) =>
  queryEntries(f, filter, sort).map((e) => e.id);

test("each filter field alone", () => {
  assert.deepEqual(ids({ text: "creme" }), ["a"]);
  assert.deepEqual(ids({ text: "treat" }), ["a"]);
  assert.deepEqual(ids({ text: "groceries" }), ["a"]);
  assert.deepEqual(ids({ text: "december" }), ["c"]);
  assert.deepEqual(ids({ text: "250" }), ["a"]);
  assert.deepEqual(ids({ text: "bank" }).sort(), ["b", "c", "d"]);
  assert.deepEqual(ids({ types: ["income"] }), ["c"]);
  assert.deepEqual(ids({ types: ["transfer"] }), ["d"]);
  // A parent category matches its subcategories.
  assert.deepEqual(ids({ categories: ["food"] }), ["e", "a"]);
  assert.deepEqual(ids({ categories: ["groceries"] }), ["a"]);
  // The Fees & charges slice includes fees on transfers, not the transfer principal.
  assert.deepEqual(ids({ categories: ["fees"] }), ["d"]);
  // Transfers appear under both accounts.
  assert.deepEqual(ids({ accounts: ["cash"] }), ["e", "a", "d"]);
  assert.deepEqual(ids({ accounts: ["bank"] }), ["c", "b", "d"]);
  assert.deepEqual(ids({ methods: ["upi"] }), ["a"]);
  assert.deepEqual(ids({ tags: ["treat"] }), ["a"]);
  assert.deepEqual(ids({ from: "2026-12-02", through: "2026-12-02" }), ["c", "b"]);
  assert.deepEqual(ids({ min: 100_00, max: 100_00 }), ["e", "b", "d"]);
});

test("combined filters and totals agree", () => {
  const filter = { types: ["expense" as const], accounts: ["cash"], from: "2026-12-01" };
  assert.deepEqual(ids(filter), ["e", "a"]);
  assert.equal(totals(f, { from: "2026-12-01", through: "2026-12-31" }, matcher(f, filter)).expense, 350_00);
  assert.equal(activeFilterCount(filter), 3);
  assert.equal(activeFilterCount({}), 0);
  assert.equal(filterProblem({ min: 500, max: 100 }), "Minimum must not be more than maximum.");
  assert.equal(filterProblem({ from: "2026-12-05", through: "2026-12-01" }), "Start date must be on or before end date.");
  assert.equal(filterProblem({ min: 100, max: 500 }), null);
});

test("sort by amount is stable on ties", () => {
  assert.deepEqual(ids({}, { by: "amount", dir: "desc" } as never), ["c", "a", "e", "b", "d"]);
  assert.deepEqual(ids({}, { by: "amount", dir: "asc" } as never), ["e", "b", "d", "a", "c"]);
  assert.deepEqual(ids({}, { by: "date", dir: "asc" } as never), ["d", "a", "b", "c", "e"]);
  assert.deepEqual(ids({}, { by: "category", dir: "asc" } as never).slice(0, 2), ["e", "a"]);
});

test("group by day and month", () => {
  const days = groupByDay(queryEntries(f, {}, { by: "date", dir: "desc" }));
  assert.deepEqual(
    days.map((d) => [d.date, d.income, d.expense, d.items.length]),
    [
      ["2026-12-03", 0, 100_00, 1],
      ["2026-12-02", 5000_00, 100_00, 2],
      ["2026-12-01", 0, 250_00, 1],
      ["2026-11-30", 0, 2_00, 1],
    ],
  );
  const months = groupByMonth(queryEntries(f, {}, { by: "date", dir: "desc" }));
  assert.deepEqual(months.map((m) => [m.date, m.income, m.expense, m.items.length]), [
    ["2026-12", 5000_00, 450_00, 4],
    ["2026-11", 0, 2_00, 1],
  ]);
});
