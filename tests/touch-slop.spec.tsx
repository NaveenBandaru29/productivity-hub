import { touchSlop } from "../src/hub/motion";

test("a small control answers in a 48-unit area, and a full-size one keeps its own", () => {
  expect(touchSlop(48, 60)).toBeUndefined();
  expect(Object.values(touchSlop(44, 44) ?? {})).toEqual([2, 2, 2, 2]);
  // Capped, so neighbours in a tight row do not swallow each other's taps.
  expect(Math.max(...(Object.values(touchSlop(10, 10) ?? {}) as number[]))).toBe(8);
});
