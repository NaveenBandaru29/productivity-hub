import React, { createContext, useContext, useEffect } from "react";
import { Keyboard, Platform, type ViewStyle } from "react-native";
import {
  useAnimatedKeyboard,
  useAnimatedStyle,
  type AnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";

const KeyboardHeight = createContext<SharedValue<number> | null>(null);

// Longer than Android's own keyboard animation, which lasts about 300 ms.
const settleDelay = 450;

/**
 * Follows Android's keyboard frame by frame, measured from the bottom of the
 * screen. One tracker serves the whole app. While it runs, the window keeps its
 * full height in Expo Go as it does in an installed build. Otherwise Expo Go
 * also shrinks the page a moment after the keyboard event, and a bar that made
 * room by itself jumps a second keyboard height up the screen.
 */
export function KeyboardHeightProvider({ children }: { children: React.ReactNode }) {
  return Platform.OS === "android" ? <AndroidKeyboard>{children}</AndroidKeyboard> : children;
}

function AndroidKeyboard({ children }: { children: React.ReactNode }) {
  const { height } = useAnimatedKeyboard({
    isStatusBarTranslucentAndroid: true,
    isNavigationBarTranslucentAndroid: true,
  });
  // A keyboard that closes without an animation reports no frames, so make sure
  // nothing stays lifted over an empty space.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hidden = Keyboard.addListener("keyboardDidHide", () => {
      clearTimeout(timer);
      timer = setTimeout(() => height.set(0), settleDelay);
    });
    const shown = Keyboard.addListener("keyboardDidShow", () => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      hidden.remove();
      shown.remove();
    };
  }, [height]);
  return <KeyboardHeight.Provider value={height}>{children}</KeyboardHeight.Provider>;
}

/**
 * Bottom padding that keeps a full-height page above Android's keyboard on every
 * frame. `rest` is the padding without a keyboard, and `below` is the space
 * already kept free under the page. Null where the platform makes the room.
 */
export function useKeyboardPadding({ rest = 0, below = 0 }: { rest?: number; below?: number }): AnimatedStyle<ViewStyle> | null {
  const height = useContext(KeyboardHeight);
  const style = useAnimatedStyle(() => ({
    paddingBottom: Math.max(rest, (height?.get() ?? 0) - below),
  }));
  return height ? style : null;
}
