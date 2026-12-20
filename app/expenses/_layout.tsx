import { Stack } from "expo-router";
import { useQuietMotion } from "../../src/hub/motion";
import { useColors } from "../../src/hub/ui";

const sheet = {
  headerShown: false,
  presentation: "formSheet" as const,
  sheetGrabberVisible: true,
  sheetAllowedDetents: [1],
  gestureEnabled: true,
};

export default function FinanceLayout() {
  const c = useColors();
  const quiet = useQuietMotion();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: quiet ? "none" : "slide_from_right",
        contentStyle: { backgroundColor: c.bg },
      }}
    >
      <Stack.Screen name="index" options={{ title: "Finance" }} />
      <Stack.Screen name="entry" options={{ ...sheet, title: "Transaction" }} />
      <Stack.Screen name="account" options={{ title: "Account" }} />
      <Stack.Screen name="categories" options={{ title: "Categories" }} />
      <Stack.Screen name="settings" options={{ title: "Finance settings" }} />
    </Stack>
  );
}
