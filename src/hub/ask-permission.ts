import { Linking } from "react-native";

type Answer = { granted: boolean; canAskAgain: boolean };

/** Nobody reads and answers a question faster than this, in milliseconds. */
const quickestAnswer = 700;

/**
 * Shows the system's question, or opens the app's settings when it no longer
 * appears. True once access is there.
 *
 * Android reports a question closed with Back exactly like one refused for
 * good: `canAskAgain` is false for both, and stays false afterwards. So never
 * skip the question because of it. Ask, and treat a refusal as final only when
 * it comes back before anyone could have answered.
 */
export async function askPermission(request: () => Promise<Answer>) {
  const asked = Date.now();
  const { granted, canAskAgain } = await request();
  if (!granted && !canAskAgain && Date.now() - asked < quickestAnswer)
    await Linking.openSettings();
  return granted;
}
