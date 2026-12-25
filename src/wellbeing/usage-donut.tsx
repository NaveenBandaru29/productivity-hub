import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { CountText } from "../hub/count-text";
import { fonts, spacing, typography } from "../hub/design";
import { Touch } from "../hub/motion";
import { Label, useColors } from "../hub/ui";
import { AppIcon } from "./app-icon";
import { duration } from "./reports";
import type { UsageApp } from "./usage";

const palette = ["#5F7F6B", "#8C6A4F", "#6B6F8A", "#A8843F", "#7D5F73", "#4F7C82", "#8A7B5C", "#8A5D5A"];

export function appUsageColor(packageName: string) {
  let hash = 0;
  for (const character of packageName) hash = (Math.imul(31, hash) + character.charCodeAt(0)) >>> 0;
  return palette[hash % palette.length];
}

export function UsageDonut({ total, apps, openUsage, openApp }: {
  total: number;
  apps: UsageApp[];
  openUsage: () => void;
  openApp: (app: UsageApp) => void;
}) {
  const c = useColors();
  const [expanded, setExpanded] = useState(false);
  const measured = apps.filter(app => app.durationMs > 0);
  const top = measured.slice(0, 3);
  const other = measured.slice(3);
  const appTime = measured.reduce((sum, app) => sum + app.durationMs, 0);
  const segments = top.map(app => ({
    id: app.packageName, color: appUsageColor(app.packageName), time: app.durationMs,
  }));
  if (other.length) {
    segments.push({
      id: "other", color: c.muted, time: other.reduce((sum, app) => sum + app.durationMs, 0),
    });
  }
  const circumference = 2 * Math.PI * 91;
  let offset = 0;
  const arcs = [];
  for (const segment of segments) {
    const arc = circumference * segment.time / appTime;
    const gap = segments.length > 1 ? Math.min(5, arc / 3) : 0;
    const start = offset + gap / 2;
    offset += arc;
    arcs.push({ ...segment, length: arc - gap, start });
  }

  return (
    <View style={styles.content}>
      <Touch
        accessibilityRole="button"
        accessibilityLabel={"View screen time, " + duration(total)}
        onPress={openUsage}
        feedback
        style={styles.ring}
      >
        <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox="0 0 208 208">
            <Circle cx={104} cy={104} r={91} fill="none" stroke={c.border} strokeWidth={15} />
            {arcs.map(segment => (
                <Circle key={segment.id} cx={104} cy={104} r={91} fill="none"
                  stroke={segment.color} strokeWidth={15}
                  strokeDasharray={[segment.length, circumference]} strokeDashoffset={-segment.start}
                  transform="rotate(-90 104 104)" />
            ))}
          </Svg>
        </View>
        <View style={styles.center}>
          <CountText
            value={total}
            format={duration}
            numberOfLines={2}
            adjustsFontSizeToFit
            style={[styles.time, { color: c.fg }]}
          />
          <Text style={[styles.caption, { color: c.muted }]}>Screen time</Text>
        </View>
      </Touch>
      {measured.length ? (
        <View style={styles.legend}>
          <Label small>Share of app time</Label>
          {[...top, ...(expanded ? other : [])].map(app => (
            <Touch key={app.packageName} onPress={() => openApp(app)}
              accessibilityRole="button" accessibilityLabel={app.label + " · " + duration(app.durationMs)}
              style={[styles.item, { borderBottomColor: c.border }]}>
              <View style={[styles.dot, { backgroundColor: top.includes(app) ? appUsageColor(app.packageName) : c.muted }]} />
              <AppIcon packageName={app.packageName} size={32} />
              <Text style={[styles.app, { color: c.fg }]}>{app.label}</Text>
              <Text style={[styles.value, { color: c.muted }]}>{duration(app.durationMs)}</Text>
            </Touch>
          ))}
          {other.length > 0 && (
            <Touch accessibilityRole="button" accessibilityState={{ expanded }}
              accessibilityLabel={expanded ? "Hide other apps" : "Show other apps"}
              onPress={() => setExpanded(value => !value)}
              style={[styles.item, { borderBottomColor: c.border }]}>
              <View style={[styles.dot, { backgroundColor: c.muted }]} />
              <Text style={[styles.app, { color: c.fg }]}>
                {expanded ? "Hide other apps" : "Other apps (" + other.length + ")"}
              </Text>
              <Text style={[styles.value, { color: c.muted }]}>{duration(segments[segments.length - 1].time)}</Text>
            </Touch>
          )}
        </View>
      ) : <Label small>No foreground app activity recorded.</Label>}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  ring: { width: "87%", maxWidth: 228, aspectRatio: 1, alignSelf: "center", justifyContent: "center", alignItems: "center" },
  center: { width: "66%", gap: 3, alignItems: "center" },
  time: { ...typography.display, textAlign: "center", fontVariant: ["tabular-nums"] },
  caption: { ...typography.caption, textAlign: "center" },
  legend: { gap: 3 },
  item: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  dot: { width: 8, height: 8, borderRadius: 4 },
  app: { flex: 1, minWidth: 0, fontSize: 15, fontFamily: fonts.semibold },
  value: { ...typography.caption, fontVariant: ["tabular-nums"] },
});
