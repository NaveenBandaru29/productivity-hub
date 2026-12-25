import { useState } from "react";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { formatTime } from "../hub/format-time";
import { useLeaveGuard } from "../hub/leave-guard";
import { errorFeedback, successFeedback } from "../hub/haptics";
import { Picker } from "../hub/picker";
import { showToast } from "../hub/toast-store";
import { useTimeFormat } from "../hub/storage";
import { Btn, Field, FormActions, Label, Page, useColors } from "../hub/ui";
import { HeaderControl } from "../reminders/reminder-controls";
import { dateSchema } from "../reminders/model";
import { Choices } from "../wellbeing/ui";
import { saveEntry } from "./actions";
import { evaluate } from "./calculator";
import {
  defaultAccountId,
  defaultCategoryId,
  duplicateValue,
  entryProblem,
  knownTags,
} from "./changes";
import { AccountPicker } from "./fields/account-picker";
import { AmountField } from "./fields/amount-field";
import { CategoryPicker } from "./fields/category-picker";
import { TagField } from "./fields/tag-field";
import { useDeleteEntry } from "./history/entry-actions";
import { activeAccounts, findCategory, type Entry, type Finance } from "./ledger";
import { amountInput } from "./money";
import { closeFinanceRoute } from "./navigation";
import {
  type EntryType,
  type EntryValue,
  type PaymentMethodId,
} from "./records";

export const methodLabels: Record<PaymentMethodId, string> = {
  cash: "Cash",
  upi: "UPI",
  debit_card: "Debit card",
  credit_card: "Credit card",
  net_banking: "Net banking",
  wallet: "Wallet",
  cheque: "Cheque",
  other: "Other",
};
const typeOptions = [
  { value: "expense", label: "Expense", icon: "wallet" },
  { value: "income", label: "Income", icon: "download" },
  { value: "transfer", label: "Transfer", icon: "repeat" },
] as const;

type Draft = {
  type: EntryType;
  amount: string;
  fee: string;
  account: string;
  toAccount?: string;
  category?: string;
  date: string;
  time?: string;
  title: string;
  note: string;
  tags: string[];
  method?: PaymentMethodId;
};

function fromValue(f: Finance, v: EntryValue): Draft {
  return {
    type: v.type,
    amount: amountInput(v.amount, f.prefs.currency),
    fee: v.fee ? amountInput(v.fee, f.prefs.currency) : "",
    account: v.account,
    toAccount: v.toAccount,
    category: v.category,
    date: v.date,
    time: v.time,
    title: v.title,
    note: v.note,
    tags: v.tags,
    method: v.method,
  };
}
function otherAccount(f: Finance, id: string) {
  return activeAccounts(f).find((a) => a.id !== id)?.id;
}

export type EntryParams = {
  id?: string;
  type?: string;
  date?: string;
  account?: string;
  duplicate?: string;
};

export function initialDraft(f: Finance, params: EntryParams, today: string, existing?: Entry): Draft {
  if (existing) return fromValue(f, existing.value);
  const copy = params.duplicate ? f.entries.find((e) => e.id === params.duplicate) : undefined;
  if (copy) return fromValue(f, duplicateValue(copy, today));
  const type: EntryType =
    params.type === "income" || params.type === "transfer" ? params.type : "expense";
  const account =
    params.account && f.accounts.some((a) => a.id === params.account)
      ? params.account
      : defaultAccountId(f);
  return {
    type,
    amount: "",
    fee: "",
    account,
    toAccount: type === "transfer" ? otherAccount(f, account) : undefined,
    category: type === "transfer" ? undefined : defaultCategoryId(f, type),
    date: params.date && dateSchema.safeParse(params.date).success ? params.date : today,
    title: "",
    note: "",
    tags: [],
  };
}

/** The value to save, or the first thing the person still has to fix. */
export function draftValue(f: Finance, d: Draft): { value: EntryValue } | { problem: string } {
  const currency = f.prefs.currency;
  const amount = evaluate(d.amount, currency);
  if (!amount.ok) return { problem: amount.error };
  let fee = 0;
  if (d.type === "transfer" && d.fee.trim() && !/^0*(\.0*)?$/.test(d.fee.trim())) {
    const parsed = evaluate(d.fee, currency);
    if (!parsed.ok) return { problem: "Fee: " + parsed.error };
    fee = parsed.minor;
  }
  if (d.type === "transfer" && !d.toAccount)
    return { problem: "Add a second account to make a transfer." };
  const value: EntryValue = {
    type: d.type,
    amount: amount.minor,
    currency,
    date: d.date,
    time: d.time,
    account: d.account,
    toAccount: d.type === "transfer" ? d.toAccount : undefined,
    fee,
    feeCategory: d.type === "transfer" && fee ? "fees" : undefined,
    category: d.type === "transfer" ? undefined : d.category,
    title: d.title,
    note: d.note,
    tags: d.tags,
    method: d.type === "transfer" ? undefined : d.method,
    receipts: [],
  };
  const problem = entryProblem(f, value);
  return problem ? { problem } : { value };
}

export function EntryEditor({
  f,
  params,
  today,
  existing,
}: {
  f: Finance;
  params: EntryParams;
  today: string;
  existing?: Entry;
}) {
  const c = useColors();
  const timeFormat = useTimeFormat();
  const remove = useDeleteEntry();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(f, params, today, existing));
  const [initial] = useState(() => JSON.stringify(draft));
  const leave = useLeaveGuard(JSON.stringify(draft) !== initial, "transaction");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = draft.type;
  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const result = draftValue(f, draft);
  const problem = "problem" in result ? result.problem : null;

  function chooseType(type: EntryType) {
    setDraft((d) => {
      if (d.type === type) return d;
      // The amount, account, date and notes carry over between types.
      const category = findCategory(f, d.category);
      return {
        ...d,
        type,
        toAccount: type === "transfer" ? (d.toAccount ?? otherAccount(f, d.account)) : d.toAccount,
        category:
          type === "transfer"
            ? d.category
            : category?.type === type
              ? d.category
              : defaultCategoryId(f, type),
      };
    });
  }
  async function save() {
    if (busy || "problem" in result) return;
    setBusy(true);
    setError(null);
    try {
      await saveEntry(result.value, existing?.id);
      successFeedback();
      showToast(label[0].toUpperCase() + label.slice(1) + " saved");
      leave(closeFinanceRoute);
    } catch (e) {
      errorFeedback();
      setError(e instanceof Error ? e.message : "Couldn't save this transaction. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page
      compact
      narrow
      fillScroll
      title={(existing ? "Edit " : "New ") + label}
      headerAction={<HeaderControl label="Close transaction editor" icon="close" onPress={closeFinanceRoute} />}
      actions={
        <>
          {(error || problem) && (
            <Text
              accessibilityLiveRegion={error ? "assertive" : "polite"}
              style={[typography.caption, { color: error ? c.danger : c.muted, textAlign: "center" }]}
            >
              {error ?? problem}
            </Text>
          )}
          <Btn
            title={"Save " + label}
            icon="check"
            primary
            loading={busy}
            disabled={!!problem}
            onPress={save}
          />
        </>
      }
    >
      <Choices
        options={typeOptions}
        value={draft.type}
        onChange={chooseType}
        label="Transaction type"
        sliding
      />
      <AmountField
        label="Amount"
        value={draft.amount}
        onChange={(amount) => update({ amount })}
        currency={f.prefs.currency}
        showError={!!draft.amount.trim()}
        autoFocus={!existing}
      />
      {draft.type === "transfer" ? (
        <>
          <AccountPicker f={f} label="From account" value={draft.account} onChange={(account) => update({ account })} />
          <AccountPicker f={f} label="To account" value={draft.toAccount} onChange={(toAccount) => update({ toAccount })} />
          {draft.toAccount && draft.toAccount === draft.account && (
            <Text accessibilityLiveRegion="polite" style={[typography.caption, { color: c.danger }]}>
              Choose a different account.
            </Text>
          )}
          <AmountField
            label="Fee (optional)"
            value={draft.fee}
            onChange={(fee) => update({ fee })}
            currency={f.prefs.currency}
            showError={!!draft.fee.trim() && !/^0*(\.0*)?$/.test(draft.fee.trim())}
          />
          <Text style={[typography.caption, { color: c.muted }]}>
            A transfer moves money between your accounts. It is not income or spending; only a fee counts as an expense.
          </Text>
        </>
      ) : (
        <>
          <CategoryPicker
            f={f}
            type={draft.type}
            value={draft.category}
            onChange={(category) => update({ category })}
          />
          <AccountPicker
            f={f}
            label={draft.type === "income" ? "Received in" : "Paid from"}
            value={draft.account}
            onChange={(account) => update({ account })}
          />
        </>
      )}
      <View style={styles.line}>
        <Label bold>Date</Label>
        <Picker
          dateLabel="Transaction date"
          mode="date"
          value={draft.date}
          onChange={(date) => update({ date })}
          compact
          pill={{ title: formatDate(draft.date), selected: draft.date !== today }}
        />
        <Picker
          mode="time"
          value={draft.time ?? "12:00"}
          onChange={(time) => update({ time })}
          compact
          pill={{ title: draft.time ? formatTime(draft.time, timeFormat) : "Add time", selected: !!draft.time }}
        />
        {draft.time && <Btn title="Remove time" icon="close" iconOnly quiet onPress={() => update({ time: undefined })} />}
      </View>
      {draft.date > today && (
        <Text style={[typography.caption, { color: c.accent }]}>
          Scheduled for {formatDate(draft.date)}. It counts in reports for that date but stays out of your current balance until then.
        </Text>
      )}
      <Field
        label="Description (optional)"
        value={draft.title}
        onChangeText={(title) => update({ title })}
        placeholder={draft.type === "income" ? "Where did it come from?" : "What was it for?"}
        maxLength={100}
      />
      {draft.type !== "transfer" && f.prefs.methods.length > 0 && (
        <View style={{ gap: spacing.sm }}>
          <Text style={[typography.label, { color: c.muted }]}>Payment method (optional)</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel="Payment method" style={styles.wrap}>
            {f.prefs.methods.map((m) => (
              <Btn
                key={m}
                pill
                title={methodLabels[m]}
                selected={draft.method === m}
                onPress={() => update({ method: draft.method === m ? undefined : m })}
              />
            ))}
          </View>
        </View>
      )}
      <TagField tags={draft.tags} suggestions={knownTags(f)} onChange={(tags) => update({ tags })} />
      <Field
        label="Note (optional)"
        value={draft.note}
        onChangeText={(note) => update({ note })}
        maxLength={1000}
        multiline
      />
      {existing && (
        <FormActions>
          <Btn
            title="Duplicate"
            icon="copy"
            quiet
            onPress={() =>
              router.replace({ pathname: "/expenses/entry", params: { duplicate: existing.id } })
            }
            hint="Duplicate as a new transaction dated today"
          />
          <Btn
            title={"Delete " + label}
            icon="delete"
            danger
            quiet
            onPress={() => remove(f, existing, () => leave(closeFinanceRoute))}
          />
        </FormActions>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing.sm },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});
