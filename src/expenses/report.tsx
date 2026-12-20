import { View } from "react-native";
import { spacing } from "../hub/design";
import { Btn, Label, Panel, Row, useNow } from "../hub/ui";
import { dayKey, shiftDay } from "../reminders/model";
import { categoryPath } from "./changes";
import { Donut } from "./charts/donut";
import { byCategory, findCategory, totals } from "./ledger";
import { openFinance } from "./navigation";
import { useFinance, useMoney } from "./use-finance";

function OpenFinance() {
  return (
    <Row>
      <Btn title="Open Finance" quiet icon="arrow" onPress={() => openFinance("overview")} />
    </Row>
  );
}

/** Home widget: today's spending from the ledger (expenses plus transfer fees). */
export function ExpenseWidget() {
  const today = dayKey(useNow());
  const f = useFinance();
  const money = useMoney();
  const { expense } = totals(f, { from: today, through: today });
  return (
    <Panel title="Spent today">
      <Label bold>{money(expense)}</Label>
      <OpenFinance />
    </Panel>
  );
}

export function ExpenseInsights() {
  const today = dayKey(useNow());
  const f = useFinance();
  const money = useMoney();
  const range = { from: shiftDay(today, -6), through: today };
  const { expense } = totals(f, range);
  const top = byCategory(f, range, "expense", "top");
  return (
    <View style={{ gap: spacing.md }}>
      <Panel title="Spending · Last 7 days">
        <Label bold>{expense ? money(expense) : "No expenses logged this week."}</Label>
        <OpenFinance />
      </Panel>
      {top.length > 0 && (
        <Panel title="By category">
          <Donut
            title="Spent"
            format={(m) => money(m)}
            slices={top.map((x) => ({
              key: x.category,
              label: categoryPath(f, x.category),
              amount: x.amount,
              color: findCategory(f, x.category)?.color ?? "#5b6472",
            }))}
          />
        </Panel>
      )}
    </View>
  );
}
