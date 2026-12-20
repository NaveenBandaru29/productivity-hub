import { TooltipHost } from "../src/hub/tooltip";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useFonts } from "expo-font";
import { InstrumentSans_400Regular } from "@expo-google-fonts/instrument-sans/400Regular";
import { InstrumentSans_500Medium } from "@expo-google-fonts/instrument-sans/500Medium";
import { InstrumentSans_600SemiBold } from "@expo-google-fonts/instrument-sans/600SemiBold";
import { InstrumentSans_700Bold } from "@expo-google-fonts/instrument-sans/700Bold";
import { RedHatDisplay_600SemiBold } from "@expo-google-fonts/red-hat-display/600SemiBold";
import { RedHatDisplay_700Bold } from "@expo-google-fonts/red-hat-display/700Bold";
import { SourceCodePro_500Medium } from "@expo-google-fonts/source-code-pro/500Medium";
import { SourceCodePro_600SemiBold } from "@expo-google-fonts/source-code-pro/600SemiBold";
import { MotionProvider, useQuietMotion } from "../src/hub/motion";
import { PopupHost } from "../src/hub/popup";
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
    RedHatDisplay_600SemiBold,
    RedHatDisplay_700Bold,
    SourceCodePro_500Medium,
    SourceCodePro_600SemiBold,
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
          <TooltipHost>
            <PopupHost />
            {fontsLoaded || fontError ? (
              <HubNavigation />
            ) : (
              <ScreenSkeleton route={pathname} />
            )}
          </TooltipHost>
        </MotionProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
function HubNavigation() {
  const pathname = usePathname();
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
  useEffect(() => {
    if (!ready) return;
    const sync = () => run(reconcile);
    onDataChange(sync);
    const foreground = () =>
      run(async () => {
        await configureAlerts();
        try {
          const state = AppState.currentState;
          if (Platform.OS !== "web" && (state === "active" || state === null)) {
            await offerNotificationPermission();
          }
        } finally {
          await reconcile();
        }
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
  if (!ready)
    return (
      <Page narrow title="Workspace" eyebrow="Startup">
        <Panel>
          <EmptyState
            icon="settings"
            title="Your workspace couldn’t open"
            description={String(error)}
            action={<Btn primary title="Retry" onPress={boot} />}
          />
        </Panel>
      </Page>
    );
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
          options={{ headerShown: false, title: "Reminders" }}
        />
        <Stack.Screen
          name="notes"
          options={{ headerShown: false, title: "Notes" }}
        />
        <Stack.Screen
          name="note"
          options={{ headerShown: false, title: "Note" }}
        />
        <Stack.Screen
          name="todo"
          options={{ headerShown: false, title: "To-do" }}
        />
        <Stack.Screen
          name="task"
          options={{
            headerShown: false,
            presentation: "formSheet",
            sheetGrabberVisible: true,
            sheetAllowedDetents: [1],
            gestureEnabled: true,
          }}
        />
        <Stack.Screen
          name="expenses"
          options={{ headerShown: false, title: "Finance" }}
        />
        <Stack.Screen
          name="pomodoro"
          options={{ headerShown: false, title: "Pomodoro" }}
        />
        <Stack.Screen
          name="calendar"
          options={{ headerShown: false, title: "Calendar" }}
        />
        <Stack.Screen
          name="event"
          options={{
            headerShown: false,
            presentation: "formSheet",
            sheetGrabberVisible: true,
            sheetAllowedDetents: [1],
            gestureEnabled: true,
          }}
        />
        <Stack.Screen
          name="water"
          options={{ headerShown: false, title: "Water Intake Tracker" }}
        />
        <Stack.Screen
          name="wellbeing"
          options={{ headerShown: false, title: "Digital Wellbeing" }}
        />
        <Stack.Screen
          name="edit"
          options={{
            headerShown: false,
            presentation: "formSheet",
            sheetGrabberVisible: true,
            sheetAllowedDetents: [1],
            gestureEnabled: true,
          }}
        />
      </Stack>
    </>
  );
}
