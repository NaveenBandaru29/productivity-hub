import React from "react";
import { act, render, screen } from "@testing-library/react-native";
import { Keyboard, Platform, StyleSheet, Text } from "react-native";
import { makeMutable } from "react-native-reanimated";
import { KeyboardHeightProvider } from "../src/hub/keyboard-height";
import { KeyboardLift } from "../src/hub/keyboard-scroll";

const mockHeight = { current: null as unknown as ReturnType<typeof makeMutable<number>> };
jest.mock("react-native-reanimated", () => {
  const actual = jest.requireActual("react-native-reanimated");
  return {
    __esModule: true,
    ...actual,
    default: actual.default,
    useAnimatedKeyboard: () => ({ height: mockHeight.current }),
  };
});

const listeners = new Map<string, Set<(event: never) => void>>();
const send = (name: string) =>
  act(async () => {
    for (const listener of [...(listeners.get(name) ?? [])])
      listener({ endCoordinates: { screenX: 0, screenY: 534, width: 406, height: 370 } } as never);
  });
const wait = (ms: number) => act(() => new Promise<void>((done) => setTimeout(done, ms)));
const keyboard = async (height: number) => {
  await act(async () => mockHeight.current.set(height));
  await wait(50);
};
const padding = () => {
  let node = screen.getByText(/^bar/).parent;
  while (node) {
    const value =
      node.props.jestAnimatedStyle?.value?.paddingBottom ??
      StyleSheet.flatten(node.props.style)?.paddingBottom;
    if (value !== undefined) return value;
    node = node.parent;
  }
  return undefined;
};

beforeEach(() => {
  mockHeight.current = makeMutable(0);
  jest.replaceProperty(Platform, "OS", "android");
  listeners.clear();
  jest.spyOn(Keyboard, "addListener").mockImplementation(((name: string, listener: (event: never) => void) => {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name)!.add(listener);
    return { remove: () => listeners.get(name)!.delete(listener) };
  }) as never);
});
afterEach(() => {
  jest.restoreAllMocks();
});

const bar = () =>
  render(
    <KeyboardHeightProvider>
      <KeyboardLift rest={16}>{(open) => <Text>{open ? "bar, space handled" : "bar"}</Text>}</KeyboardLift>
    </KeyboardHeightProvider>,
  );

test("on Android a bar follows the keyboard, and its event never adds the height a second time", async () => {
  await bar();
  await wait(50);
  expect(padding()).toBe(16);
  expect(screen.getByText("bar, space handled")).toBeTruthy();
  await send("keyboardDidShow");
  expect(padding()).toBe(16);
  await keyboard(120);
  expect(padding()).toBe(120);
  await keyboard(386);
  expect(padding()).toBe(386);
  await keyboard(8);
  expect(padding()).toBe(16);
});

test("a keyboard that closes without an animation does not leave the bar lifted", async () => {
  await bar();
  await keyboard(386);
  expect(padding()).toBe(386);
  await send("keyboardDidHide");
  await wait(600);
  expect(padding()).toBe(16);
});
