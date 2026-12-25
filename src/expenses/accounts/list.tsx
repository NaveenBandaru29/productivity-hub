import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../../hub/design";
import { Touch } from "../../hub/motion";
import { Btn, EmptyState, Panel, run, useColors } from "../../hub/ui";
import { ToggleSwitch } from "../../hub/toggle-switch";
import { reorderAccounts, restoreAccount } from "../actions";
import { Amount } from "../amount";
import { ColorTile } from "../icons";
import { netWorth, type Finance } from "../ledger";
import { openAccount } from "../navigation";
import { accountGroups, accountTypeLabels, type AccountLine } from "./model";

export function NetWorthCard({ f, today }: { f: Finance; today: string }) {
  const c = useColors();
  const worth = netWorth(f, today);
  return (
    <Panel tinted>
      <Text style={[typography.label, { color: c.muted }]}>Net worth</Text>
      <Amount count minor={worth.net} style={typography.metric} />
      <View style={styles.split}>
        <View style={styles.cell}>
          <Text style={[typography.caption, { color: c.muted }]}>Assets</Text>
          <Amount minor={worth.assets} />
        </View>
        <View style={styles.cell}>
          <Text style={[typography.caption, { color: c.muted }]}>Liabilities</Text>
          <Amount minor={worth.liabilities} tone={worth.liabilities ? "expense" : "plain"} />
        </View>
      </View>
    </Panel>
  );
}

function AccountRow({
  line,
  first,
  last,
  move,
}: {
  line: AccountLine;
  first: boolean;
  last: boolean;
  move?: (by: -1 | 1) => void;
}) {
  const c = useColors();
  const { account, balance } = line;
  const notes = [
    accountTypeLabels[account.type],
    !account.includeInTotal && "Not in total",
    account.archived ? "Archived" : account.hidden ? "Hidden" : null,
  ].filter(Boolean);
  return (
    <View style={styles.row}>
      <Touch
        accessibilityRole="button"
        accessibilityLabel={"Open " + account.name + ", " + notes.join(", ")}
        onPress={() => openAccount({ id: account.id })}
        style={styles.open}
      >
        <ColorTile icon={account.icon} color={account.color} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[typography.bodyStrong, { color: c.fg }]} numberOfLines={1}>
            {account.name}
          </Text>
          <Text style={[typography.caption, { color: c.muted }]} numberOfLines={1}>
            {notes.join(" · ")}
          </Text>
        </View>
        <Amount minor={balance} tone={balance < 0 ? "expense" : "plain"} />
      </Touch>
      {move && (
        <View style={styles.moves}>
          <Btn
            title={"Move " + account.name + " up"}
            icon="up"
            iconOnly
            quiet
            disabled={first}
            onPress={() => move(-1)}
          />
          <Btn
            title={"Move " + account.name + " down"}
            icon="down"
            iconOnly
            quiet
            disabled={last}
            onPress={() => move(1)}
          />
        </View>
      )}
    </View>
  );
}

export function AccountsSection({ f, today }: { f: Finance; today: string }) {
  const c = useColors();
  const [showHidden, setShowHidden] = useState(false);
  const [reordering, setReordering] = useState(false);
  const groups = accountGroups(f, today, showHidden);
  const visibleIds = groups.flatMap((g) => g.accounts.map((l) => l.account.id));
  function move(id: string, by: -1 | 1) {
    // Positions are kept within the group, so a move never crosses Assets/Liabilities.
    const group = groups.find((g) => g.accounts.some((l) => l.account.id === id))!;
    const ids = group.accounts.map((l) => l.account.id);
    const from = ids.indexOf(id);
    const to = from + by;
    if (to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    const others = f.accounts.map((a) => a.id).filter((a) => !ids.includes(a));
    const before = groups[0] === group ? [] : others.filter((a) => visibleIds.includes(a));
    const after = others.filter((a) => !before.includes(a));
    run(() => reorderAccounts([...before, ...ids, ...after]));
  }
  return (
    <View style={{ gap: spacing.lg }}>
      <NetWorthCard f={f} today={today} />
      {groups.map((group) => (
        <Panel key={group.kind}>
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={[typography.section, { color: c.fg, flex: 1 }]}>
              {group.title}
            </Text>
            <Amount minor={group.total} tone={group.total < 0 ? "expense" : "plain"} />
          </View>
          {group.accounts.length === 0 ? (
            <Text style={[typography.caption, { color: c.muted }]}>
              {group.kind === "asset"
                ? "No asset accounts yet."
                : "Credit cards and loans you add appear here."}
            </Text>
          ) : (
            group.accounts.map((line, i) => (
              <AccountRow
                key={line.account.id}
                line={line}
                first={i === 0}
                last={i === group.accounts.length - 1}
                move={reordering ? (by) => move(line.account.id, by) : undefined}
              />
            ))
          )}
        </Panel>
      ))}
      {visibleIds.length === 0 && (
        <EmptyState icon="wallet" title="No accounts shown" description="Show hidden accounts or add a new one." />
      )}
      <View style={styles.actions}>
        <View style={{ flex: 1 }}>
          <Btn title="Add account" icon="plus" primary onPress={() => openAccount()} />
        </View>
        <Btn
          title={reordering ? "Done" : "Reorder"}
          hint={reordering ? "Done reordering" : "Reorder accounts"}
          icon={reordering ? "check" : "grip"}
          selected={reordering}
          onPress={() => setReordering(!reordering)}
        />
      </View>
      <View style={styles.toggle}>
        <Text style={[typography.body, { color: c.fg, flex: 1 }]}>Show hidden and archived accounts</Text>
        <ToggleSwitch
          label="Show hidden and archived accounts"
          value={showHidden}
          onValueChange={setShowHidden}
        />
      </View>
      {showHidden &&
        f.accounts
          .filter((a) => a.archived)
          .map((a) => (
            <Btn
              key={a.id}
              title={"Restore " + a.name}
              icon="undo"
              quiet
              onPress={() => restoreAccount(a.id)}
            />
          ))}
    </View>
  );
}

const styles = StyleSheet.create({
  split: { flexDirection: "row", gap: spacing.lg, flexWrap: "wrap" },
  cell: { flex: 1, minWidth: 120, gap: 2 },
  heading: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  open: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 52 },
  moves: { flexDirection: "row" },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  toggle: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
});
