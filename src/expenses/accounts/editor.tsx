import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../../hub/design";
import { useLeaveGuard } from "../../hub/leave-guard";
import { Touch, successFeedback } from "../../hub/motion";
import { usePopup } from "../../hub/popup";
import { showToast } from "../../hub/toast-store";
import { ToggleSwitch } from "../../hub/toggle-switch";
import { Btn, Field, Label, Page, Row, useColors } from "../../hub/ui";
import { HeaderControl } from "../../reminders/reminder-controls";
import { archiveAccount, deleteAccount, newAccountId, saveAccount } from "../actions";
import { accountUsage } from "../changes";
import { ColorTile, iconChoices } from "../icons";
import { accountClass, financeColors, type Account, type Finance } from "../ledger";
import { amountInput, currencySymbol, minorDigits, parseAmount } from "../money";
import { closeFinanceRoute } from "../navigation";
import { accountTypes, type AccountType } from "../records";
import { accountTypeIcons, accountTypeLabels } from "./model";

export function Swatches({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (color: string) => void;
  label: string;
}) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.wrap}>
      {financeColors.map((color) => {
        const selected = color === value.toLowerCase();
        return (
          <Touch
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={label + " " + color}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(color)}
            style={[
              styles.swatch,
              { backgroundColor: color, borderColor: selected ? c.fg : "transparent" },
            ]}
          >
            {null}
          </Touch>
        );
      })}
    </View>
  );
}

export function IconGrid({
  value,
  color,
  onChange,
}: {
  value: string;
  color: string;
  onChange: (icon: string) => void;
}) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Icon" style={styles.wrap}>
      {iconChoices.map((icon) => (
        <Touch
          key={icon}
          accessibilityRole="radio"
          accessibilityLabel={"Icon " + icon}
          accessibilityState={{ checked: icon === value }}
          onPress={() => onChange(icon)}
          style={[styles.icon, { borderColor: icon === value ? c.accent : "transparent" }]}
        >
          <ColorTile icon={icon} color={color} size={34} />
        </Touch>
      ))}
    </View>
  );
}

function ToggleLine({
  title,
  value,
  onChange,
}: {
  title: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const c = useColors();
  return (
    <View style={styles.toggle}>
      <Text style={[typography.body, { color: c.fg, flex: 1 }]}>{title}</Text>
      <ToggleSwitch label={title} value={value} onValueChange={onChange} />
    </View>
  );
}

export function AccountEditor({ f, account }: { f: Finance; account?: Account }) {
  const c = useColors();
  const { confirm } = usePopup();
  const currency = f.prefs.currency;
  const [draft, setDraft] = useState<Account>(
    () =>
      account ?? {
        id: newAccountId(),
        name: "",
        type: "bank",
        opening: 0,
        currency,
        color: financeColors[0],
        icon: accountTypeIcons.bank,
        note: "",
        includeInTotal: true,
        hidden: false,
        archived: false,
        order: Math.max(0, ...f.accounts.map((a) => a.order)) + 1,
      },
  );
  const [opening, setOpening] = useState(
    draft.opening ? amountInput(Math.abs(draft.opening), currency) : "",
  );
  const [negative, setNegative] = useState(
    account ? account.opening < 0 : false,
  );
  const [busy, setBusy] = useState(false);
  const form = JSON.stringify([draft, opening, negative]);
  const [initial] = useState(form);
  const leave = useLeaveGuard(form !== initial, "account");
  const update = (patch: Partial<Account>) => setDraft((d) => ({ ...d, ...patch }));
  const liability = accountClass(draft.type) === "liability";
  const blank = opening.trim() === "" || /^0*(\.0*)?$/.test(opening.trim());
  const parsed = blank ? 0 : parseAmount(opening, currency);
  const problem = !draft.name.trim()
    ? "Enter a name."
    : parsed === null
      ? "Enter a balance with up to " + minorDigits(currency) + " decimal places."
      : null;
  const usage = account ? accountUsage(f, account.id) : 0;

  async function save() {
    if (problem || parsed === null || busy) return;
    setBusy(true);
    try {
      await saveAccount({ ...draft, opening: negative ? -parsed : parsed, currency });
      successFeedback();
      showToast("Account saved");
      leave(closeFinanceRoute);
    } finally {
      setBusy(false);
    }
  }
  function chooseType(type: AccountType) {
    const wasLiability = accountClass(draft.type) === "liability";
    const iconWasDefault = draft.icon === accountTypeIcons[draft.type];
    update({ type, icon: iconWasDefault ? accountTypeIcons[type] : draft.icon });
    // Cards and loans start as money owed; switching back starts as money held.
    if (!account && wasLiability !== (accountClass(type) === "liability"))
      setNegative(accountClass(type) === "liability");
  }
  return (
    <Page
      compact
      narrow
      fillScroll
      title={account ? "Edit account" : "New account"}
      headerAction={<HeaderControl label="Close account editor" icon="close" onPress={closeFinanceRoute} />}
      actions={
        <>
          {problem && (draft.name || opening) ? (
            <Text
              accessibilityLiveRegion="polite"
              style={[typography.caption, { color: c.muted, textAlign: "center" }]}
            >
              {problem}
            </Text>
          ) : null}
          <Btn
            title="Save account"
            icon="check"
            primary
            loading={busy}
            disabled={!!problem}
            onPress={save}
          />
        </>
      }
    >
      <Field
        label="Account name"
        value={draft.name}
        onChangeText={(name) => update({ name })}
        placeholder="For example, HDFC Savings"
        maxLength={40}
        autoFocus={!account}
      />
      <Label bold>Type</Label>
      <View accessibilityRole="radiogroup" accessibilityLabel="Account type" style={styles.wrap}>
        {accountTypes.map((type) => (
          <Btn
            key={type}
            pill
            title={accountTypeLabels[type]}
            selected={draft.type === type}
            onPress={() => chooseType(type)}
          />
        ))}
      </View>
      <Field
        label={(liability ? "Amount owed today" : "Opening balance") + " (" + currencySymbol(currency) + ")"}
        value={opening}
        onChangeText={setOpening}
        keyboardType="decimal-pad"
        placeholder="0"
      />
      <ToggleLine
        title={liability ? "I owe this amount" : "Balance is negative (overdrawn)"}
        value={negative}
        onChange={setNegative}
      />
      <Label bold>Colour</Label>
      <Swatches label="Account colour" value={draft.color} onChange={(color) => update({ color })} />
      <Label bold>Icon</Label>
      <IconGrid value={draft.icon} color={draft.color} onChange={(icon) => update({ icon })} />
      <Field
        label="Note (optional)"
        value={draft.note}
        onChangeText={(note) => update({ note })}
        maxLength={200}
        multiline
      />
      <ToggleLine
        title="Include in total balance and net worth"
        value={draft.includeInTotal}
        onChange={(includeInTotal) => update({ includeInTotal })}
      />
      <ToggleLine
        title="Hide from account lists"
        value={draft.hidden}
        onChange={(hidden) => update({ hidden })}
      />
      {account && (
        <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
          <Text style={[typography.caption, { color: c.muted }]}>
            {usage === 1 ? "1 transaction uses this account." : usage + " transactions use this account."}
          </Text>
          <Row>
            <Btn
              title="Archive account"
              icon="archive"
              onPress={() =>
                void confirm({
                  icon: "archive",
                  title: "Archive " + account.name + "?",
                  description:
                    "Archive keeps its history and balance. It leaves account lists and pickers until you restore it.",
                  confirmLabel: "Archive (keep history)",
                  cancelLabel: "Keep account",
                  onConfirm: async () => {
                    await archiveAccount(account.id);
                    leave(closeFinanceRoute);
                  },
                })
              }
            />
            <Btn
              title="Delete account"
              icon="delete"
              danger
              quiet
              onPress={() =>
                void confirm({
                  tone: "danger",
                  icon: "delete",
                  title: "Delete " + account.name + "?",
                  description:
                    "This deletes the account and every transaction that uses it, transfers to and from it included. To keep the history, archive it instead.",
                  details: [{ label: "Transactions deleted", value: String(usage) }],
                  confirmLabel:
                    usage === 0
                      ? "Delete account"
                      : "Delete with " + usage + (usage === 1 ? " transaction" : " transactions"),
                  cancelLabel: "Keep account",
                  onConfirm: async () => {
                    await deleteAccount(account.id, true);
                    leave(closeFinanceRoute);
                  },
                })
              }
            />
          </Row>
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 3 },
  icon: { borderWidth: 2, borderRadius: 14, padding: 2 },
  toggle: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
});
