import { useState } from "react";
import { usePreventRemove } from "expo-router";
import { usePopup } from "./popup";

/**
 * Asks before a changed form is closed, whichever way it is closed: the Close
 * button, Android Back, a swipe or the browser. Call the returned function to
 * close after a save or delete, when there is nothing left to lose.
 */
export function useLeaveGuard(dirty: boolean, noun: string) {
  const [released, setReleased] = useState(false);
  const { confirm } = usePopup();
  const release = usePreventRemove(dirty && !released, ({ repeat }) => {
    void confirm({
      id: "leave-editor",
      tone: "warning",
      icon: "warning",
      title: "Discard these changes?",
      description: "This " + noun + " has changes that are not saved yet.",
      confirmLabel: "Discard changes",
      cancelLabel: "Keep editing",
      destructive: true,
      onConfirm: () => {
        setReleased(true);
        repeat();
      },
    });
  });
  return (go: () => void) => {
    setReleased(true);
    release();
    go();
  };
}
