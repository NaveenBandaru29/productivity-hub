import { test } from "node:test";
import assert from "node:assert/strict";
import { recordSchema, type Row } from "../src/hub/backup";
import { balances, financeView, netWorth } from "../src/expenses/ledger";
import {
  accountArchive,
  accountDeletion,
  accountOrder,
  accountUsage,
  defaultAccountId,
} from "../src/expenses/changes";
import { accountFlow, accountGroups } from "../src/expenses/accounts/model";

let n = 0;
const entry = (value: Record<string, unknown>, id = "e" + ++n) =>
  recordSchema.parse({
    kind: "expenses.entry",
    id,
    updated: 1,
    deleted: false,
    value: { currency: "INR", date: "2026-12-10", title: "", ...value },
  });
const account = (id: string, type: string, opening = 0, extra: Record<string, unknown> = {}) =>
  recordSchema.parse({
    kind: "expenses.account",
    id,
    updated: 1,
    deleted: false,
    value: { id, name: id[0].toUpperCase() + id.slice(1), type, opening, currency: "INR", color: "#336699", icon: "bank", order: 1, ...extra },
  });
/** Applies returned changes the way mutateRows + reload would. */
function apply(rows: Row[], changes: Row[]) {
  const key = (r: Row) => r.kind + ":" + r.id;
  const next = new Map(rows.map((r) => [key(r), r]));
  for (const c of changes) next.set(key(c), c);
  return [...next.values()];
}

test("deleting an account removes or keeps its transfers atomically", () => {
  const rows = [
    account("bank", "bank", 1000_00),
    account("savings", "savings"),
    entry({ type: "transfer", amount: 400_00, account: "bank", toAccount: "savings" }, "move"),
    entry({ type: "expense", amount: 50_00, account: "bank", category: "food" }, "lunch"),
  ];
  assert.equal(balances(financeView(rows), "2026-12-31").get("bank"), 550_00);
  assert.equal(accountUsage(financeView(rows), "savings"), 1);
  const changes = accountDeletion(rows, "savings");
  // One change set: the account and its transfer together.
  assert.deepEqual(
    changes.map((r) => [r.kind, r.id, r.deleted]),
    [
      ["expenses.account", "savings", true],
      ["expenses.entry", "move", true],
    ],
  );
  const after = financeView(apply(rows, changes));
  assert.equal(balances(after, "2026-12-31").get("bank"), 950_00);
  assert.equal(after.accounts.some((a) => a.id === "savings"), false);
  assert.equal(after.entries.length, 1);
  // Archiving keeps the transfer and the balance.
  const archived = financeView(apply(rows, accountArchive(rows, "savings")));
  assert.equal(balances(archived, "2026-12-31").get("savings"), 400_00);
  assert.equal(archived.entries.length, 2);
  assert.equal(accountGroups(archived, "2026-12-31")[0].accounts.some((l) => l.account.id === "savings"), false);
});

test("cannot delete the last visible account", () => {
  assert.throws(() => accountDeletion([], "cash"), /at least one account/);
  assert.throws(() => accountArchive([], "cash"), /at least one account/);
  const rows = [account("bank", "bank")];
  const changes = accountDeletion(rows, "cash");
  const after = financeView(apply(rows, changes));
  assert.deepEqual(after.accounts.map((a) => a.id), ["bank"]);
  // The default account falls back to the first visible one.
  assert.equal(defaultAccountId(after), "bank");
  assert.throws(() => accountDeletion(apply(rows, changes), "bank"), /at least one account/);
});

test("hidden account excluded from list but kept in history", () => {
  const rows = [
    account("wallet", "wallet", 0, { hidden: true }),
    entry({ type: "expense", amount: 20_00, account: "wallet", category: "food" }),
  ];
  const f = financeView(rows);
  const [assets] = accountGroups(f, "2026-12-31");
  assert.deepEqual(assets.accounts.map((l) => l.account.id), ["cash"]);
  assert.equal(f.entries.length, 1);
  assert.equal(balances(f, "2026-12-31").get("wallet"), -20_00);
  assert.ok(accountGroups(f, "2026-12-31", true)[0].accounts.some((l) => l.account.id === "wallet"));
});

test("includeInTotal false excluded from net worth", () => {
  const rows = [
    account("bank", "bank", 500_00),
    account("loan", "loan", -2000_00, { includeInTotal: false }),
    account("card", "credit_card", -300_00),
  ];
  const f = financeView(rows);
  assert.deepEqual(netWorth(f, "2026-12-31"), { assets: 500_00, liabilities: 300_00, net: 200_00 });
  const groups = accountGroups(f, "2026-12-31");
  assert.equal(groups[0].total, 500_00);
  assert.equal(groups[1].total, -300_00);
  assert.deepEqual(groups[1].accounts.map((l) => l.account.id), ["card", "loan"]);
});

test("reorder writes only moved accounts and account flow splits transfers", () => {
  const rows = [account("bank", "bank", 0, { order: 1 }), account("card", "credit_card", 0, { order: 2 })];
  const changes = accountOrder(rows, ["cash", "card", "bank"]);
  assert.deepEqual(
    changes.map((r) => r.kind === "expenses.account" && [r.id, r.value.order]),
    [["card", 1], ["bank", 2]],
  );
  const flow = accountFlow(
    financeView([
      ...rows,
      entry({ type: "income", amount: 100_00, account: "bank", category: "salary" }),
      entry({ type: "transfer", amount: 30_00, fee: 1_00, account: "bank", toAccount: "card" }),
    ]),
    "bank",
    { from: "2026-12-01", through: "2026-12-31" },
  );
  assert.deepEqual(flow, { income: 100_00, expense: 0, transfersIn: 0, transfersOut: 31_00 });
});
