import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, StyleSheet, View, useWindowDimensions } from "react-native";
import { CountText } from "../hub/count-text";
import { layout, spacing } from "../hub/design";
import { GoalBurst, StreakPlant } from "../hub/illustrations";
import { SkyFigure } from "../hub/sky";
import { Btn, EmptyState, Label, Page, Panel, Row, useNow } from "../hub/ui";
import { HeaderControl } from "../reminders/reminder-controls";
import { StepWeek, useSteps } from "./hub-components";
import { formatSteps } from "./model";
import { StepSettings } from "./settings-sheet";
import { startCounting, syncSteps, useStepStatus } from "./tracking";
export { StepWidget, StepInsights } from "./hub-components";

/** What stands between the person and a count, with the one way past it. */
function Setup() {
  const { status, canAsk } = useStepStatus();
  if (status === "off")
    return (
      <EmptyState
        icon="steps"
        title="Count your steps"
        description="Your phone counts while you carry it, even with the app closed. Totals stay on this device. Android will ask to use your physical activity."
        action={<Btn title="Turn on" primary onPress={startCounting} />}
      />
    );
  if (status === "denied")
    return (
      <EmptyState
        icon="steps"
        title="Allow physical activity"
        description={
          "Android needs your permission before this app can count steps." +
          (canAsk
            ? ""
            : " If it doesn’t ask, open the app’s settings, then Permissions, and allow Physical activity.")
        }
        action={
          <View style={{ gap: spacing.sm }}>
            <Btn title="Allow" primary onPress={startCounting} />
            {!canAsk && (
              <Btn
                title="Open app settings"
                quiet
                onPress={() => Linking.openSettings()}
              />
            )}
          </View>
        }
      />
    );
  if (status === "update")
    return (
      <EmptyState
        icon="steps"
        title="Update Google Play services"
        description="Your phone’s Google Play services is too old to count steps."
        action={
          <Btn
            title="Open Play Store"
            primary
            onPress={() =>
              Linking.openURL("market://details?id=com.google.android.gms")
            }
          />
        }
      />
    );
  if (status === "error")
    return (
      <EmptyState
        compact
        icon="steps"
        title="Steps could not be read"
        description="Saved days are safe. The count catches up once a reading works."
        action={<Btn title="Try again" onPress={syncSteps} />}
      />
    );
  return (
    <EmptyState
      icon="steps"
      title="Steps need the Android app"
      description="Counting works in the installed Android app, on phones with Google Play services."
    />
  );
}

export function StepsScreen() {
  const now = useNow();
  const data = useSteps();
  const status = useStepStatus((s) => s.status);
  const [settings, setSettings] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const columns = width / fontScale >= 800;
  // The clock ticks twice a minute, and right away when the app is reopened.
  useEffect(() => {
    void syncSteps();
  }, [now]);
  const ready = status === "on" || status === "loading";
  // A failed reading still leaves the last known total worth showing.
  const showToday = ready || (status === "error" && data.today > 0);
  const share = data.today / data.goal;
  return (
    <Page
      compact
      scene="steps"
      sceneProgress={showToday ? share : null}
      title="Steps"
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/apps")
      }
      hero={
        showToday && (
          <>
            <GoalBurst reached={share >= 1} />
            <SkyFigure
              value={data.today}
              format={formatSteps}
              unit={"of " + formatSteps(data.goal)}
              progress={share}
              label={
                formatSteps(data.today) +
                " of " +
                formatSteps(data.goal) +
                " steps today"
              }
              detail={
                share >= 1
                  ? "Goal reached"
                  : formatSteps(data.goal - data.today) + " steps to go"
              }
            />
          </>
        )
      }
      headerAction={
        <HeaderControl
          label="Step settings"
          icon="settings"
          onPress={() => setSettings(true)}
        />
      }
      onRefresh={syncSteps}
    >
      {!ready && (
        <Panel>
          <Setup />
        </Panel>
      )}
      <View style={[styles.stack, columns && styles.columns]}>
        {showToday && (
          <View style={columns && styles.column}>
            <Panel>
              <Row>
                <StreakPlant days={data.streak} />
                <Label>
                  {data.streak ? (
                    <>
                      <CountText value={data.streak} />
                      {data.streak === 1 ? " day" : " days"} in a row at your goal
                    </>
                  ) : (
                    "Reach your goal to start a streak"
                  )}
                </Label>
              </Row>
            </Panel>
          </View>
        )}
        {(ready || data.hasHistory) && (
          <View style={columns && styles.column}>
            <Panel title="Last 7 days">
              <StepWeek data={data} />
            </Panel>
          </View>
        )}
      </View>
      {settings && (
        <StepSettings goal={data.goal} onClose={() => setSettings(false)} />
      )}
    </Page>
  );
}
const styles = StyleSheet.create({
  stack: { gap: layout.gutter },
  columns: { flexDirection: "row", alignItems: "flex-start" },
  column: { flex: 1, minWidth: 0 },
});
