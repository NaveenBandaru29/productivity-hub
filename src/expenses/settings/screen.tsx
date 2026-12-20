import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionSheet, SheetField } from "../../hub/action-sheet";
import { spacing, typography } from "../../hub/design";
import { usePopup } from "../../hub/popup";
import { SettingsGroup, SettingsRow, SettingsToggle } from "../../hub/settings-ui";
import { Btn, Page, useColors } from "../../hub/ui";
import { savePreferences } from "../actions";
import { defaultAccountId, defaultCategoryId } from "../changes";
import { methodLabels } from "../entry-editor";
import { activeAccounts, findAccount, findCategory } from "../ledger";
import { currencySymbol, formatMoney } from "../money";
import { closeFinanceRoute } from "../navigation";
import { paymentMethods } from "../records";
import { useFinance } from "../use-finance";

const common = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD", "CAD", "JPY", "CNY", "SAR", "CHF", "NZD", "ZAR", "LKR", "NPR", "BDT", "PKR", "MYR", "THB"];
/** ISO 4217 codes, INR first. */
export function currencyCodes(): string[] {
  let all: string[] = [];
  try {
    all = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("currency") ?? [];
  } catch {
    all = [];
  }
  return [...new Set([...common, ...all])];
}
function currencyName(code: string) {
  try {
    return new Intl.DisplayNames(["en"], { type: "currency" }).of(code) ?? code;
  } catch {
    return code;
  }
}
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
type Sheet = "currency" | "week" | "month" | "account" | "expense" | "income" | null;

export function FinanceSettings() {
  const f = useFinance();
  const c = useColors();
  const { confirm } = usePopup();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [query, setQuery] = useState("");
  const prefs = f.prefs;
  const account = findAccount(f, defaultAccountId(f));
  const close = () => {
    setSheet(null);
    setQuery("");
  };
  function chooseCurrency(code: string) {
    close();
    if (code === prefs.currency) return;
    void confirm({
      tone: "warning",
      icon: "warning",
      title: "Change currency to " + code + "?",
      description:
        "Amounts are not converted. Every amount you have entered keeps its number and is shown in " +
        code +
        " instead of " +
        prefs.currency +
        ". The change is cancelled if an amount would need rounding or exceed the storage limit.",
      details: [
        { label: "Example", value: formatMoney(123450, { ...prefs, currency: code }) },
      ],
      confirmLabel: "Change to " + code,
      cancelLabel: "Keep " + prefs.currency,
      onConfirm: () => savePreferences({ currency: code }),
    });
  }
  const codes = currencyCodes().filter((code) => {
    const q = query.trim().toLowerCase();
    return !q || code.toLowerCase().includes(q) || currencyName(code).toLowerCase().includes(q);
  });
  const categoryList = (type: "expense" | "income") =>
    f.categories.filter((x) => x.type === type && !x.hidden);
  return (
    <Page compact narrow title="Finance settings" eyebrow="Finance" onBack={closeFinanceRoute}>
      <SettingsGroup title="Money">
        <SettingsRow
          title="Currency"
          icon="dashboard"
          value={prefs.currency + " · " + currencySymbol(prefs.currency)}
          onPress={() => setSheet("currency")}
        />
        <SettingsRow
          title="Indian grouping (1,00,000)"
          icon="listView"
          checked={prefs.grouping === "indian"}
          onPress={() => savePreferences({ grouping: "indian" })}
        />
        <SettingsRow
          title="International grouping (100,000)"
          icon="listView"
          checked={prefs.grouping === "international"}
          onPress={() => savePreferences({ grouping: "international" })}
        />
        <SettingsToggle
          title="Hide amounts"
          icon="eyeOff"
          enabled={prefs.hideAmounts}
          onChange={(hideAmounts) => savePreferences({ hideAmounts })}
        />
      </SettingsGroup>
      <Text style={[typography.caption, { color: c.muted }]}>
        Example: {formatMoney(1234567_89, prefs)}
      </Text>
      <SettingsGroup title="Periods">
        <SettingsRow title="First day of the week" icon="calendar" value={weekdays[prefs.weekStart]} onPress={() => setSheet("week")} />
        <SettingsRow
          title="Financial month starts on"
          icon="today"
          value={"Day " + prefs.monthStart}
          numeric
          onPress={() => setSheet("month")}
        />
      </SettingsGroup>
      <SettingsGroup title="New transactions">
        <SettingsRow title="Default account" icon="wallet" value={account?.name ?? "None"} onPress={() => setSheet("account")} />
        <SettingsRow
          title="Default expense category"
          icon="description"
          value={findCategory(f, defaultCategoryId(f, "expense"))?.name ?? "None"}
          onPress={() => setSheet("expense")}
        />
        <SettingsRow
          title="Default income category"
          icon="description"
          value={findCategory(f, defaultCategoryId(f, "income"))?.name ?? "None"}
          onPress={() => setSheet("income")}
        />
      </SettingsGroup>
      <SettingsGroup title="Payment methods shown">
        {paymentMethods.map((m) => (
          <SettingsToggle
            key={m}
            title={methodLabels[m]}
            icon="wallet"
            enabled={prefs.methods.includes(m)}
            onChange={(on) =>
              savePreferences({
                methods: paymentMethods.filter((x) => (x === m ? on : prefs.methods.includes(x))),
              })
            }
          />
        ))}
      </SettingsGroup>
      <SettingsGroup title="More">
        <SettingsRow title="Categories" icon="listView" onPress={() => router.push("/expenses/categories")} />
        <SettingsRow title="Appearance (light, dark, system)" icon="palette" onPress={() => router.push("/settings/appearance")} />
      </SettingsGroup>
      {sheet === "currency" && (
        <ActionSheet title="Currency" closeLabel="Close currency list" onClose={close}>
          <SheetField label="Search currencies" value={query} onChangeText={setQuery} placeholder="Code or name" />
          <View style={{ gap: 2 }}>
            {codes.slice(0, 60).map((code) => (
              <SettingsRow
                key={code}
                title={code + " · " + currencyName(code)}
                icon="dashboard"
                checked={code === prefs.currency}
                onPress={() => chooseCurrency(code)}
              />
            ))}
            {codes.length === 0 && <Text style={[typography.caption, { color: c.muted }]}>No currency matches.</Text>}
          </View>
        </ActionSheet>
      )}
      {sheet === "week" && (
        <ActionSheet title="First day of the week" closeLabel="Close week start" onClose={close}>
          {weekdays.map((day, i) => (
            <SettingsRow
              key={day}
              title={day}
              icon="calendar"
              checked={prefs.weekStart === i}
              onPress={() => {
                close();
                return savePreferences({ weekStart: i });
              }}
            />
          ))}
        </ActionSheet>
      )}
      {sheet === "month" && (
        <ActionSheet title="Financial month start" subtitle="Day 1–28. This month runs from that day to the day before it next month." closeLabel="Close month start" onClose={close}>
          <View style={styles.wrap}>
            {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
              <Btn
                key={day}
                pill
                title={String(day)}
                hint={"Day " + day}
                selected={prefs.monthStart === day}
                onPress={() => {
                  close();
                  return savePreferences({ monthStart: day });
                }}
              />
            ))}
          </View>
        </ActionSheet>
      )}
      {sheet === "account" && (
        <ActionSheet title="Default account" closeLabel="Close default account" onClose={close}>
          {activeAccounts(f).map((a) => (
            <SettingsRow
              key={a.id}
              title={a.name}
              icon="wallet"
              checked={a.id === account?.id}
              onPress={() => {
                close();
                return savePreferences({ defaultAccount: a.id });
              }}
            />
          ))}
        </ActionSheet>
      )}
      {(sheet === "expense" || sheet === "income") && (
        <ActionSheet
          title={sheet === "expense" ? "Default expense category" : "Default income category"}
          closeLabel="Close default category"
          onClose={close}
        >
          {categoryList(sheet).map((cat) => (
            <SettingsRow
              key={cat.id}
              title={cat.name}
              icon="description"
              checked={cat.id === defaultCategoryId(f, sheet)}
              onPress={() => {
                close();
                return savePreferences(
                  sheet === "expense" ? { defaultExpenseCategory: cat.id } : { defaultIncomeCategory: cat.id },
                );
              }}
            />
          ))}
        </ActionSheet>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});
