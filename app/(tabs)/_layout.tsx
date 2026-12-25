import { Tabs } from "expo-router";
import { useContext } from "react";
import { Easing, useWindowDimensions } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { curves, layout } from "../../src/hub/design";
import { DockSpace } from "../../src/hub/dock-space";
import { useQuietMotion } from "../../src/hub/motion";
import { useColors } from "../../src/hub/ui";
import {
  BottomNavigation,
  dockSpace,
  routes,
} from "../../src/hub/bottom-navigation";

export default function Layout() {
  const quiet = useQuietMotion();
  const c = useColors();
  const { width, fontScale } = useWindowDimensions();
  const safeBottom = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const wide = width / fontScale >= layout.rail;
  return (
    <DockSpace.Provider value={wide ? 0 : dockSpace(safeBottom)}>
      <Tabs
        tabBar={(props) => <BottomNavigation {...props} wide={wide} />}
        screenOptions={{
          headerShown: false,
          animation: quiet ? "none" : "fade",
          // Each tab is its own kind of page, so a short fade hands over
          // without suggesting they sit side by side.
          transitionSpec: {
            animation: "timing",
            config: { duration: 200, easing: Easing.bezier(...curves.out) },
          },
          tabBarPosition: wide ? "left" : "bottom",
          sceneStyle: { backgroundColor: c.bg },
        }}
      >
        {routes.map(([name, title]) => (
          <Tabs.Screen key={name} name={name} options={{ title }} />
        ))}
      </Tabs>
    </DockSpace.Provider>
  );
}
