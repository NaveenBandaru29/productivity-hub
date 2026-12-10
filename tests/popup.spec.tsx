import React from "react";
import {
  act,
  fireEvent,
  render,
  waitFor,
} from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PopupHost } from "../src/hub/popup";
import {
  confirmPopup,
  notifyPopup,
  openPopup,
  usePopupStore,
} from "../src/hub/popup-store";

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

async function renderHost() {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <PopupHost animate={false} />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  usePopupStore.setState({
    current: null,
    queue: [],
    busy: false,
    error: null,
  });
});

test("explains the action and resolves true after the confirm action", async () => {
  const onConfirm = jest.fn();
  openPopup({
    tone: "danger",
    title: "Delete this note?",
    description: "This cannot be undone.",
    details: [{ label: "Note", value: "Groceries" }],
    confirmLabel: "Delete note",
    cancelLabel: "Keep note",
    destructive: true,
    onConfirm,
  });
  const view = await renderHost();

  expect(view.getByText("Delete this note?")).toBeTruthy();
  expect(view.getByText("Groceries")).toBeTruthy();
  fireEvent.press(view.getByText("Delete note"));

  await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(usePopupStore.getState().current).toBeNull());
});

test("cancel resolves false and leaves the action alone", async () => {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  const answer = confirmPopup({
    title: "Discard these changes?",
    confirmLabel: "Discard",
    onConfirm,
    onCancel,
  });
  const view = await renderHost();

  fireEvent.press(view.getByText("Cancel"));

  await expect(answer).resolves.toBe(false);
  expect(onConfirm).not.toHaveBeenCalled();
  expect(onCancel).toHaveBeenCalled();
});

test("an async action shows busy and cannot be submitted twice", async () => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const onConfirm = jest.fn(() => gate);
  openPopup({ title: "Saving reminder", confirmLabel: "Save", onConfirm });
  const view = await renderHost();

  fireEvent.press(view.getByText("Save"));
  await waitFor(() => expect(usePopupStore.getState().busy).toBe(true));
  fireEvent.press(view.getByText("Save"));
  expect(onConfirm).toHaveBeenCalledTimes(1);

  await act(async () => {
    release();
  });
  await waitFor(() => expect(usePopupStore.getState().current).toBeNull());
});

test("a failed action stays open and reports the error inline", async () => {
  const onConfirm = jest.fn().mockRejectedValue(new Error("No network"));
  openPopup({ title: "Restore backup?", confirmLabel: "Restore", onConfirm });
  const view = await renderHost();

  fireEvent.press(view.getByText("Restore"));

  await waitFor(() => expect(view.getByText("No network")).toBeTruthy());
  expect(usePopupStore.getState().current?.title).toBe("Restore backup?");
  expect(usePopupStore.getState().busy).toBe(false);
});

test("a notification has one Done action and closes when it is pressed", async () => {
  notifyPopup({ title: "Backup exported", description: "The file is ready." });
  const view = await renderHost();

  expect(view.queryByText("Cancel")).toBeNull();
  fireEvent.press(view.getByText("Done"));

  await waitFor(() => expect(usePopupStore.getState().current).toBeNull());
});
