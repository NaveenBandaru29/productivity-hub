# Finance Manager Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Grow the Expense Tracker module of Productivity Hub into a full offline personal finance manager (accounts, income, transfers, budgets, calendar, statistics, recurring, cards, loans, investments, goals, receipts, export, lock) without changing the stack or breaking existing data.

**Architecture:** Everything stays inside the hub's record system: new Zod record kinds under the `expenses.` prefix, written only through `mutateRows` (one SQLite exclusive transaction per write), loaded into Zustand `useHub`. Account balances, budgets, statistics and net worth are **never stored**; they are derived by one pure ledger module (`src/expenses/ledger.ts`) from transactions, so an add, edit or delete can never double-deduct or drift. All money is integer minor units (paise for INR).

**Tech Stack:** Expo 58, React Native 0.88, Expo Router, expo-sqlite / IndexedDB, Zustand, Zod 4, react-native-svg (charts, no chart library), expo-notifications, expo-sharing, expo-document-picker. New in later phases: `expo-image-picker`, `expo-location`, `expo-print`, `expo-local-authentication` (all need a new EAS dev/production build, which Naveen runs), `fflate` (pure JS, for .xlsx).

**Spec:** Naveen's request in the "Plan finance manager upgrade" thread (21 sections + phase priorities). Reference app for features only: Money Manager by Realbyte. No branding, assets or exact UI copied.

**Source of truth for the existing app:** `E:\Projects\mobile-apps\productivity-hub` (the uploaded project-files copy is older and has no `src/expenses/`).

## What exists today (inspected 18-Dec-2026)

- `src/expenses/` (uncommitted): one `expenses.entry` kind `{currency:"INR", paise, title, category (8 fixed names), date}`, table `expense_entries`, backup version 12. Screen = month picker, totals, category breakdown, list, bottom-sheet editor. Past dates only. Widget "Spent today" and a weekly Insights metric (`src/insights/metrics.ts`).
- Hub plumbing to reuse: `mutateRows`/`write` (`src/hub/storage.ts`), `recordSchema` + `backupSchema` + `portable()` (`src/hub/backup.ts`), `tables` + `loadRecords` migration hook (`src/hub/database.ts`), `ActionSheet`, `Picker`, `Choices`, `Page`, `Panel`, `Btn`, `EmptyState`, `usePopup().confirm`, `Reveal/Touch`, `useColors`, `formatDate`, `formatTime`, notes media chunk storage (`src/notes/media.ts`, `notes_media`), planner `calendarGrid`, module alert reconcile (`src/hub/module-notifications.ts`), section switching via `?section=` (`src/wellbeing/screen.tsx`).
- `storage.ts` currently skips alert reconciliation for `expenses.entry`; that must change once budgets and recurring alerts exist.

## Global Constraints

- Never commit. Leave all changes uncommitted for Naveen. Never start EAS builds; list the commands instead.
- Follow AGENTS.md: write only through `mutateRows`, return only changed rows, check migrations and backup compatibility on every schema edit, reuse `ui.tsx`/`design.ts`/`theme.ts`/`motion.tsx`, dates shown with `formatDate` (DD-MMM-YYYY), times with `formatTime`.
- Keep the existing tech stack. No backend, no network calls, no paid APIs.
- Money: integers in minor units only. No `parseFloat` on user input, no float sums. Max single amount `99_999_999_999` minor units (existing `maxPaise`).
- Existing data must load unchanged: legacy `expenses.entry` rows (with `paise` and a category name) and version 12 backups must parse and display as expenses from the built-in Cash account.
- Every new record kind is added to `recordSchema`, `tables` (SQLite) and the backup version gate. New backup version: **13**. Device-only kinds (lock PIN hash, alert state) are excluded in `portable()`.
- Balances, budget usage, statistics and net worth come only from `src/expenses/ledger.ts` selectors. No screen sums transactions itself.
- No fake data, sample charts or dead buttons. A feature that the stack cannot support is shown as unavailable with a reason, not faked.
- Tests: pure logic in `tests/finance-*.test.ts` (`npx tsx --test`), screens in `tests/finance-*.spec.tsx` (`npx jest --runInBand`). Each phase ends with `npm run typecheck`, `npm run lint`, `npm test` green.

## Review Focus

1. **Editing a transaction's type or accounts** (expense → transfer, changing the destination account): every affected account's balance must reflect only the new version, with nothing left on the old account. Test: `ledger edits move postings` (Task 1.2).
2. **Recurring catch-up after days offline, month-end anchors, deleted occurrences:** opening the app after three missed months creates each missed occurrence exactly once, a schedule on the 31st lands on 28/29-Feb, and an occurrence the user deleted is not recreated. Tests in Task 2.4.
3. **Deleting or hiding an account that has transactions:** no orphaned postings; the user chooses archive (history kept) or delete-with-transactions after confirmation; transfers to a deleted account are removed together. Test: `deleting an account removes or keeps its transfers atomically` (Task 1.3).
4. **Restoring a backup or importing a CSV twice:** no duplicate transactions, a v12 backup still restores, a newer local edit wins over an older backup. Tests in Tasks 1.1 and 4.4.
5. **Calculator and odd amounts:** `0.1+0.2`, `100/3`, results ≤ 0, values above the maximum, and zero-decimal currencies (JPY) must round once at the end (half-up) or be rejected with a message. Test in Task 1.4.

---

## Key design decisions (apply to every phase)

| Topic | Decision |
| --- | --- |
| Module name | Rename "Expense Tracker" to **"Finance"** (short name "Finance"); keep route `/expenses` and the `expenses.` record prefix so links, tables and backups keep working. |
| Navigation | Keep hub tabs (Today, Apps, Insights, Settings) untouched. Inside the module, use the Wellbeing pattern: a `Choices` section bar driven by `?section=`: **Overview, Transactions, Calendar, Stats, Accounts, Budgets**, icons with labels (labels drop to icon-only with accessibility labels below 400 dp). A header button opens **More**: Recurring, Bookmarks, Cards, Loans, Investments & assets, Goals, Categories, Import & export, Finance settings. Editors are routes: `/expenses/entry`, `/expenses/account`, etc. A persistent Add button (with long-press bookmarks) is on every section. |
| Ledger | `postings(entry)`: expense → `[-amount]` on account; income → `[+amount]`; transfer → `[-(amount+fee)]` on source, `[+amount]` on destination, fee counts as an expense in `feeCategory` (default "fees"). Transfers are never income or expense. |
| Liabilities | Credit card and loan accounts carry negative balances (money owed). A card purchase is an expense once, on the card account. A card repayment is a transfer bank → card. A loan EMI is a transfer bank → loan for the principal part, with the interest part as the transfer fee in category "Loan interest". |
| Debit cards | A debit card is card details on a bank/savings/current account, not a separate balance (spending on it reduces the bank balance, as in reality). |
| Investments and assets | Buying = transfer into an investment/FD/asset account. Market value is a separate `expenses.valuation` row; profit/loss = latest valuation − ledger balance. Net worth uses the latest valuation when present. |
| Future dates | Allowed. Entries dated after today count in reports for their date but are excluded from "current balance" and shown as Scheduled. |
| Defaults | Default categories and the Cash account live in code, not as seeded rows. Rows store only user-created or edited categories/accounts (an edited default is stored under the same id). Old backups and fresh installs need no seeding writes. |
| Charts | Small reusable SVG components (donut, bars, line) in `src/expenses/charts/`, tap to select a point/segment with a readout. Follow the `dataviz` skill when building them. |
| Currency | One app currency chosen in Finance settings (INR default; any ISO 4217 code). Minor-unit exponent from `Intl.NumberFormat(...).resolvedOptions().maximumFractionDigits`. No FX conversion (offline, no rate source); changing currency relabels amounts and warns first. Grouping: Indian (1,00,000) or international (100,000). |

---

## Phase 1: Core foundation

Delivers: accounts, income/expense/transfer, categories with subcategories, tags, payment methods, calculator input, transaction history with search/filters/sort, and the Overview dashboard. Old expense data appears unchanged under Cash.

### Task 1.1: Record schemas, legacy migration and backup v13

**Files:**
- Create: `src/expenses/records.ts` (all finance Zod records, tables, migrations), `tests/finance-records.test.ts`
- Modify: `src/expenses/model.ts` (keep `readPaise`/`money` exports as wrappers until callers move), `src/hub/backup.ts`, `src/hub/database.ts`, `src/hub/database.web.ts` (only if it lists kinds), `src/hub/storage.ts` (remove `expenses.entry` from the skip list)

**Interfaces (Produces):**
- `entryValue` Zod object: `{ type: "expense"|"income"|"transfer", amount: int 1..maxMinor, currency: string(3), date: DateKey, time?: "HH:MM", account: string, toAccount?: string, fee: int ≥0 (default 0), feeCategory?: string, category?: string, title: string ≤100, note: string ≤1000 (default ""), tags: string[] ≤20 each 1..30 (default []), method?: PaymentMethodId, receipts: ReceiptMeta[] (default []), location?: {lat:number,lng:number,label?:string}, recurring?: {schedule:string, due:DateKey}, goal?: string, importKey?: string }`, refined: transfer ⇒ `toAccount` set and ≠ `account`, no `category`; expense/income ⇒ `category` set, `fee` 0.
- `expenseRecord` (kind `"expenses.entry"`) uses `z.preprocess(upgradeLegacyEntry, entryValue)` where `upgradeLegacyEntry` maps `{paise, category:"Food"}` → `{type:"expense", amount:paise, account:"cash", category:"food", tags:[], ...}`.
- New kinds: `expenses.account`, `expenses.category`, `expenses.preferences` (id `"settings"`). (Later phases add `expenses.budget`, `expenses.recurring`, `expenses.bookmark`, `expenses.goal`, `expenses.valuation`, `expenses.lock`, `expenses.alertState` to this file.)
- `accountValue`: `{ id, name 1..40, type: AccountType, opening: int (may be negative), currency, color: "#rrggbb", icon: IconName, note ≤200, includeInTotal: bool, hidden: bool, archived: bool, order: int, card?: CardDetails, loan?: LoanDetails }`. `AccountType = "cash"|"bank"|"savings"|"current"|"credit_card"|"wallet"|"upi"|"investment"|"fixed_deposit"|"loan"|"asset"|"other"`.
- `categoryValue`: `{ id, name 1..30, type:"expense"|"income", parent?: string, icon, color, order, hidden }`.
- `preferencesValue`: `{ currency, grouping:"indian"|"international", weekStart:0..6 (default 1), monthStart:1..28 (default 1), defaultAccount, defaultExpenseCategory, defaultIncomeCategory, hideAmounts: bool, notify: {...} }`.
- `financeTables` record and `financeMigration` SQL string (tables `expense_accounts`, `expense_categories`, `expense_preferences`; existing `expense_entries` kept).
- `loadRecords` rewrites legacy entry bodies once (same pattern as the notes migration).
- `encodeBackup` emits version 13 when any `expenses.*` kind other than `expenses.entry` exists, or any entry is non-legacy; `backupSchema` accepts 13 and rejects new kinds in versions < 13.

- [ ] **Step 1: Write failing tests** in `tests/finance-records.test.ts`:
  - `legacy entry upgrades`: parsing `{kind:"expenses.entry", value:{currency:"INR", paise:12550, title:"Lunch", category:"Food", date:"2026-12-01"}}` yields `value.type==="expense"`, `amount===12550`, `account==="cash"`, `category==="food"`, `tags` `[]`.
  - `transfer validation`: transfer with `toAccount===account` throws; transfer with `category` throws; expense without `category` throws.
  - `backup v12 still restores` (existing v12 fixture parses); `backup v12 rejects expenses.account`; `encodeBackup` of an account row gives `version: 13`.
  - `amount bounds`: `0`, negative, `99_999_999_999 + 1` rejected.
- [ ] **Step 2:** Run `npx tsx --test tests/finance-records.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `src/expenses/records.ts` and wire `backup.ts`, `database.ts`, `storage.ts`. Default category ids: lowercase of the 8 old names (`food`,`travel`,`shopping`,`home`,`bills`,`health`,`leisure`,`other`) plus income defaults `salary`,`business`,`interest`,`gift`,`refund`,`other-income`, and system categories `fees`, `loan-interest`.
- [ ] **Step 4:** Run the new test and `npx tsx --test tests/expenses.test.ts`. Expected: PASS (existing expense tests unchanged or updated only for the new field names).

### Task 1.2: Ledger (single source of truth)

**Files:** Create `src/expenses/ledger.ts`, `src/expenses/money.ts`, `tests/finance-ledger.test.ts`

**Interfaces (Produces):**
- `money.ts`: `minorDigits(currency): number`, `parseAmount(input: string, currency): number | null`, `formatMoney(minor: number, prefs: {currency, grouping}, opts?: {sign?: boolean, hidden?: boolean}): string` (hidden ⇒ `"••••"`), `percent(part: number, whole: number): number` (integer tenths, no floats in storage).
- `ledger.ts`:
  - `type Finance = { accounts: Account[]; categories: Category[]; entries: Entry[]; prefs: Preferences }`
  - `financeView(rows: Row[]): Finance` memoized by `rows` identity (module-level `WeakMap`). Merges code defaults with stored rows, drops tombstones, sorts entries by date desc, time desc, updated desc.
  - `postings(e: Entry): { account: string; amount: number }[]`
  - `balances(f: Finance, asOf: DateKey): Map<string, number>` (opening + postings dated ≤ asOf)
  - `totals(f: Finance, range: {from: DateKey, through: DateKey}, filter?: EntryFilter): { income: number; expense: number; net: number; savingsRate: number | null }` (fees count as expense; transfers excluded; `savingsRate` in tenths of a percent, `null` when income is 0)
  - `byCategory(f, range, type: "expense"|"income", level: "top"|"sub"): {category: string; amount: number}[]` sorted desc; subcategory spending rolls up into the parent at `"top"`.
  - `accountClass(type: AccountType): "asset"|"liability"`; `netWorth(f, asOf, valuations?): {assets: number; liabilities: number; net: number}` (only accounts with `includeInTotal`).
- [ ] **Step 1: Write failing tests:**
  - `expense, income, transfer balances`: Cash opening 1000_00; expense 200_00; income 500_00 to Bank; transfer Bank→Cash 100_00 fee 5_00 ⇒ Cash 900_00, Bank 395_00; `totals` income 500_00, expense 205_00 (200 + fee), transfer not counted.
  - `ledger edits move postings`: same entry id re-parsed as transfer Cash→Savings; Bank balance back to opening, Savings +amount.
  - `credit card purchase and repayment`: card opening 0; expense 3000_00 on card; transfer Bank→Card 3000_00 ⇒ card 0, bank −3000_00, total expense 3000_00 (counted once).
  - `future-dated entries`: entry dated tomorrow excluded from `balances(f, today)` but in `totals` for tomorrow's range.
  - `formatMoney`: `formatMoney(12345678_90, {currency:"INR", grouping:"indian"})==="₹1,23,45,678.90"`; JPY `1500` → `"¥1,500"`; hidden → `"••••"`.
  - `parseAmount`: `"12.5"`→1250, `"12.555"`→null, `"1,200"`→120000, `""`→null.
- [ ] **Step 2:** Run `npx tsx --test tests/finance-ledger.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Replace every sum in `src/expenses/report.tsx`, `screen.tsx` and `src/insights/metrics.ts` with ledger calls.
- [ ] **Step 4:** Run the ledger test, `tests/expenses.test.ts`, and `npx jest --runInBand tests/hub.spec.tsx`. Expected: PASS.

### Task 1.3: Accounts

**Files:** Create `src/expenses/accounts/list.tsx`, `src/expenses/accounts/editor.tsx`, `src/expenses/accounts/detail.tsx`, `src/expenses/actions.ts`, `app/expenses/account.tsx`; Test `tests/finance-accounts.test.ts`, `tests/finance-accounts.spec.tsx`

**Interfaces:**
- Consumes: `financeView`, `balances`, `netWorth`, `formatMoney`.
- Produces in `actions.ts`: `saveAccount(a: AccountValue): Promise<void>`, `reorderAccounts(ids: string[]): Promise<void>`, `archiveAccount(id): Promise<void>`, `deleteAccount(id: string, withEntries: true): Promise<void>` (one `mutateRows` call tombstoning the account and every entry whose `account` or `toAccount` is it), `accountUsage(f, id): number` (entry count).
- [ ] **Step 1: Failing tests:** `deleting an account removes or keeps its transfers atomically` (delete Savings with one transfer from Bank ⇒ transfer tombstoned, Bank balance restored, both in one write); `cannot delete the last visible account`; `hidden account excluded from list but kept in history`; `includeInTotal false excluded from net worth`; spec: account list groups Assets/Liabilities with totals, reorder by up/down buttons (accessible, no drag required), detail shows the account's history and its month income/expense.
- [ ] **Step 2:** Run both tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Editor fields: name, type, opening balance (sign toggle for liabilities: "I owe"), color, icon, note, include in total, hidden. Delete flow: `confirm` popup offering "Archive (keep history)" or "Delete with N transactions".
- [ ] **Step 4:** Run tests. Expected: PASS.

### Task 1.4: Transaction editor (expense, income, transfer) with calculator

**Files:** Create `src/expenses/calculator.ts`, `src/expenses/entry-editor.tsx`, `src/expenses/fields/` (`amount-field.tsx`, `category-picker.tsx`, `account-picker.tsx`, `tag-field.tsx`), `app/expenses/entry.tsx`; Modify `src/expenses/editor.tsx` (becomes a thin wrapper or is removed with callers updated); Test `tests/finance-calculator.test.ts`, `tests/finance-entry.spec.tsx`

**Interfaces:**
- `evaluate(expr: string, currency: string): {ok: true, minor: number} | {ok: false, error: string}`. Supports digits, one decimal point per number, `+ − × ÷` (and `* /`), parentheses, operator precedence. Algorithm: tokenize; every number becomes a BigInt rational `num/den`; evaluate with exact rational arithmetic; convert to minor units once with round half-up; reject division by zero, results ≤ 0, and results above max.
- `saveEntry(value: EntryValue, id?: string): Promise<string>`, `duplicateEntry(id): EntryValue` (copy with today's date, new id on save), `deleteEntry(id): Promise<void>` in `actions.ts`.
- `PaymentMethodId = "cash"|"upi"|"debit_card"|"credit_card"|"net_banking"|"wallet"|"cheque"|"other"`.
- [ ] **Step 1: Failing tests:** `evaluate("0.1+0.2","INR")` → 30; `"100/3"` → 3333; `"(12.5+7.5)*2"` → 4000; `"5-10"` → error "Amount must be more than zero"; `"1/0"` → error; `"1500.5","JPY"` → 1501; editor spec: switching type tabs keeps amount; transfer hides category and shows To account + fee; Save disabled with a message until required fields valid; transfer with the same account shows "Choose a different account"; date picker allows past and future (future shows "Scheduled" hint); editing an existing entry and saving updates both old and new accounts (assert via `balances`).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Defaults from preferences (account, category per type). Calculator keypad appears in the amount field's sheet. Tags: free text with suggestions from existing tags, case-insensitive de-dupe.
- [ ] **Step 4:** Run. Expected: PASS.

### Task 1.5: Categories and subcategories

**Files:** Create `src/expenses/categories/manager.tsx`, `app/expenses/categories.tsx`; Test `tests/finance-categories.test.ts`, `tests/finance-categories.spec.tsx`
**Interfaces:** `saveCategory(c: CategoryValue)`, `hideCategory(id)`, `moveCategory(id, toParent?: string)`; `categoryPath(f, id): string` ("Food › Groceries"); `validParent` rule: parent must be top-level and same type (max depth 2).
- [ ] **Step 1: Failing tests:** cannot nest under a subcategory; cannot parent an income category under expense; hiding a category with transactions keeps history labels; editing a default category stores a row with the same id and overrides the name; `byCategory(..., "top")` rolls subcategories up.
- [ ] **Step 2–4:** Run (FAIL) → implement (icon and color pickers reuse `IconTile` and the accent swatch set) → run (PASS).

### Task 1.6: Transaction history, search, filters, sort

**Files:** Create `src/expenses/history/query.ts`, `src/expenses/history/screen.tsx`, `src/expenses/history/filter-sheet.tsx`, `src/expenses/history/entry-row.tsx`; Test `tests/finance-query.test.ts`, `tests/finance-history.spec.tsx`
**Interfaces:**
- `type EntryFilter = { text?: string; types?: EntryType[]; categories?: string[] (a parent id matches its subcategories); accounts?: string[] (matches account or toAccount); methods?: PaymentMethodId[]; tags?: string[]; from?: DateKey; through?: DateKey; min?: number; max?: number }`
- `queryEntries(f: Finance, filter: EntryFilter, sort: {by:"date"|"amount"|"category"|"account", dir:"asc"|"desc"}): Entry[]`
- `groupByDay(entries): {date: DateKey; income: number; expense: number; items: Entry[]}[]`; `groupByMonth(entries)` same shape keyed `YYYY-MM`.
- Text search matches title, note, tags, category name, account name, and amount text (`"250"` matches 250.00), case- and accent-insensitive.
- [ ] **Step 1: Failing tests:** each filter field alone and combined; `min > max` returns error state in the sheet; sort by amount stable on ties; transfer row shows "Bank → Cash" and appears under both accounts' filters; history spec: Daily / Monthly toggle, filter chip count, clearing filters, long-press row → Duplicate / Delete (with confirm), opening a row opens the editor.
- [ ] **Step 2–4:** Run (FAIL) → implement (list uses `FlatList` with sticky day headers) → run (PASS).

### Task 1.7: Module shell and Overview dashboard

**Files:** Create `src/expenses/shell.tsx` (section bar, header, Add button), `src/expenses/overview/screen.tsx`, `src/expenses/periods.ts`, `src/expenses/charts/donut.tsx`, `src/expenses/charts/bars.tsx`, `src/expenses/charts/line.tsx`, `src/expenses/amount.tsx` (`<Amount minor tone? />` honoring `hideAmounts`); Modify `src/expenses/screen.tsx` (becomes the shell host), `app/expenses.tsx` → `app/expenses/index.tsx` + `app/expenses/_layout.tsx`, `app/_layout.tsx` (stack entries), `src/hub/registry.ts` (name "Finance", widget uses ledger), `src/hub/loading.tsx`, `src/expenses/README.md`; Test `tests/finance-periods.test.ts`, `tests/finance-overview.spec.tsx`
**Interfaces:**
- `type PeriodPreset = "today"|"week"|"month"|"lastMonth"|"year"|"custom"`; `periodRange(p: PeriodPreset, today: DateKey, prefs, custom?: {from, through}): {from, through}` honoring `weekStart` and `monthStart`.
- Overview content (in this order, each with empty state): balance header (total balance of included accounts, eye toggle), period chips, income/expense/net/savings rate row, income vs expense bars (current period vs previous 5 periods), expense donut by category (tap a slice → History filtered to that category), top 5 categories, monthly spending trend (line, last 6 months), recent 5 transactions, account balances. Budget utilization and upcoming recurring/bills cards are added by Phase 2 tasks (no empty placeholders before then).
- [ ] **Step 1: Failing tests:** `periodRange("week")` with weekStart 1 on a Sunday; `monthStart 25`: "this month" on 10-Jan is 25-Dec..24-Jan; `lastMonth` across a year boundary; overview spec: changing chip updates totals from real rows, eye toggle masks every amount and persists, tapping a donut slice navigates with the filter, empty hub shows "Add your first transaction".
- [ ] **Step 2–4:** Run (FAIL) → implement → run (PASS).
### Task 1.8: Finance settings

**Files:** Create `src/expenses/settings/screen.tsx`, `app/expenses/settings.tsx`; Test `tests/finance-settings.spec.tsx`
**Interfaces:** `savePreferences(patch: Partial<PreferencesValue>): Promise<void>`; `useFinancePrefs(): PreferencesValue`.
**Contents:** currency (searchable ISO list, INR first; warns that amounts are not converted), number grouping, first day of week, financial month start (1–28), default account, default expense and income category, payment methods shown, hide amounts, links to Categories, hub Appearance (light/dark/system already exists there), and later-phase rows (notifications, lock, backup) added by their tasks.
- [ ] **Step 1: Failing tests:** changing currency to USD reformats Overview amounts as `$1,234.50` and asks for confirmation first; month start 25 changes the Overview "This month" totals; default account preselects in a new entry; deleting/hiding the default account falls back to the first visible account.
- [ ] **Step 2–4:** Run (FAIL) → implement → run (PASS).
- [ ] **Step 5: Phase check:** `npm run typecheck`, `npm run lint`, `npm test`. Then Naveen tests on device (no new native modules in Phase 1).

---

## Phase 2: Financial planning

### Task 2.1: Budgets
**Files:** `src/expenses/budgets/model.ts`, `budgets/screen.tsx`, `budgets/editor.tsx`, records in `records.ts` (`expenses.budget`); tests `tests/finance-budgets.test.ts`, `.spec.tsx`.
**Interfaces:** `budgetValue = { id, scope: {kind:"overall"} | {kind:"category", category}, amount, from: "YYYY-MM", until?: "YYYY-MM", carryForward: bool, alertAt: 50..100 (default 80) }`; `budgetStatus(f, budget, period): { limit, carried, spent, remaining, used (tenths %), state: "healthy"|"near"|"over" }` where near = used ≥ alertAt; carry-forward adds the previous period's positive remainder (chained back to `from`, capped at 12 periods); `monthComparison(f, scope, months=6)`.
**Key tests:** subcategory budget counts only that subcategory, parent budget counts parent + children; editing an entry's category moves its spend between budgets; carry-forward off/on; exceeding shows red state and remaining as "₹X over"; Overview shows overall utilization.

### Task 2.2: Financial calendar
**Files:** `src/expenses/calendar/screen.tsx` (reuse `calendarGrid` from `src/planner/model.ts`, extended with `weekStart`); test `.spec.tsx`.
**Interfaces:** `dailyTotals(f, month): Map<DateKey, {income, expense, net}>` in `ledger.ts`.
**Key tests:** day cells show income (positive color) and expense, days without entries plain; tapping a day lists its entries and "Add for this date" opens the editor with that date; month navigation and month summary match `totals`.

### Task 2.3: Statistics
**Files:** `src/expenses/stats/screen.tsx`, `stats/model.ts`; tests `tests/finance-stats.test.ts`, `.spec.tsx`.
**Interfaces:** `trend(f, range, bucket: "day"|"week"|"month"|"year", type): {key, amount}[]` (empty buckets are 0, not skipped); `averageDaily(f, range)`; `highestDay(f, range)`; `incomeSources(f, range)`; `balanceTrend(f, account|"all", range, bucket)`; `cashFlow(f, range, bucket)` (income − expense per bucket); filters Weekly / Monthly / Quarterly / Annually / Custom.
**Tabs:** Expenses (donut + category list with drill-down into subcategories, trend bars, average and highest day), Income, Cash flow (income vs expense bars, savings line, net cash flow), Balances (account balance line, assets vs liabilities).
**Key tests:** quarter boundaries; a leap-day range; chart data equals `totals` for the same range; no-data range shows empty state, not a zero chart.

### Task 2.4: Recurring transactions
**Files:** `src/expenses/recurring/model.ts`, `recurring/screen.tsx`, `recurring/editor.tsx`, `src/expenses/run-recurring.ts`; records `expenses.recurring`; tests `tests/finance-recurring.test.ts`, `.spec.tsx`.
**Interfaces:** `recurringValue = { id, name, template: EntryValue minus date/recurring/receipts, rule: {every: 1..365, unit: "day"|"week"|"month"|"year"}, start: DateKey, end?: DateKey, mode: "auto"|"confirm", remindDays: 0..7, enabled: bool }` (quarterly = every 3 months); `occurrences(rule, start, from, through): DateKey[]` (month/year units keep the start's day, clamped to month end); `dueEntries(rows, today): Row[]` producing entries with id `rec:<scheduleId>:<date>` for every due date ≤ today in `auto` mode and not already present as a row (including tombstones); `upcoming(f, today, days=30): {schedule, date, value}[]`.
**Wiring:** `runRecurring()` called after `initialize()` in `app/_layout.tsx`, on `AppState` "active", and on day change; one `mutateRows` call.
**Key tests:** catch-up after 3 missed months creates 3 entries once, running twice creates none; deleting a generated entry is not regenerated; 31-Jan monthly → 28/29-Feb, 31-Mar; end date inclusive; disabled schedule generates nothing; editing a schedule doesn't change already-created entries; `confirm` mode lists due items with "Add" / "Skip" (skip writes a tombstone with that id); scheduled items shown with a "Scheduled" badge distinct from completed.

### Task 2.5: Bookmarks and quick add
**Files:** `src/expenses/bookmarks/*`; records `expenses.bookmark` (`{id, name, template, order}`); tests.
**Key tests:** "Save as bookmark" from the editor; long-press Add shows top bookmarks; tapping a bookmark with an amount saves in one tap (undo toast), without an amount opens the editor prefilled; a bookmark pointing to a deleted account/category opens the editor with that field cleared and a message.
**Phase check:** full typecheck/lint/test.

---

## Phase 3: Advanced financial management

### Task 3.1: Credit and debit cards
**Files:** `src/expenses/cards/model.ts`, `cards/screen.tsx`, `cards/editor.tsx`; `CardDetails = { kind:"credit"|"debit", network?: string, last4?: /^\d{4}$/, limit?: int (credit), statementDay?: 1..31, dueDay?: 1..31, minimumPercent: 0..100 (default 5), minimumFloor: int (default 200_00) }` on accounts (credit on `credit_card` accounts, debit on bank/savings/current).
**Interfaces:** `cardStatement(f, accountId, today): { cycle: {from, through}, statementDate, dueDate, statementBalance, paidSinceStatement, minimumDue, outstanding, available }` where minimumDue = min(outstanding, max(floor, round(outstanding × pct))).
**Key tests:** purchase after statement date goes to next cycle; repayment (transfer) reduces outstanding and is not an expense; available = limit − outstanding, never shown negative without "Over limit"; statement day 31 in a 30-day month; card history = account history; "Pay card" button opens a prefilled transfer.

### Task 3.2: Loans
**Files:** `src/expenses/loans/*`; `LoanDetails = { principal, rateBp: int (annual, basis points), emi, start, end?, dueDay }` on `loan` accounts (opening = −principal).
**Interfaces:** `loanStatus(f, id, today): { outstanding, paidPrincipal, paidInterest, nextDue, remainingMonths }`; `emiSplit(outstanding, rateBp, emi): {interest, principal}` (interest = round half-up of outstanding × rateBp / 120000).
**Key tests:** "Pay EMI" creates one transfer with principal as amount and interest as fee in `loan-interest`; interest appears in expenses, principal does not; final EMI capped at outstanding; EMI reminders come from Phase 4 alerts.

### Task 3.3: Investments and assets
**Files:** `src/expenses/assets/*`; records `expenses.valuation` (`{id, account, date, value}`).
**Interfaces:** `holding(f, valuations, accountId, asOf): { invested (ledger balance), value, gain, gainPct }`; `netWorth` gains the valuations argument.
**Key tests:** buying via transfer is not an expense; updating value changes net worth but not cash flow; valuation history list; asset types real estate / FD / savings / other appear under Assets.

### Task 3.4: Net worth and Savings goals
**Files:** `src/expenses/goals/*`, net worth card on Accounts and Overview; records `expenses.goal` (`{id, name, target, targetDate?, account, icon, color, archived}`).
**Interfaces:** `goalProgress(f, goal, today): { saved, remaining, pct, monthlyRate, eta?: DateKey }` (saved = net transfers tagged `goal`; rate = average of last 90 days; no eta when rate ≤ 0).
**Key tests:** contribution = transfer into the goal account tagged with the goal; withdrawal reduces; target reached state; deleting a goal keeps the transfers (untags them).
**Phase check.**

---

## Phase 4: Productivity and security

### Task 4.1: Receipts and location
**Dependencies:** `npx expo install expo-image-picker expo-location` (new native build). OCR: **not included**. The stack has no on-device text recognition; adding ML Kit needs a native module. Documented as a limitation; can be a later add-on.
**Files:** `src/expenses/receipts/store.ts` (table `expense_receipts(entry, receipt, part, data)`, chunked like `notes_media`), `receipts/picker.tsx`, `receipts/viewer.tsx`; modify `database.ts` `saveRecords` to route receipt data the way `separateMedia` does; `settings-backup.ts` to embed receipts (`withReceipts`).
**Key tests:** capture/upload (mocked picker) attaches to the entry, survives restart, replace and delete remove stored chunks, deleting the entry removes its receipts, backup with receipts round-trips, files over 5 MB rejected with a message, permission denied shows a message and keeps the form. Location: "Add current location" stores coords and optional place name; denied permission handled.

### Task 4.2: Notifications and reminders
**Files:** `src/expenses/alerts.ts`, `alerts.web.ts`, `alert-plan.ts`; modify `src/hub/module-notifications.ts`, `src/hub/notification-channel.ts` (channel `finance`), records `expenses.alertState` (device-only).
**Interfaces:** `planFinanceAlerts(f, today, prefs): PlannedAlert[]` (bills = recurring due soon, card due dates, loan EMIs, goal target dates, monthly summary on day 1 at 09:00), capped at 15 (iOS share); `budgetCrossings(prevState, f, today): Alert[]` fired immediately once per budget per period per threshold.
**Key tests:** each preference toggle removes its alerts; crossing 80% then 100% fires two alerts once each; editing an entry back under the limit and over again in the same period doesn't re-fire; tapping an alert opens the right section.

### Task 4.3: Backup and restore
**Files:** modify `src/hub/backup.ts`, `settings-backup.ts`; Finance settings shows "Back up now" / "Restore" pointing at the hub backup.
**Rules:** restore shows a summary first (counts per kind, newer-local count) and requires confirmation; merge stays by kind + id, newest wins, local on ties (no wholesale overwrite). Cloud: the share sheet lets the file go to Google Drive or any app; automatic cloud sync is **not possible** without a backend or Google Drive API credentials, documented as a limitation.
**Key tests:** v12 and v13 restore; restore twice = no duplicates; lock and alert state never in a backup; receipts included.

### Task 4.4: Export and import
**Dependencies:** `npm install fflate`, `npx expo install expo-print` (new native build).
**Files:** `src/expenses/transfer/csv.ts`, `xlsx.ts`, `pdf.ts`, `import.ts`, `transfer/screen.tsx`.
**Interfaces:** `toCsv(entries, f): string` (RFC 4180, columns Date, Time, Type, Amount, Currency, Account, To account, Fee, Category, Subcategory, Method, Title, Note, Tags); `toXlsx(entries, f): Uint8Array` (sheets Transactions, Accounts, Summary; amounts as numbers with 2-decimal format); `reportHtml(f, range): string` for `printToFileAsync` (web: `window.print`); `parseCsv(text): string[][]`; `planImport(table, mapping, f): { valid: EntryValue[], errors: {row, message}[], duplicates: number }` using `importKey = hash(date|amount|account|title)`; unknown accounts/categories are offered for creation.
**Key tests:** CSV with quotes, commas and newlines round-trips; Excel file unzips and has the 3 sheets; importing the same file twice adds nothing the second time; bad dates and amounts are listed per row and nothing is written until confirmed.

### Task 4.5: App lock and privacy
**Dependencies:** `npx expo install expo-local-authentication` (new native build).
**Files:** `src/expenses/lock/*`; records `expenses.lock` (device-only: salt, SHA-256 PIN hash via `expo-crypto`, biometric flag, `lockAfter` seconds).
**Behavior:** lock covers the Finance module (see open question 2); 4–6 digit PIN, 5 wrong attempts → 30 s wait; biometrics where enrolled; web is PIN only; the Finance home widget and Insights metric hide amounts while locked; "Hide amounts" toggle from Phase 1.
**Key tests:** wrong PIN rejected, correct unlocks, backgrounding past `lockAfter` relocks, PIN never stored in plain text or in backups, forgotten PIN → reset by clearing lock only (data kept) after confirmation.
**Phase check** + EAS build commands for Naveen.

---

## Phase 5: Final polish and verification

- **5.1 Consistency suite** (`tests/finance-consistency.test.ts`): build a 2-year generated dataset (all types, cards, loan, goal, recurring); assert Overview totals = Stats totals = Calendar month sums = History group sums = budget spent, and sum of account balances = net worth inputs. Include zero, negative, archived-account, deleted-account and duplicate-import cases.
- **5.2 Performance:** 10,000 entries: `financeView` under 50 ms on Node, History scroll uses `FlatList` windowing, selectors memoized; measure the `mutateRows` refresh cost and add a table index only if needed.
- **5.3 Responsive and accessibility:** 360 dp phone, large font scale, tablet two-column layouts, rail layout; every icon button labelled; amounts read out with sign and currency; chart readouts accessible as text; contrast check in light and dark with the dataviz validator.
- **5.4 UI refinement:** loading skeletons (`Skeleton`), empty states per section, error messages via `showError`, quiet motion respected.
- **5.5 Docs:** rewrite `src/expenses/README.md`, add the module to `AGENTS.md` table, update `PRODUCT_BLUEPRINT.md` status.
- **5.6 Device test pass** with Naveen on the production APK (installed with adb).

## Limitations stated up front

- No bank sync, SMS parsing or automatic imports from banks (needs third-party APIs).
- No currency conversion (no offline rate source). One currency for the module.
- No OCR on receipts with the current stack.
- No automatic cloud backup without a backend or Google Drive API credentials; manual backup to Drive via the share sheet works.
- Phase 4 adds native modules, so it needs a new EAS build before device testing.

## Open questions for Naveen

1. Rename the module from "Expense Tracker" to "Finance"? (Plan assumes yes.)
2. Should the PIN/biometric lock protect only Finance (plan default) or the whole hub?
3. Keep the hub-wide DD-MMM-YYYY date format (plan default), or add a hub-wide date-format setting (touches every module)?
4. Future-dated entries count as "Scheduled" and stay out of current balance (plan default). OK?
