import React, { memo, useRef, useState } from "react";
import {
  View,
  Platform,
  type GestureResponderEvent,
  useWindowDimensions,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { Btn, useColors } from "../hub/ui";
import { Touch } from "../hub/motion";
import { Icon } from "../hub/icons";
import { PaperAction } from "./paper";
import { newId } from "./actions";
import type { Drawing, Stroke } from "./media";

const inkColors = {
  graphite: "#1E2636",
  ocean: "#015FB2",
  berry: "#B22253",
  eraser: "#FFFFFF",
};
type Ink = Stroke["ink"];
const Line = memo(function Line({ line }: { line: Stroke }) {
  const [first, ...rest] = line.points;
  return (
    <Path
      d={
        "M" +
        first.join(",") +
        " " +
        (rest.length ? "L" + rest.map((p) => p.join(",")).join(" ") : "l0.1,0")
      }
      fill="none"
      stroke={inkColors[line.ink]}
      strokeWidth={line.ink === "eraser" ? 32 : 5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
});

export function Sketch({ lines }: { lines: Stroke[] }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 600 440" pointerEvents="none">
      {lines.map((line, i) => (
        <Line key={i} line={line} />
      ))}
    </Svg>
  );
}

export function Canvas({
  drawing,
  save,
}: {
  drawing?: Drawing;
  save: (item: Drawing) => void;
}) {
  const c = useColors();
  const { height } = useWindowDimensions();
  const [ink, setInk] = useState<Ink>("graphite");
  const [lines, setLines] = useState(drawing?.strokes ?? []);
  const [redo, setRedo] = useState<Stroke[]>([]);
  const width = useRef(0);
  const active = useRef<Stroke | null>(null);
  const [preview, setPreview] = useState<Stroke | null>(null);
  function draw(event: GestureResponderEvent, start = false) {
    if (!width.current) return;
    const { locationX, locationY } = event.nativeEvent;
    const coord = (x: number, max: number) =>
      Math.max(0, Math.min(max, Math.round((x * 600) / width.current)));
    const point: [number, number] = [
      coord(locationX, 600),
      coord(locationY, 440),
    ];
    if (start) active.current = { ink, points: [] };
    const line = active.current;
    if (!line) return;
    const last = line.points.at(-1);
    if (last && Math.hypot(last[0] - point[0], last[1] - point[1]) < 2) return;
    active.current = { ink: line.ink, points: [...line.points, point] };
    setPreview(active.current);
  }
  function finish() {
    const line = active.current;
    if (line) {
      setLines((old) => [...old, line]);
      setRedo([]);
    }
    active.current = null;
    setPreview(null);
  }
  const webTouch = Platform.OS === "web" ? { touchAction: "none" } : {};
  return (
    <>
      <View
        style={{
          width: "100%",
          maxWidth: Math.max(220, ((height - 285) * 600) / 440),
          aspectRatio: 600 / 440,
          alignSelf: "center",
          overflow: "hidden",
          borderRadius: 16,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: "#FFFFFF",
        }}
      >
        <View
          accessibilityLabel="Drawing canvas"
          testID="drawing-canvas"
          style={{ flex: 1, ...webTouch }}
          onLayout={(e) => {
            width.current = e.nativeEvent.layout.width;
          }}
          onStartShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(event) => draw(event, true)}
          onResponderMove={(event) => draw(event)}
          onResponderRelease={finish}
          onResponderTerminate={finish}
        >
          <Sketch lines={preview ? [...lines, preview] : lines} />
        </View>
      </View>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "center",
        }}
      >
        {(["graphite", "ocean", "berry"] as const).map((color) => (
          <Touch
            key={color}
            accessibilityRole="button"
            tooltip
            accessibilityLabel={color + " ink"}
            accessibilityState={{ selected: ink === color }}
            onPress={() => setInk(color)}
            style={{
              width: 44,
              height: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: 28,
                height: 28,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 14,
                backgroundColor: inkColors[color],
                borderWidth: 1,
                borderColor: c.border,
              }}
            >
              {ink === color && <Icon name="check" color="#FFFFFF" size={16} />}
            </View>
          </Touch>
        ))}
        <PaperAction
          icon="eraser"
          label="Eraser"
          selected={ink === "eraser"}
          onPress={() => setInk(ink === "eraser" ? "graphite" : "eraser")}
        />
        <Btn
          quiet
          iconOnly
          title="Undo stroke"
          icon="undo"
          disabled={!lines.length}
          onPress={() => {
            setRedo([...redo, lines[lines.length - 1]]);
            setLines(lines.slice(0, -1));
          }}
        />
        <Btn
          quiet
          iconOnly
          title="Redo stroke"
          icon="redo"
          disabled={!redo.length}
          onPress={() => {
            setLines([...lines, redo[redo.length - 1]]);
            setRedo(redo.slice(0, -1));
          }}
        />
      </View>
      <Btn
        primary
        pill
        title="Save drawing"
        icon="check"
        disabled={!lines.some((l) => l.ink !== "eraser")}
        onPress={() =>
          save({ kind: "drawing", id: drawing?.id ?? newId(), strokes: lines })
        }
      />
    </>
  );
}
