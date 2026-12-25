import { useContext, useEffect, useLayoutEffect, useRef } from "react";
import { NavigationContext } from "expo-router/react-navigation";

/**
 * Closes a popup, sheet or card when its screen stops being the one in front:
 * a link inside it opened another screen, a notification was tapped, or a
 * tab changed. Screens stay mounted underneath, so without this the popup
 * would sit over the new screen, or wait there for the way back.
 *
 * Safe outside navigation, such as in tests or the root layout: it then does
 * nothing.
 */
export function useCloseOnLeave(close: () => void) {
  const navigation = useContext(NavigationContext);
  const latest = useRef(close);
  useLayoutEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!navigation) return;
    return navigation.addListener("blur", () => latest.current());
  }, [navigation]);
}
