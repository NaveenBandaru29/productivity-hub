import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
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

/** Whether this screen is the one in front. True outside navigation. */
export function useInFront() {
  const navigation = useContext(NavigationContext);
  const [front, setFront] = useState(true);
  useEffect(() => {
    if (!navigation) return;
    // Asking during render can give a stale answer.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFront(navigation.isFocused());
    const focus = navigation.addListener("focus", () => setFront(true));
    const blur = navigation.addListener("blur", () => setFront(false));
    return () => {
      focus();
      blur();
    };
  }, [navigation]);
  return front;
}
