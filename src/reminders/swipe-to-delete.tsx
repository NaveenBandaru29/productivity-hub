import React, { useRef, useState } from "react";
import { Platform, Text } from "react-native";
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import { Icon } from "../hub/icons";
import { removeFeedback } from "../hub/haptics";
import { showToast } from "../hub/toast-store";
import { Touch } from "../hub/motion";
import { run, useColors } from "../hub/ui";
import { fonts } from "../hub/design";
import { remove, restore } from "./actions";
import type { Item } from "./model";

export function SwipeToDelete({
  item,
  children,
}: {
  item: Item;
  children: React.ReactNode;
}) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const label =
    item.series.rule.kind === "once" ? "Delete reminder" : "Delete occurrence";
  const startX = useRef<number | null>(null);
  const row = (
    <Swipeable
      rightThreshold={38}
      overshootRight={false}
      enableTrackpadTwoFingerGesture
      onSwipeableWillOpen={() => setOpen(true)}
      onSwipeableWillClose={() => setOpen(false)}
      childrenContainerStyle={{ backgroundColor: c.surface }}
      renderRightActions={() => (
        <Touch
          accessibilityRole="button"
          accessibilityLabel={label + ": " + item.details.title}
          disabled={!open}
          accessible={open}
          aria-hidden={!open}
          importantForAccessibility={open ? "yes" : "no-hide-descendants"}
          onPress={() => {
            // Deleting unmounts this row. A closing animation can outlive its gesture handler.
            run(async () => {
              await remove(item, "one");
              removeFeedback();
              showToast(
                item.series.rule.kind === "once"
                  ? "Reminder deleted"
                  : "This occurrence was deleted",
                { label: "Undo", onPress: () => restore(item) },
              );
            });
          }}
          style={{
            width: 80,
            minHeight: 48,
            gap: 3,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 10,
            backgroundColor: c.danger,
          }}
        >
          <Icon name="delete" size={20} color={c.surface} />
          <Text style={{ fontFamily: fonts.semibold, color: c.surface }}>
            Delete
          </Text>
        </Touch>
      )}
    >
      {children}
    </Swipeable>
  );
  if (Platform.OS !== "web") return row;
  // Browsers can dispatch a click to the translated row on mouse release.
  // Leave keyboard activation and the next tap on the delete action alone.
  return (
    <div
      onPointerDownCapture={(event) => {
        startX.current = event.clientX;
      }}
      onClickCapture={(event) => {
        const x = startX.current;
        startX.current = null;
        if (
          event.detail !== 0 &&
          x !== null &&
          Math.abs(event.clientX - x) > 10
        ) {
          event.stopPropagation();
        }
      }}
    >
      {row}
    </div>
  );
}
