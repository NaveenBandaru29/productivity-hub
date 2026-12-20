import { z } from "zod";
import { dateSchema } from "../reminders/model";

/** The largest single amount, in minor units (paise for INR). */
export const maxMinor = 99_999_999_999;

const base = {
  id: z.string().min(1),
  updated: z.number().int().nonnegative(),
  deleted: z.boolean(),
};
const currency = z.string().regex(/^[A-Z]{3}$/);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const icon = z.string().min(1).max(40);

export const accountTypes = [
  "cash",
  "bank",
  "savings",
  "current",
  "credit_card",
  "wallet",
  "upi",
  "investment",
  "fixed_deposit",
  "loan",
  "asset",
  "other",
] as const;
export type AccountType = (typeof accountTypes)[number];

export const paymentMethods = [
  "cash",
  "upi",
  "debit_card",
  "credit_card",
  "net_banking",
  "wallet",
  "cheque",
  "other",
] as const;
export type PaymentMethodId = (typeof paymentMethods)[number];

export const entryTypes = ["expense", "income", "transfer"] as const;
export type EntryType = (typeof entryTypes)[number];

const amount = z.number().int().min(1).max(maxMinor);
const receiptMeta = z.object({
  id: z.string().min(1),
  name: z.string().max(200),
  type: z.string().max(100),
  size: z.number().int().nonnegative(),
});

export const entryValue = z
  .object({
    type: z.enum(entryTypes),
    amount,
    currency,
    date: dateSchema,
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .optional(),
    account: z.string().min(1),
    toAccount: z.string().min(1).optional(),
    fee: z.number().int().min(0).max(maxMinor).default(0),
    feeCategory: z.string().min(1).optional(),
    category: z.string().min(1).optional(),
    title: z.string().trim().max(100),
    note: z.string().max(1000).default(""),
    tags: z
      .array(z.string().trim().min(1).max(30))
      .max(20)
      .default([]),
    method: z.enum(paymentMethods).optional(),
    receipts: z.array(receiptMeta).default([]),
    location: z
      .object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        label: z.string().max(100).optional(),
      })
      .optional(),
    recurring: z
      .object({ schedule: z.string().min(1), due: dateSchema })
      .optional(),
    goal: z.string().min(1).optional(),
    importKey: z.string().min(1).max(100).optional(),
  })
  .refine(
    (e) =>
      e.type === "transfer"
        ? !!e.toAccount && e.toAccount !== e.account && e.category === undefined
        : !!e.category && e.fee === 0 && e.toAccount === undefined,
    "Transfers need two different accounts; expenses and income need a category.",
  );
export type EntryValue = z.infer<typeof entryValue>;

// Version 12 stored only INR expenses with a fixed category name.
const legacyCategories: Record<string, string> = {
  Food: "food",
  Travel: "travel",
  Shopping: "shopping",
  Home: "home",
  Bills: "bills",
  Health: "health",
  Leisure: "leisure",
  Other: "other",
};
export function isLegacyEntry(value: unknown): value is {
  paise: unknown;
  category?: unknown;
  currency?: unknown;
} {
  return (
    typeof value === "object" &&
    value !== null &&
    "paise" in value &&
    !("type" in value)
  );
}
export function upgradeLegacyEntry(value: unknown) {
  if (!isLegacyEntry(value) || value.currency !== "INR") return value;
  const { paise, category, ...rest } = value;
  return {
    ...rest,
    type: "expense",
    amount: paise,
    account: "cash",
    category:
      typeof category === "string" && Object.hasOwn(legacyCategories, category)
        ? legacyCategories[category]
        : undefined,
    fee: 0,
    note: "",
    tags: [],
    receipts: [],
  };
}

const cardDetails = z.object({
  kind: z.enum(["credit", "debit"]),
  network: z.string().max(30).optional(),
  last4: z
    .string()
    .regex(/^\d{4}$/)
    .optional(),
  limit: z.number().int().min(0).max(maxMinor).optional(),
  statementDay: z.number().int().min(1).max(31).optional(),
  dueDay: z.number().int().min(1).max(31).optional(),
  minimumPercent: z.number().int().min(0).max(100).default(5),
  minimumFloor: z.number().int().min(0).max(maxMinor).default(200_00),
});
const loanDetails = z.object({
  principal: amount,
  rateBp: z.number().int().min(0).max(100_000),
  emi: amount,
  start: dateSchema,
  end: dateSchema.optional(),
  dueDay: z.number().int().min(1).max(31),
});

export const accountValue = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(40),
  type: z.enum(accountTypes),
  opening: z.number().int().min(-maxMinor).max(maxMinor),
  currency,
  color,
  icon,
  note: z.string().max(200).default(""),
  includeInTotal: z.boolean().default(true),
  hidden: z.boolean().default(false),
  archived: z.boolean().default(false),
  order: z.number().int(),
  card: cardDetails.optional(),
  loan: loanDetails.optional(),
});
export type AccountValue = z.infer<typeof accountValue>;

export const categoryValue = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(30),
  type: z.enum(["expense", "income"]),
  parent: z.string().min(1).optional(),
  icon,
  color,
  order: z.number().int(),
  hidden: z.boolean().default(false),
});
export type CategoryValue = z.infer<typeof categoryValue>;

export const preferencesValue = z.object({
  currency: currency.default("INR"),
  grouping: z.enum(["indian", "international"]).default("indian"),
  weekStart: z.number().int().min(0).max(6).default(1),
  monthStart: z.number().int().min(1).max(28).default(1),
  defaultAccount: z.string().min(1).default("cash"),
  defaultExpenseCategory: z.string().min(1).default("food"),
  defaultIncomeCategory: z.string().min(1).default("salary"),
  methods: z
    .array(z.enum(paymentMethods))
    .default([...paymentMethods]),
  hideAmounts: z.boolean().default(false),
  notify: z
    .object({
      bills: z.boolean().default(true),
      budgets: z.boolean().default(true),
      cards: z.boolean().default(true),
      loans: z.boolean().default(true),
      goals: z.boolean().default(true),
      summary: z.boolean().default(false),
    })
    .default({
      bills: true,
      budgets: true,
      cards: true,
      loans: true,
      goals: true,
      summary: false,
    }),
});
export type PreferencesValue = z.infer<typeof preferencesValue>;

export const financeRecords = [
  z.object({
    ...base,
    kind: z.literal("expenses.entry"),
    value: z.preprocess(upgradeLegacyEntry, entryValue),
  }),
  z.object({ ...base, kind: z.literal("expenses.account"), value: accountValue }),
  z.object({ ...base, kind: z.literal("expenses.category"), value: categoryValue }),
  z.object({
    ...base,
    kind: z.literal("expenses.preferences"),
    value: preferencesValue,
  }),
] as const;

export const financeTables = {
  "expenses.entry": "expense_entries",
  "expenses.account": "expense_accounts",
  "expenses.category": "expense_categories",
  "expenses.preferences": "expense_preferences",
} as const;
export const financeMigration = Object.values(financeTables)
  .map(
    (table) =>
      `CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY, updated INTEGER NOT NULL, body TEXT NOT NULL);`,
  )
  .join("");
