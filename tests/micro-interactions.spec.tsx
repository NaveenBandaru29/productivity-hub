import React from "react";
import { Text } from "react-native";
import { render, fireEvent } from "@testing-library/react-native";
import { TooltipHost } from "../src/hub/tooltip";
import { Touch } from "../src/hub/motion";
import { Btn } from "../src/hub/ui";
import { TaskCheck } from "../src/reminders/check";

test("press feedback preserves handlers and a cancelled press never commits", async () => {
  const start = jest.fn(),
    end = jest.fn(),
    commit = jest.fn();
  const view = await render(
    <Touch
      accessibilityRole="button"
      onPressIn={start}
      onPressOut={end}
      onPress={commit}
    >
      <Text>Open</Text>
    </Touch>,
  );
  const control = view.getByRole("button");
  await fireEvent(control, "pressIn", {});
  await fireEvent(control, "pressOut", {});
  expect(start).toHaveBeenCalledTimes(1);
  expect(end).toHaveBeenCalledTimes(1);
  expect(commit).not.toHaveBeenCalled();
  await fireEvent.press(control);
  expect(commit).toHaveBeenCalledTimes(1);
});

test("a busy action rejects duplicate taps until its work finishes", async () => {
  const save = jest.fn();
  const view = await render(<Btn title="Apply" loading onPress={save} />);
  expect(view.getByRole("button", { busy: true })).toBeDisabled();
  await fireEvent.press(view.getByRole("button"));
  expect(save).not.toHaveBeenCalled();
  await view.rerender(<Btn title="Apply" onPress={save} />);
  await fireEvent.press(view.getByRole("button"));
  expect(save).toHaveBeenCalledTimes(1);
});

test("completion and undo expose their state without remounting the control", async () => {
  const toggle = jest.fn();
  const check = (checked: boolean) => (
    <TaskCheck label="Read" checked={checked} onPress={toggle} />
  );
  const view = await render(check(false));
  for (const checked of [false, true]) {
    await fireEvent.press(
      view.getByRole("checkbox", { name: "Read", checked }),
    );
    await view.rerender(check(!checked));
  }
  expect(
    view.getByRole("checkbox", { name: "Read", checked: false }),
  ).toBeTruthy();
  expect(toggle).toHaveBeenCalledTimes(2);
});

test("icon holds leave the action untouched and respect existing long presses", async () => {
  const tap = jest.fn(),
    menu = jest.fn();
  const view = await render(
    <TooltipHost>
      <Btn iconOnly title="Edit" icon="pen" onPress={tap} />
      <Touch
        accessibilityRole="button"
        accessibilityLabel="Menu"
        tooltip
        onLongPress={menu}
      >
        <Text>Menu</Text>
      </Touch>
    </TooltipHost>,
  );
  const edit = view.getByRole("button", { name: "Edit" });
  await fireEvent(edit, "longPress", {});
  expect(tap).not.toHaveBeenCalled();
  await fireEvent(view.getByRole("button", { name: "Menu" }), "longPress", {});
  expect(menu).toHaveBeenCalledTimes(1);
  await fireEvent.press(edit);
  expect(tap).toHaveBeenCalledTimes(1);
});
