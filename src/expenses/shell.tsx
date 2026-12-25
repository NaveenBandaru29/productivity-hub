import { router, useLocalSearchParams } from "expo-router";
import { useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { ActionSheet } from "../hub/action-sheet";
import { spacing } from "../hub/design";
import { Reveal } from "../hub/motion";
import { Add, Page, useNow } from "../hub/ui";
import { dateSchema, dayKey } from "../reminders/model";
import { HeaderControl } from "../reminders/reminder-controls";
import { ActionRow, Choices } from "../wellbeing/ui";
import { AccountsSection } from "./accounts/list";
import { HistorySection } from "./history/screen";
import type { EntryFilter } from "./history/query";
import { openEntry, type FinanceSection } from "./navigation";
import { BalanceHero, OverviewSection } from "./overview/screen";
import { useFinance } from "./use-finance";

const titles: Record<FinanceSection, string> = {
  overview: "Finance",
  transactions: "Transactions",
  accounts: "Accounts",
};
const sections = [
  { value: "overview", label: "Overview", icon: "insights" },
  { value: "transactions", label: "Transactions", icon: "list" },
  { value: "accounts", label: "Accounts", icon: "wallet" },
] as const;

type Params = {
  section?: string;
  category?: string;
  account?: string;
  from?: string;
  through?: string;
};
function initialFilter(params: Params): EntryFilter {
  const date = (v?: string) => (v && dateSchema.safeParse(v).success ? v : undefined);
  return {
    categories: params.category ? [params.category] : undefined,
    accounts: params.account ? [params.account] : undefined,
    from: date(params.from),
    through: date(params.through),
  };
}

/** The Finance module: a section bar (Overview, Transactions, Accounts), More, and Add. */
export function FinanceScreen() {
  const params = useLocalSearchParams<Params>();
  const section: FinanceSection =
    params.section && Object.hasOwn(titles, params.section)
      ? (params.section as FinanceSection)
      : "overview";
  const f = useFinance();
  const today = dayKey(useNow());
  const [more, setMore] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [section]);
  function go(next: FinanceSection) {
    if (next !== section)
      router.setParams({ section: next, category: undefined, account: undefined, from: undefined, through: undefined });
  }
  const filterKey = [params.category, params.account, params.from, params.through].join("|");
  return (
    <Page
      compact
      scene="expenses"
      hero={section === "overview" && f.entries.length > 0 && <BalanceHero f={f} today={today} />}
      title={titles[section]}
      eyebrow={section === "overview" ? undefined : "Finance"}
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/apps"))}
      scrollRef={scrollRef}
      headerAction={<HeaderControl label="More finance tools" icon="more" expanded={more} onPress={() => setMore(true)} />}
      // The first-time panel already holds this button.
      footer={
        (section !== "overview" || f.entries.length > 0) && (
          <Add label="Add transaction" onPress={() => openEntry()} />
        )
      }
    >
      <Choices options={sections} value={section} label="Finance sections" onChange={go} sliding main />
      <Reveal key={section} exit={false} style={styles.stack}>
        {section === "overview" && <OverviewSection f={f} today={today} />}
        {section === "transactions" && (
          <HistorySection key={filterKey} f={f} today={today} initial={initialFilter(params)} />
        )}
        {section === "accounts" && <AccountsSection f={f} today={today} />}
      </Reveal>
      {more && (
        <ActionSheet title="More" closeLabel="Close more finance tools" onClose={() => setMore(false)}>
          <View style={{ gap: spacing.sm }}>
            <ActionRow
              icon="tag"
              title="Categories"
              detail="Add, rename, nest or hide categories"
              onPress={() => {
                setMore(false);
                router.push("/expenses/categories");
              }}
            />
            <ActionRow
              icon="settings"
              title="Finance settings"
              detail="Currency, number format, periods and defaults"
              onPress={() => {
                setMore(false);
                router.push("/expenses/settings");
              }}
            />
          </View>
        </ActionSheet>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({ stack: { gap: spacing.lg } });
