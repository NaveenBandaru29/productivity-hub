import { test } from "node:test";
import assert from "node:assert/strict";
import { recordSchema, type Row } from "../src/hub/backup";
import { byCategory, financeView } from "../src/expenses/ledger";
import {
  categoryHide,
  categoryMove,
  categoryPath,
  categorySave,
  validParent,
} from "../src/expenses/changes";

const category = (id: string, extra: Record<string, unknown> = {}) =>
  recordSchema.parse({
    kind: "expenses.category",
    id,
    updated: 1,
    deleted: false,
    value: { id, name: id[0].toUpperCase() + id.slice(1), type: "expense", icon: "cart", color: "#336699", order: 0, ...extra },
  });
const entry = (value: Record<string, unknown>) =>
  recordSchema.parse({
    kind: "expenses.entry",
    id: "x" + Math.random(),
    updated: 1,
    deleted: false,
    value: { currency: "INR", date: "2026-12-10", title: "", type: "expense", account: "cash", ...value },
  });
function apply(rows: Row[], changes: Row[]) {
  const key = (r: Row) => r.kind + ":" + r.id;
  const next = new Map(rows.map((r) => [key(r), r]));
  for (const c of changes) next.set(key(c), c);
  return [...next.values()];
}
const rows = [category("groceries", { parent: "food" })];

test("cannot nest under a subcategory", () => {
  const f = financeView(rows);
  assert.equal(validParent(f, { id: "snacks", type: "expense" }, "groceries"), false);
  assert.equal(validParent(f, { id: "snacks", type: "expense" }, "food"), true);
  assert.throws(
    () => categorySave(rows, { ...category("snacks", { parent: "groceries" }).value } as never),
    /Subcategories can't contain/,
  );
  // A category with children stays at the top level.
  assert.throws(() => categoryMove(rows, "food", "travel"), /has subcategories/);
  assert.throws(() => categoryMove(rows, "food", "food"), /itself/);
});

test("cannot parent an income category under expense", () => {
  const f = financeView(rows);
  assert.equal(validParent(f, { id: "bonus", type: "income" }, "food"), false);
  assert.equal(validParent(f, { id: "bonus", type: "income" }, "salary"), true);
  assert.throws(() => categoryMove(rows, "salary", "food"), /income category can't sit under an expense/);
});

test("hiding a category with transactions keeps history labels", () => {
  const all = [...rows, entry({ amount: 500, category: "groceries" }), entry({ amount: 300, category: "food" })];
  const hidden = financeView(apply(all, categoryHide(all, "food")));
  assert.equal(hidden.entries.length, 2);
  assert.equal(categoryPath(hidden, "groceries"), "Food › Groceries");
  // Hiding a parent hides its subcategories.
  assert.equal(hidden.categories.find((c) => c.id === "groceries")?.hidden, true);
  assert.equal(hidden.categories.find((c) => c.id === "food")?.hidden, true);
  const shown = financeView(apply(all, categoryHide(all, "food", false)));
  assert.equal(shown.categories.find((c) => c.id === "food")?.hidden, false);
});

test("editing a default category stores a row with the same id", () => {
  const f = financeView([]);
  const food = f.categories.find((c) => c.id === "food")!;
  const changes = categorySave([], { ...food, name: "  Meals " });
  assert.equal(changes.length, 1);
  assert.equal(changes[0].id, "food");
  const after = financeView(apply([], changes));
  assert.equal(after.categories.find((c) => c.id === "food")?.name, "Meals");
  assert.equal(after.categories.filter((c) => c.id === "food").length, 1);
  // A category in use can't switch between income and expense.
  const used = [entry({ amount: 100, category: "food" })];
  assert.throws(() => categorySave(used, { ...food, type: "income" }), /type can't change/);
});

test("byCategory top rolls subcategories up", () => {
  const all = [...rows, entry({ amount: 500, category: "groceries" }), entry({ amount: 300, category: "food" })];
  const f = financeView(all);
  const range = { from: "2026-12-01", through: "2026-12-31" };
  assert.deepEqual(byCategory(f, range, "expense", "top"), [{ category: "food", amount: 800 }]);
  assert.deepEqual(byCategory(f, range, "expense", "sub"), [
    { category: "groceries", amount: 500 },
    { category: "food", amount: 300 },
  ]);
  // Moving a subcategory to the top level stops the roll-up.
  const moved = financeView(apply(all, categoryMove(all, "groceries")));
  assert.equal(moved.categories.find((c) => c.id === "groceries")?.parent, undefined);
  assert.deepEqual(byCategory(moved, range, "expense", "top"), [
    { category: "groceries", amount: 500 },
    { category: "food", amount: 300 },
  ]);
});
