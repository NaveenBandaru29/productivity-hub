import React from "react";
import { AccessibilityInfo } from "react-native";
import { act, render } from "@testing-library/react-native";
import { CountText, hiddenLead } from "../src/hub/count-text";
import { MotionProvider } from "../src/hub/motion";
import { formatMoney } from "../src/expenses/money";
import { countingVolume, volume } from "../src/water/hydration";

const rupees = (minor: number) =>
  formatMoney(minor, { currency: "INR", grouping: "indian" });
const drawn = (node: { children: unknown[] }) =>
  node.children.filter((x) => typeof x === "string").join("");

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});
async function wait(ms: number) {
  for (let i = 0; i < ms; i += 50)
    await act(async () => jest.advanceTimersByTime(50));
}

test("counts from 0 and ends on the exact value, larger or negative", async () => {
  for (const value of [123456789, -98765, 1]) {
    const view = await render(
      <CountText testID="n" value={value} format={rupees} />,
    );
    expect(drawn(view.getByTestId("n"))).toBe(rupees(0));
    // Only the final value is read out, however far the count has got.
    expect(view.getByTestId("n").props.accessibilityLabel).toBe(rupees(value));
    await wait(2000);
    expect(drawn(view.getByTestId("n"))).toBe(rupees(value));
    expect(view.getByTestId("n").props.accessibilityLabel).toBeUndefined();
    await view.unmount();
  }
});

test("a change moves on from the old value and a re-render does not replay", async () => {
  const seen: number[] = [];
  const format = (n: number) => {
    seen.push(n);
    return String(n);
  };
  const view = await render(<CountText testID="n" value={1000} format={format} />);
  await wait(2000);
  seen.length = 0;
  await view.rerender(<CountText testID="n" value={1000} format={(n) => format(n)} />);
  await wait(2000);
  expect(new Set(seen)).toEqual(new Set([1000]));
  seen.length = 0;
  await view.rerender(<CountText testID="n" value={1400} format={format} />);
  await wait(2000);
  expect(Math.min(...seen)).toBe(1000);
  expect(new Set(seen).size).toBeGreaterThan(5);
  expect(drawn(view.getByTestId("n"))).toBe("1400");
});

test("reduced motion shows the final value at once", async () => {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
  const view = await render(
    <MotionProvider>
      <CountText testID="n" value={8000} />
    </MotionProvider>,
  );
  await act(async () => {});
  expect(drawn(view.getByTestId("n"))).toBe("8000");
});

test("digits keep their columns and litres keep their decimals", () => {
  expect(hiddenLead("₹999.00", "₹1,234.00")).toBe("1,");
  expect(hiddenLead("0", "8,000")).toBe("8,00");
  expect(hiddenLead("1,000", "990")).toBe("");
  expect([0, 700, 1000, 1350].map(countingVolume(1350, "L"))).toEqual([
    "0.00", "0.70", "1.00", "1.35",
  ]);
  for (const ml of [0, 5, 250, 2000, 99999])
    for (const unit of ["L", "mL"] as const)
      expect(countingVolume(ml, unit)(ml)).toBe(volume(ml, unit));
});
