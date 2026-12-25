import { TooltipHost } from "../src/hub/tooltip";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useFonts } from "expo-font";
import { InstrumentSans_400Regular } from "@expo-google-fonts/instrument-sans/400Regular";
import { InstrumentSans_500Medium } from "@expo-google-fonts/instrument-sans/500Medium";
import { InstrumentSans_600SemiBold } from "@expo-google-fonts/instrument-sans/600SemiBold";
import { InstrumentSans_700Bold } from "@expo-google-fonts/instrument-sans/700Bold";
import { BricolageGrotesque_600SemiBold } from "@expo-google-fonts/bricolage-grotesque/600SemiBold";
import { BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque/700Bold";
import { KeyboardHeightProvider } from "../src/hub/keyboard-height";
import { MotionProvider, useQuietMotion } from "../src/hub/motion";
import { editorScreen } from "../src/hub/editor-screen";
import { PopupHost } from "../src/hub/popup";
import { OverlayHost } from "../src/hub/overlay";
import { offerExactAlarms, syncExactAlarms } from "../src/hub/exact-alarms";
import { useTrip } from "../src/hub/scene-trip";
import { SceneTravel } from "../src/hub/scene-travel";
import { ToastHost } from "../src/hub/toast";
import { ScreenSkeleton } from "../src/hub/loading";
import React, { useEffect, useLayoutEffect, useMemo } from "react";
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  usePathname,
} from "expo-router";
import { isRunningInExpoGo } from "expo";
import { setOptions as setSplashOptions } from "expo-splash-screen";
import { setBackgroundColorAsync } from "expo-system-ui";
import { AppState, Platform } from "react-native";
import * as N from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import { initialize, onDataChange, useHub } from "../src/hub/storage";
import { useStepSync } from "../src/steps/tracking";
import { offerNotificationPermission } from "../src/hub/notifications";
import {
  configureAlerts,
  handleResponse,
  reconcile,
} from "../src/hub/module-notifications";
import {
  Page,
  Panel,
  Btn,
  EmptyState,
  useColors,
  run,
  showError,
} from "../src/hub/ui";
export { ScreenSkeleton as SuspenseFallback };

function boot() {
  return initialize().catch((e) => useHub.setState({ error: String(e) }));
}
export default function Layout() {
  const c = useColors();
  const pathname = usePathname();
  const [fontsLoaded, fontError] = useFonts({
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
  });
  const theme = useMemo(
    () => ({
      ...(c.dark ? DarkTheme : DefaultTheme),
      colors: {
        primary: c.accent,
        background: c.bg,
        card: c.surface,
        text: c.fg,
        border: c.border,
        notification: c.accent,
      },
    }),
    [c],
  );

  useLayoutEffect(() => {
    run(() => setBackgroundColorAsync(c.bg));
  }, [c.bg]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <ThemeProvider value={theme}>
        <MotionProvider>
          <KeyboardHeightProvider>
            <TooltipHost>
              <PopupHost />
              {fontsLoaded || fontError ? (
                <HubNavigation />
              ) : (
                <ScreenSkeleton route={pathname} />
              )}
              <OverlayHost />
            </TooltipHost>
          </KeyboardHeightProvider>
        </MotionProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
function HubNavigation() {
  const pathname = usePathname();
  const travelling = useTrip((s) => s.trip !== null);
  const quiet = useQuietMotion();
  const { ready, error } = useHub(),
    c = useColors();
  useLayoutEffect(() => {
    if (Platform.OS !== "web" && !isRunningInExpoGo()) {
      setSplashOptions({ duration: quiet ? 0 : 180, fade: !quiet });
    }
  }, [quiet]);
  useEffect(() => {
    void boot();
  }, []);
  useStepSync();
  useEffect(() => {
    if (!ready) return;
    const sync = () => run(reconcile);
    onDataChange(sync);
    const foreground = () =>
      run(async () => {
        await configureAlerts();
        try {
          const state = AppState.currentState;
          // A new hub has nothing to alert about yet. Saving the first reminder
          // asks instead, when the reason is clear.
          const reminders = useHub
            .getState()
            .rows.some((r) => r.kind === "reminders.series" && !r.deleted);
          if (
            reminders &&
            Platform.OS !== "web" &&
            (state === "active" || state === null)
          ) {
            await offerNotificationPermission();
          }
          await syncExactAlarms();
        } finally {
          await reconcile();
        }
        if (AppState.currentState !== "background") await offerExactAlarms();
      });
    foreground();
    if (Platform.OS === "web") {
      window.addEventListener("focus", foreground);
      return () => {
        window.removeEventListener("focus", foreground);
        onDataChange(() => {});
      };
    }
    const handled = new Set<string>();
    async function response(r: N.NotificationResponse) {
      const key =
        r.notification.request.identifier +
        "/" +
        r.actionIdentifier +
        "/" +
        r.notification.date;
      if (handled.has(key)) return;
      handled.add(key);
      try {
        await handleResponse(r);
        N.clearLastNotificationResponse();
      } catch (e) {
        handled.delete(key);
        showError(e);
      }
    }
    const listener = N.addNotificationResponseReceivedListener(
      (r) => void response(r),
    );
    run(async () => {
      const last = N.getLastNotificationResponse();
      if (last) await response(last);
    });
    const app = AppState.addEventListener("change", (s) => {
      if (s === "active") foreground();
    });
    return () => {
      listener.remove();
      app.remove();
      onDataChange(() => {});
    };
  }, [ready]);
  if (!ready && !error) return <ScreenSkeleton route={pathname} />;
  if (!ready) {
    // The cause helps whoever fixes it, and means nothing to anyone else.
    console.error("Storage did not open: " + error);
    return (
      <Page narrow title="Workspace" eyebrow="Startup">
        <Panel>
          <EmptyState
            icon="settings"
            title="Your workspace couldn’t open"
            description="Nothing was deleted. Try again, and restart the app if it still won’t open."
            action={<Btn primary title="Retry" onPress={boot} />}
          />
        </Panel>
      </Page>
    );
  }
  // A tool opens on its own sky, so it fades in like the light changing.
  // One opened from its picture is brought in by the picture instead.
  const tool = { headerShown: false, animation: quiet || travelling ? "none" : "fade" } as const;
  return (
    <>
      <StatusBar style={c.dark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          animation: quiet ? "none" : "slide_from_right",
          headerStyle: { backgroundColor: c.bg },
          headerTintColor: c.fg,
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="settings/[section]"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="reminders"
          options={{ ...tool, title: "Reminders" }}
        />
        <Stack.Screen
          name="notes"
          options={{ ...tool, title: "Notes" }}
        />
        <Stack.Screen
          name="note"
          options={{ headerShown: false, title: "Note" }}
        />
        <Stack.Screen
          name="todo"
          options={{ ...tool, title: "To-do" }}
        />
        <Stack.Screen
          name="task"
          options={editorScreen(quiet)}
        />
        <Stack.Screen
          name="expenses"
          options={{ ...tool, title: "Finance" }}
        />
        <Stack.Screen
          name="pomodoro"
          options={{ ...tool, title: "Pomodoro" }}
        />
        <Stack.Screen
          name="calendar"
          options={{ ...tool, title: "Calendar" }}
        />
        <Stack.Screen
          name="event"
          options={editorScreen(quiet)}
        />
        <Stack.Screen
          name="water"
          options={{ ...tool, title: "Water Intake Tracker" }}
        />
        <Stack.Screen
          name="steps"
          options={{ ...tool, title: "Step Tracker" }}
        />
        <Stack.Screen
          name="wellbeing"
          options={{ ...tool, title: "Digital Wellbeing" }}
        />
        <Stack.Screen
          name="edit"
          options={editorScreen(quiet)}
        />
      </Stack>
      <ToastHost />
      <SceneTravel />
    </>
  );
}
