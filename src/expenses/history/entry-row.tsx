import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { spacing, typography } from "../../hub/design";
import { formatDate } from "../../hub/format-date";
import { formatTime } from "../../hub/format-time";
import { Reveal, Touch } from "../../hub/motion";
import { useTimeFormat } from "../../hub/storage";
import { useColors } from "../../hub/ui";
import { Amount } from "../amount";
import { categoryPath } from "../changes";
import { ColorTile } from "../icons";
import { findAccount, findCategory, type Entry, type Finance } from "../ledger";
import { useMoney } from "../use-finance";

/** "Bank → Cash" for a transfer, else the account name. */
export function accountLabel(f: Finance, e: Entry) {
  const name = (id: string | undefined) =>
    findAccount(f, id)?.name ?? "Deleted account";
  return e.value.type === "transfer"
    ? name(e.value.account) + " → " + name(e.value.toAccount)
    : name(e.value.account);
}
export function entryTitle(f: Finance, e: Entry) {
  return (
    e.value.title ||
    (e.value.type === "transfer" ? "Transfer" : categoryPath(f, e.value.category))
  );
}
/** The signed change an entry makes to the money you have (transfers: only the fee). */
export function entryDelta(e: Entry) {
  if (e.value.type === "income") return e.value.amount;
  if (e.value.type === "expense") return -e.value.amount;
  return 0;
}

export function EntryRow({
  f,
  entry,
  today,
  showDate = false,
  onPress,
  onLongPress,
}: {
  f: Finance;
  entry: Entry;
  today: string;
  showDate?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  const c = useColors();
  const { width, fontScale } = useWindowDimensions();
  // At large text sizes an amount beside the title would squeeze it to a few letters.
  const stacked = width / fontScale < 280;
  const money = useMoney();
  const timeFormat = useTimeFormat();
  const v = entry.value;
  const category = findCategory(f, v.category);
  const title = entryTitle(f, entry);
  const scheduled = v.date > today;
  const place =
    v.type === "transfer"
      ? accountLabel(f, entry)
      : [v.title ? categoryPath(f, v.category) : null, accountLabel(f, entry)]
          .filter(Boolean)
          .join(" · ");
  const when = [
    showDate ? formatDate(v.date) : null,
    v.time ? formatTime(v.time, timeFormat).replace(" ", "\u00a0") : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const amountLabel =
    v.type === "transfer"
      ? money(v.amount) + (v.fee ? ", fee " + money(v.fee) : "")
      : money(v.type === "expense" ? -v.amount : v.amount, { sign: true });
  const amount = (
    <View style={{ alignItems: stacked ? "flex-start" : "flex-end" }}>
      <Amount
        minor={v.type === "transfer" ? v.amount : entryDelta(entry)}
        tone={v.type === "transfer" ? "plain" : v.type}
        sign={v.type !== "transfer"}
      />
      {v.type === "transfer" && v.fee > 0 && (
        <Text style={[typography.caption, { color: c.muted }]}>
          Fee {money(v.fee)}
        </Text>
      )}
    </View>
  );
  return (
    <Reveal>
      <Touch
        accessibilityRole="button"
        accessibilityLabel={[
          "Edit " + title,
          v.type,
          amountLabel,
          formatDate(v.date),
          scheduled ? "scheduled" : null,
        ]
          .filter(Boolean)
          .join(", ")}
        accessibilityHint={onLongPress ? "Long press for more actions" : undefined}
        onPress={onPress}
        onLongPress={onLongPress}
        style={styles.row}
      >
        <ColorTile
          icon={v.type === "transfer" ? "transfer" : (category?.icon ?? "other")}
          color={v.type === "transfer" ? c.muted : (category?.color ?? "#5b6472")}
        />
        <View style={styles.body}>
          <Text style={[typography.bodyStrong, { color: c.fg }]} numberOfLines={2}>
            {title}
          </Text>
          <Text style={[typography.caption, { color: c.muted }]} numberOfLines={2}>
            {showDate ? place : [place, when].filter(Boolean).join(" · ")}
          </Text>
          {/* Its own line, so a narrow row cannot cut the date or the time. */}
          {showDate && <Text style={[typography.caption, { color: c.muted }]}>{when}</Text>}
          {stacked && amount}
          {(scheduled || v.tags.length > 0) && (
            <View style={styles.badges}>
              {scheduled && (
                <Text
                  style={[
                    typography.caption,
                    styles.badge,
                    { color: c.accent, borderColor: c.accent },
                  ]}
                >
                  Scheduled
                </Text>
              )}
              {v.tags.slice(0, 3).map((tag) => (
                <Text
                  key={tag}
                  style={[typography.caption, styles.badge, { color: c.muted, borderColor: c.border }]}
                >
                  #{tag}
                </Text>
              ))}
            </View>
          )}
        </View>
        {!stacked && amount}
      </Touch>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 56,
    paddingVertical: spacing.xs,
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, marginTop: 2 },
  badge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    paddingHorizontal: 6,
    fontSize: 11,
    lineHeight: 16,
  },
});
