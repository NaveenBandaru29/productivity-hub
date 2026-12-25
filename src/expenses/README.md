# Finance

Open **Apps → Finance** to track spending, income and transfers without a bank connection. The ledger starts with a Cash account and Indian rupees (INR).

## Using Finance

- **Overview** shows the total balance, income, expenses and category shares for the selected period. Tap **Other categories** to expand the breakdown. Choose a category to see matching transactions, including transfer fees.
- **Transactions** supports search, filters and sorting. Tap an entry to edit it or long-press for actions. Deletion requires confirmation. A future entry counts in reports for its date and affects the balance starting that day.
- **Accounts** lets you manage balances and choose which accounts count toward net worth. A transfer moves money between accounts. Only its fee counts as spending.
- **More** opens Categories and Finance settings. Choose a currency, number grouping, week and month boundaries, and defaults for new entries.

**Hide amounts** masks displayed amounts in summaries, Insights and deletion prompts. Editors still show values. Keep exported backups private because they contain the underlying numbers and descriptions.

## Implementation

[FinanceScreen](shell.tsx) controls the three sections. [Entry editing](entry-editor.tsx) and [account editing](accounts/editor.tsx) use the same ledger. [Actions](actions.ts) send changes through the hub storage queue. [Row builders](changes.ts) prepare related changes for a single transaction.

[Records](records.ts) validates stored data. [Money helpers](money.ts) parse and format integer minor units. The ledger uses one display currency. Switching currency preserves the entered numbers without applying exchange rates. When decimal precision changes, the update must represent every amount exactly and stay within the storage limit.

[Ledger calculations](ledger.ts) supply balances, category totals and reports. [Home and Insights](report.tsx) show today's spending and a rolling seven-day breakdown. The [weekly metric](../insights/metrics.ts) compares the last seven days with the preceding seven days.

Native storage uses SQLite. Web uses IndexedDB. Version 13 backups support Finance accounts, categories, preferences and transactions. The importer also accepts version 12 expenses recorded in paise. Matching records merge by edit timestamp, with local records winning ties.

## Verification

Run `npx tsx --test tests/finance-ledger.test.ts tests/finance-query.test.ts` for ledger and filtering checks. Run `npx jest --runInBand finance` for screen and storage tests, or `npm test` for the full project.
