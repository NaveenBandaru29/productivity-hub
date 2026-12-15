import { router, useLocalSearchParams } from "expo-router";
import { useLayoutEffect, useRef, type ComponentRef } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { layout, spacing } from "../hub/design";
import { Icon } from "../hub/icons";
import { Reveal, Touch } from "../hub/motion";
import { Label, Page, Row, useColors } from "../hub/ui";
import { FocusPanel, FocusSummary } from "./focus";
import { GoalsPanel } from "./goals-panel";
import { LimitsPanel } from "./limits-panel";
import { updatePreferences, usePreferences } from "./preferences";
import { OverviewUsage, UsagePanel } from "./reports-panels";
import { connectUsage, SettingsPanel } from "./settings-panel";
import { useWellbeingUsage } from "./usage-context";
import { Btn, Panel, ActionRow, CardHeading, Choices } from "./ui";

const titles = {
  overview: "Wellbeing",
  usage: "Usage",
  focus: "Focus",
  goals: "Goals & progress",
  limits: "App limits",
  settings: "Settings & privacy",
} as const;
type Section = keyof typeof titles;

const sections = [
  { value: "overview", label: "Overview", icon: "wellbeing" },
  { value: "usage", label: "Usage", icon: "insights" },
  { value: "focus", label: "Focus", icon: "time" },
] as const;

export function WellbeingScreen() {
  const params = useLocalSearchParams<{ section?: string }>();
  const section: Section =
    params.section && Object.hasOwn(titles, params.section)
      ? (params.section as Section)
      : "overview";
  const c = useColors();
  const { status, refresh } = useWellbeingUsage();
  const { onboarded } = usePreferences();
  const { width, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= layout.tablet;
  const mainSection =
    section === "focus" || section === "usage" ? section : "overview";
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [section]);
  function go(next: Section) {
    if (section === next) return;
    router.setParams({
      section: next,
      target: "",
      targetKind: "",
      period: "",
      metric: "",
      app: "",
    });
  }
  async function begin(focus = false) {
    await updatePreferences({ onboarded: true });
    if (focus) go("focus");
    else if (status?.supported) await connectUsage();
  }
  return (
    <Page
      compact
      title={titles[section]}
      eyebrow="Digital wellbeing"
      onBack={() => {
        if (
          section === "goals" ||
          section === "limits" ||
          section === "settings"
        )
          go("overview");
        else if (router.canGoBack()) router.back();
        else router.replace("/apps");
      }}
      scrollRef={scrollRef}
      onRefresh={refresh}
      headerAction={
        section !== "settings" && (
          <Touch
            accessibilityRole="button"
            tooltip
            accessibilityLabel="Settings and privacy"
            feedback
            hitSlop={4}
            style={[
              styles.settings,
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
            onPress={() => go("settings")}
          >
            <Icon name="settings" size={17} color={c.fg} />
          </Touch>
        )
      }
    >
      <Choices
        options={sections}
        value={mainSection}
        label="Digital Wellbeing sections"
        onChange={go}
        sliding
        main
      />
      <Reveal key={section} exit={false} style={styles.stack}>
        {section === "overview" && (
          <>
            {!onboarded && (
              <Panel>
                <CardHeading
                  icon="wellbeing"
                  title="Get started"
                  detail="See where your screen time goes and make room for focus."
                />
                <Label small>
                  {status?.supported
                    ? "With Usage Access, Android measures foreground activity and keeps the totals on this device."
                    : "Focus and goals work here. Device usage reports require the native Android app."}
                </Label>
                <Row>
                  <Btn
                    primary
                    title={status?.supported ? "Connect usage" : "Continue"}
                    onPress={() => begin()}
                  />
                  <Btn
                    title="Go to focus"
                    quiet
                    icon="time"
                    onPress={() => begin(true)}
                  />
                </Row>
              </Panel>
            )}
            <View style={[styles.stack, wide && styles.columns]}>
              <View style={wide && styles.main}>
                <OverviewUsage
                  onOpenUsage={(params) =>
                    router.setParams({
                      section: "usage",
                      period: "today",
                      metric: "",
                      app: "",
                      ...params,
                    })
                  }
                  onOpenGoals={() => go("goals")}
                />
              </View>
              <View style={[styles.stack, wide && styles.side]}>
                <FocusSummary onOpenFocus={() => go("focus")} />
                <View style={styles.links}>
                  <ActionRow
                    icon="bell"
                    title="App limits"
                    detail="Set an allowance for an app or category"
                    onPress={() => go("limits")}
                  />
                  <ActionRow
                    icon="insights"
                    title="Goals & progress"
                    detail="Review your budgets and milestones"
                    onPress={() => go("goals")}
                  />
                </View>
              </View>
            </View>
          </>
        )}
        {section === "usage" && <UsagePanel wide={wide} />}
        {section === "focus" && (
          <FocusPanel
            wide={wide}
            onStarted={() =>
              scrollRef.current?.scrollTo({ y: 0, animated: false })
            }
          />
        )}
        {section === "goals" && <GoalsPanel wide={wide} />}
        {section === "limits" && <LimitsPanel />}
        {section === "settings" && <SettingsPanel wide={wide} />}
      </Reveal>
    </Page>
  );
}

const styles = StyleSheet.create({
  settings: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: 1,
  },
  stack: { gap: spacing.lg },
  columns: { flexDirection: "row", alignItems: "flex-start" },
  main: { flex: 3, minWidth: 0 },
  side: { flex: 2, minWidth: 0 },
  links: { gap: spacing.sm },
});
