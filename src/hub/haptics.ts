import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

/**
 * What the phone's motor says. Strength follows meaning, so a busy minute of
 * tapping stays quiet and a delete is never mistaken for a save. Android's own
 * effects come first: they are tuned to the phone, and they obey its "touch
 * feedback" setting.
 */
const { AndroidHaptics: A, ImpactFeedbackStyle: I, NotificationFeedbackType: N } = Haptics;

function play(effect: Haptics.AndroidHaptics | null, fallback: () => Promise<void>) {
  if (Platform.OS === "web") return;
  const other = () => void fallback().catch(() => {});
  if (Platform.OS !== "android" || !effect) other();
  // Older Androids lack some effects.
  else void Haptics.performAndroidHapticsAsync(effect).catch(other);
}

/** Any press that opens or starts something. The lightest. */
export const tapFeedback = () => play(A.Virtual_Key, () => Haptics.impactAsync(I.Light));
/** A choice changed: a switch, a tab, a tick, a day. */
export const selectionFeedback = () => play(A.Clock_Tick, () => Haptics.selectionAsync());
/** Held long enough: a menu opens, or a row is picked up. */
export const holdFeedback = () => play(A.Long_Press, () => Haptics.impactAsync(I.Medium));
/** Something is finished or saved, paired with a visible change. */
export const successFeedback = () => play(A.Confirm, () => Haptics.notificationAsync(N.Success));
/** A question to read before answering. */
export const warningFeedback = () => play(null, () => Haptics.notificationAsync(N.Warning));
/** It did not work. */
export const errorFeedback = () => play(A.Reject, () => Haptics.notificationAsync(N.Error));
/** Something is gone: one heavy knock. */
export const removeFeedback = () => play(null, () => Haptics.impactAsync(I.Heavy));
