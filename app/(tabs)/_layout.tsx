import { Tabs } from "expo-router";
import { useWindowDimensions } from "react-native";
import { layout } from "../../src/hub/design";
import { useQuietMotion } from "../../src/hub/motion";
import { useColors } from "../../src/hub/ui";
import { BottomNavigation, routes } from "../../src/hub/bottom-navigation";

export default function Layout() {
  const quiet = useQuietMotion();
  const c = useColors();
  const { width, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= layout.rail;
  return (
    <Tabs
      tabBar={(props) => <BottomNavigation {...props} wide={wide} />}
      screenOptions={{
        headerShown: false,
        animation: quiet ? "none" : "fade",
        // Fade through the hub background so the two screens never show text over each other.
        sceneStyleInterpolator: quiet ? undefined : ({ current }) => ({
          sceneStyle: {
            opacity: current.progress.interpolate({
              inputRange: [-0.5, 0, 0.5],
              outputRange: [0, 1, 0],
              extrapolate: "clamp",
            }),
          },
        }),
        tabBarPosition: wide ? "left" : "bottom",
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      {routes.map(([name, title]) => (
        <Tabs.Screen key={name} name={name} options={{ title }} />
      ))}
    </Tabs>
  );
}
