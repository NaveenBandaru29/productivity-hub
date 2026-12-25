import React from "react";
import { act, render } from "@testing-library/react-native";
import { Reservoir } from "../src/water/reservoir";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const all = (node: unknown): string =>
  typeof node === "string"
    ? node
    : Array.isArray(node)
      ? node.map(all).join("")
      : all((node as { children?: unknown[] } | null)?.children ?? []);
async function show(ml: number, goal: number | null, unit: "mL" | "L" = "mL") {
  const view = await render(
    <Reservoir ml={ml} goal={goal} unit={unit} onEdit={() => {}} />,
  );
  const first = all(view.toJSON());
  await act(async () => jest.advanceTimersByTime(3000));
  const text = all(view.toJSON());
  const label =
    view.queryByRole("progressbar")?.props.accessibilityLabel ?? null;
  await view.unmount();
  return { first, text, label };
}

test("today's amount turns to litres above 1000 mL, with every digit kept", async () => {
  for (const [ml, text] of [
    [0, "0 mL"],
    [999, "999 mL"],
    [1000, "1000 mL"],
    [1001, "1.001 L"],
    [1250, "1.25 L"],
    [2000, "2 L"],
    [999909, "999.909 L"],
  ] as const)
    expect((await show(ml, null)).text).toContain(text + "Logged today");
  expect((await show(750, null, "L")).text).toContain("0.75 LLogged today");
});

test("the goal follows the same rule and the screen reader hears the same units", async () => {
  const some = await show(750, 2000);
  expect(some.text).toContain("750 mL1.25 L to go of 2 L");
  expect(some.label).toBe("750 mL of 2 L goal, 38%");
  expect((await show(1250, 2000)).text).toContain("1.25 L750 mL to go of 2 L");
  expect((await show(250, 1000)).text).toContain("250 mL750 mL to go of 1000 mL");
});

test("the unit is settled before the count starts", async () => {
  expect((await show(1250, null)).first).toContain("0.00 LLogged today");
  expect((await show(1000, null)).first).toContain(" mLLogged today");
});
