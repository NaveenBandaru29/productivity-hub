import React, { useEffect, useId } from "react";
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from "react-native-svg";
import { tone } from "./accent";
import { glow, hues, type Hue } from "./design";
import { fill as fillSpring, useQuietMotion } from "./motion";
import { scenePaint, type ScenePaint } from "./scene-paint";
import { Land, Sea } from "./scene-parts";

/**
 * What each tool is for, as one object large enough to know at tile size. The
 * object wears the tool's own colour, the same as its icon in Insights. Behind
 * it, the room is in the accent's.
 */
const toolHues = {
  reminders: "blue",
  calendar: "violet",
  todo: "green",
  pomodoro: "coral",
  wellbeing: "teal",
  water: "sky",
  steps: "olive",
  expenses: "amber",
  notes: "rose",
} as const satisfies Record<string, Hue>;
export type ToolName = keyof typeof toolHues;
export const isTool = (name: string): name is ToolName => Object.hasOwn(toolHues, name);

/** What the objects that measure something show on a tile. */
export const posed: Partial<Record<string, number>> = { water: 0.62, calendar: 3, steps: 0.6 };

/** A poster's own colours: the tool's hue, laid on flat. */
export function toolField(tool: ToolName, dark: boolean) {
  const hue = hues[toolHues[tool]][0];
  return {
    field: dark ? tone(hue, 0.28, 0.06) : tone(hue, 0.885, 0.058),
    ink: dark ? tone(hue, 0.96, 0.018) : tone(hue, 0.26, 0.06),
    soft: dark ? tone(hue, 0.84, 0.045) : tone(hue, 0.39, 0.06),
    paint: scenePaint(hue, dark, 12),
  };
}

function objectPaint(tool: ToolName, p: ScenePaint) {
  const hue = hues[toolHues[tool]][0];
  return {
    base: tone(hue, 0.64, 0.14),
    shade: tone(hue, 0.53, 0.13),
    light: tone(hue, 0.84, 0.07),
    pale: tone(hue, 0.97, 0.014),
    // Dark parts and loose strokes still have to stand out from a dark ground.
    ink: p.deep ? tone(hue, 0.45, 0.085) : tone(hue, 0.32, 0.07),
    line: p.deep ? tone(hue, 0.6, 0.09) : p.near,
    faint: p.deep ? tone(hue, 0.47, 0.075) : p.mid,
  };
}
type Inks = ReturnType<typeof objectPaint>;
type Art = (o: { h: Inks; progress: number | null }) => React.ReactNode;

const stroke = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
const tick = (x: number, y: number, r: number, color: string) => (
  <Path
    d={`M${x - r * 0.5} ${y} l${r * 0.36} ${r * 0.38} l${r * 0.66} -${r * 0.76}`}
    stroke={color}
    strokeWidth={r * 0.3}
    {...stroke}
  />
);

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

/** The glass fills to the share of the day's goal that is drunk. */
function Glass({ h, share }: { h: Inks; share: number }) {
  const quiet = useQuietMotion();
  const id = "glass" + useId().replace(/[^a-z0-9]/gi, "");
  const to = 132 - 80 * Math.min(1, Math.max(0, share));
  const top = useSharedValue(to);
  useEffect(() => {
    top.set(quiet ? to : withDelay(120, withSpring(to, { ...fillSpring, duration: 900 })));
  }, [quiet, to, top]);
  const body = useAnimatedProps(() => ({ y: top.get() }));
  const surface = useAnimatedProps(() => ({ cy: top.get() }));
  return (
    <>
      <Defs>
        <ClipPath id={id}>
          <Path d="M84 38 H156 L149 131 Q148 138 141 138 H99 Q92 138 91 131Z" />
        </ClipPath>
      </Defs>
      <Path d="M78 32 H162 L154 135 Q153 144 144 144 H96 Q87 144 86 135Z" fill={h.pale} opacity={0.9} />
      <Path d="M124 132 L146 12 H166" stroke={h.ink} strokeWidth={6} {...stroke} />
      <G clipPath={`url(#${id})`}>
        <AnimatedRect x={78} width={84} height={120} fill={h.base} opacity={0.88} animatedProps={body} />
        <AnimatedEllipse cx={120} rx={38} ry={5} fill={h.light} animatedProps={surface} />
      </G>
      <Path d="M97 48 L102 122" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={6} {...stroke} />
      <Path d="M54 62 C46 76 41 82 41 91 a13 13 0 0 0 26 0 C67 82 62 76 54 62Z" fill={h.base} />
      <Path d="M186 92 C181 101 178 105 178 110 a8 8 0 0 0 16 0 C194 105 191 101 186 92Z" fill={h.shade} />
    </>
  );
}

const objects: Record<ToolName, Art> = {
  // A bell, ringing.
  reminders: ({ h }) => (
    <>
      <Path d="M58 56 Q44 78 54 102 M182 56 Q196 78 186 102" stroke={h.line} strokeWidth={5} {...stroke} />
      <Path d="M42 44 Q20 78 36 114 M198 44 Q220 78 204 114" stroke={h.faint} strokeWidth={5} {...stroke} />
      <Circle cx={120} cy={133} r={12} fill={h.ink} />
      <Circle cx={120} cy={26} r={8} fill={h.shade} />
      <Path d="M120 28 C90 28 82 52 82 78 C82 102 76 112 66 122 H174 C164 112 158 102 158 78 C158 52 150 28 120 28Z" fill={h.base} />
      <Path d="M120 28 C150 28 158 52 158 78 C158 102 164 112 174 122 H142 C146 90 144 48 120 28Z" fill={h.shade} />
      <Path d="M98 56 C94 66 94 76 94 88" stroke={h.light} strokeWidth={6} {...stroke} />
      <Rect x={60} y={118} width={120} height={12} rx={6} fill={h.ink} />
      <Circle cx={154} cy={42} r={15} fill={h.pale} />
      <Circle cx={154} cy={42} r={11} fill={glow.sun} />
    </>
  ),
  // A month, with today marked in its own column.
  calendar: ({ h, progress }) => (
    <>
      <Rect x={62} y={30} width={116} height={112} rx={13} fill={h.ink} transform="rotate(7 120 90)" />
      <Rect x={60} y={28} width={120} height={116} rx={13} fill={h.pale} />
      <Path d="M60 60 V41 Q60 28 73 28 H167 Q180 28 180 41 V60Z" fill={h.base} />
      {[88, 152].map((x) => (
        <Rect key={x} x={x - 4} y={17} width={8} height={24} rx={4} fill={h.ink} />
      ))}
      {[0, 1, 2, 3].flatMap((row) =>
        [0, 1, 2, 3, 4, 5, 6].map((day) => {
          const today = row === 2 && day === progress;
          const x = 68 + day * 15.2;
          const y = 69 + row * 18;
          return today ? (
            <Rect key={row + "/" + day} x={x - 3} y={y - 3} width={18} height={18} rx={5} fill={glow.sun} />
          ) : (
            <Rect key={row + "/" + day} x={x} y={y} width={12} height={12} rx={3.5} fill={row < 2 || (row === 2 && day < (progress ?? 0)) ? h.base : h.light} opacity={row < 2 ? 0.55 : 1} />
          );
        }),
      )}
    </>
  ),
  // A clipboard with the list half ticked.
  todo: ({ h }) => (
    <>
      <Rect x={66} y={22} width={108} height={122} rx={14} fill={h.shade} />
      <Rect x={75} y={34} width={90} height={101} rx={7} fill={h.pale} />
      <Rect x={96} y={13} width={48} height={24} rx={8} fill={h.ink} />
      {[56, 82, 108].map((y, i) => (
        <G key={y}>
          <Rect x={83} y={y - 9} width={18} height={18} rx={5} fill={i < 2 ? h.base : h.light} />
          {i < 2 && tick(92, y, 11, h.pale)}
          <Rect x={109} y={y - 4} width={[46, 36, 42][i]} height={8} rx={4} fill={i < 2 ? h.light : h.shade} />
        </G>
      ))}
      <Circle cx={176} cy={118} r={25} fill={h.pale} />
      <Circle cx={176} cy={118} r={21} fill={h.base} />
      {tick(176, 118, 20, h.pale)}
    </>
  ),
  // The tomato timer the method is named after, wound to 25 minutes.
  pomodoro: ({ h }) => {
    const leaf = tone(hues.green[0], 0.5, 0.11);
    return (
      <>
        <Path d="M120 48 C152 28 190 48 190 88 C190 124 158 145 120 145 C82 145 50 124 50 88 C50 48 88 28 120 48Z" fill={h.base} />
        <Path d="M150 37 C174 40 190 58 190 88 C190 124 158 145 120 145 C166 130 180 76 150 37Z" fill={h.shade} />
        <Path d="M66 74 C70 62 76 56 86 53" stroke={h.light} strokeWidth={7} {...stroke} />
        <Path d="M120 54 C108 54 94 50 84 38 C96 36 106 36 112 40 C108 32 108 22 112 12 L124 10 C122 22 124 32 128 40 C136 34 146 34 156 36 C148 50 134 54 120 54Z" fill={leaf} />
        <Circle cx={120} cy={98} r={35} fill={h.pale} />
        <Path d="M120 98 V70 A28 28 0 0 1 134 122.2Z" fill={h.base} />
        {Array.from({ length: 12 }, (_, i) => (
          <Rect key={i} x={118.8} y={66} width={2.4} height={i % 3 ? 4 : 7} rx={1.2} fill={h.ink} transform={`rotate(${i * 30} 120 98)`} />
        ))}
        <Path d="M120 98 L132 118.8" stroke={h.ink} strokeWidth={4} {...stroke} />
        <Circle cx={120} cy={98} r={4.5} fill={h.ink} />
      </>
    );
  },
  // A phone put down, with something growing beside it.
  wellbeing: ({ h }) => (
    <>
      <Rect x={72} y={16} width={74} height={128} rx={15} fill={h.ink} />
      <Rect x={78} y={23} width={62} height={114} rx={10} fill={h.pale} />
      <Circle cx={109} cy={59} r={19} stroke={h.light} strokeWidth={9} fill="none" />
      <Path d="M109 40 A19 19 0 0 1 119 75.2" stroke={h.base} strokeWidth={9} {...stroke} />
      {[20, 32, 14, 24].map((tall, i) => (
        <Rect key={i} x={87 + i * 12} y={127 - tall} width={8} height={tall} rx={3} fill={i === 1 ? h.base : h.light} />
      ))}
      <Path d="M166 148 C164 118 168 92 180 66" stroke={h.line} strokeWidth={5} {...stroke} />
      <Path d="M180 70 C168 54 170 34 188 18 C202 38 198 58 180 70Z" fill={h.base} />
      <Path d="M170 104 C172 84 186 74 208 76 C206 96 192 108 170 104Z" fill={h.shade} />
      <Path d="M166 126 C164 110 154 100 136 100 C136 118 148 128 166 126Z" fill={h.base} />
    </>
  ),
  water: ({ h, progress }) => <Glass h={h} share={progress ?? 0} />,
  // A running shoe, with a stride lit for each fifth of the goal.
  steps: ({ h, progress }) => (
    <>
      {progress !== null &&
        [[66, 50], [92, 34], [122, 28], [152, 34], [178, 50]].map(([x, y], i) => (
          <Circle key={x} cx={x} cy={y} r={7} fill={progress >= (i + 1) / 5 ? glow.sun : h.faint} />
        ))}
      <Path d="M10 92 H34 M2 110 H32 M14 128 H34" stroke={h.line} strokeWidth={5} {...stroke} />
      <Path d="M48 128 V76 C48 66 60 66 65 74 C74 88 88 86 97 72 L108 60 C120 82 142 96 172 101 C190 104 198 114 198 128Z" fill={h.base} />
      <Path d="M48 128 V76 C48 66 60 66 65 74 C69 80 73 83 78 83 V128Z" fill={h.shade} />
      <Path d="M168 100 C190 104 198 114 198 128 H158 C155 114 158 105 168 100Z" fill={h.light} />
      <Path d="M100 82 L112 70 M113 94 L125 81 M128 103 L139 90" stroke={h.pale} strokeWidth={5.5} {...stroke} />
      <Path d="M90 124 L106 102 M106 124 L121 108" stroke={h.pale} strokeWidth={6} {...stroke} />
      <Path d="M44 126 H200 Q206 126 206 133 Q206 145 192 145 H56 Q42 145 42 133 Q42 126 44 126Z" fill={h.pale} />
      <Path d="M44 137 H205 Q202 145 192 145 H56 Q46 145 44 137Z" fill={h.ink} />
    </>
  ),
  // A wallet with a note showing, and coins beside it.
  expenses: ({ h }) => {
    const note = tone(hues.green[0], 0.72, 0.1);
    return (
      <>
        <G transform="rotate(-7 128 50)">
          <Rect x={84} y={20} width={92} height={60} rx={6} fill={note} />
          <Circle cx={130} cy={41} r={12} fill={tone(hues.green[0], 0.92, 0.04)} />
        </G>
        <Rect x={68} y={50} width={128} height={94} rx={15} fill={h.shade} />
        <Path d="M68 72 V65 Q68 50 83 50 H181 Q196 50 196 65 V72Z" fill={h.ink} />
        <Path d="M78 132 H186" stroke={h.light} strokeWidth={2.5} strokeDasharray="6 6" {...stroke} />
        <Path d="M152 88 H196 a8 8 0 0 1 8 8 V108 a8 8 0 0 1 -8 8 H152 a14 14 0 0 1 0 -28Z" fill={h.ink} />
        <Circle cx={156} cy={102} r={6} fill={h.pale} />
        {[138, 128, 118, 108].map((y, i) => (
          <G key={y}>
            <Path d={`M32 ${y - 5} V${y + 1} A24 7 0 0 0 80 ${y + 1} V${y - 5}Z`} fill={tone(glow.sun, 0.68, 0.13)} />
            <Ellipse cx={56} cy={y - 5} rx={24} ry={7} fill={i === 3 ? glow.halo : glow.sun} />
          </G>
        ))}
      </>
    );
  },
  // A notebook mid-sentence, with the pencil still on the page.
  notes: ({ h }) => (
    <>
      <G transform="rotate(-9 110 90)">
        <Rect x={58} y={22} width={104} height={122} rx={10} fill={h.shade} />
        <Rect x={72} y={27} width={86} height={112} rx={6} fill={h.pale} />
        {[40, 60, 80, 100, 120].map((y) => (
          <Rect key={y} x={52} y={y} width={26} height={6} rx={3} fill={h.ink} />
        ))}
        <Path d="M90 46 H146 M90 64 H138" stroke={h.light} strokeWidth={6} {...stroke} />
        <Path d="M90 90 c6 -12 12 -12 10 0 c-1 8 6 6 10 -2 c5 -10 12 -8 9 2 c-1 7 8 4 14 -2" stroke={h.base} strokeWidth={5} {...stroke} />
      </G>
      <G transform="translate(136 86) rotate(38)">
        <Rect x={-9} y={-94} width={18} height={12} rx={5} fill={h.light} />
        <Rect x={-9} y={-86} width={18} height={7} fill={h.ink} />
        <Rect x={-9} y={-79} width={18} height={59} fill={glow.sun} />
        <Rect x={2} y={-79} width={7} height={59} fill={tone(glow.sun, 0.7, 0.13)} />
        <Path d="M-9 -20 H9 L0 2Z" fill={h.pale} />
        <Path d="M-3.4 -6 H3.4 L0 2Z" fill={h.ink} />
      </G>
    </>
  ),
};

export function ToolObject({
  tool,
  paint,
  progress,
}: {
  tool: ToolName;
  paint: ScenePaint;
  progress: number | null;
}) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 240 150">
      <Ellipse cx={120} cy={145} rx={88} ry={5} fill={paint.near} opacity={0.45} />
      {objects[tool]({ h: objectPaint(tool, paint), progress })}
    </Svg>
  );
}

type Place = (o: { paint: ScenePaint; moving: boolean }) => {
  far: React.ReactNode;
  mid: React.ReactNode;
  near: React.ReactNode;
};
const table = (p: ScenePaint, y = 116) => <Land paths={[[`M0 ${y} H400 V168 H0Z`, p.mid]]} />;
const edge = (p: ScenePaint) => <Land paths={[["M0 144 H400 V168 H0Z", p.near]]} />;

/** The room or ground each object stands in. */
export const settings: Record<ToolName, Place> = {
  // Sound spreading along the wall.
  reminders: ({ paint: p }) => ({
    far: <Land paths={[["M0 168 V96 Q50 60 100 96 T200 96 T300 96 T400 96 V168Z", p.far]]} />,
    mid: table(p),
    near: edge(p),
  }),
  // Days stacked like blocks.
  calendar: ({ paint: p }) => ({
    far: <Land paths={[["M0 168 V96 H57 V78 H114 V104 H171 V70 H228 V90 H285 V58 H342 V82 H400 V168Z", p.far]]} />,
    mid: table(p),
    near: edge(p),
  }),
  // Ruled lines.
  todo: ({ paint: p }) => ({
    far: <Land paths={[["M0 60 H400 V66 H0Z M0 82 H400 V88 H0Z M0 104 H400 V110 H0Z", p.far]]} />,
    mid: table(p, 126),
    near: edge(p),
  }),
  // A checked kitchen cloth.
  pomodoro: ({ paint: p }) => ({
    far: <Land paths={[["M0 92 H400 V168 H0Z", p.far]]} />,
    mid: (
      <Land
        paths={[
          ["M0 112 H400 V168 H0Z", p.horizon],
          [Array.from({ length: 10 }, (_, i) => `M${i * 40} ${i % 2 ? 128 : 112} h40 v16 h-40Z`).join(" "), p.mid],
        ]}
      />
    ),
    near: edge(p),
  }),
  // Soft open ground, away from the desk.
  wellbeing: ({ paint: p }) => ({
    far: <Land paths={[["M0 98 C90 40 210 50 280 84 S370 100 400 92 V168 H0Z", p.far]]} />,
    mid: <Land paths={[["M0 124 C110 96 290 100 400 122 V168 H0Z", p.mid]]} />,
    near: <Land paths={[["M0 146 C120 134 280 136 400 146 V168 H0Z", p.near]]} />,
  }),
  water: ({ paint: p, moving }) => ({
    far: <Sea y={146} h={9} fill={p.far} seconds={30} moving={moving} />,
    mid: <Sea y={184} h={8} fill={p.mid} seconds={22} moving={moving} />,
    near: <Sea y={224} h={6} fill={p.near} seconds={14} moving={moving} />,
  }),
  // Lanes of a running track.
  steps: ({ paint: p }) => ({
    far: <Land paths={[["M0 104 L60 84 L130 100 L230 72 L320 96 L400 80 V168 H0Z", p.far]]} />,
    mid: (
      <Land
        paths={[
          ["M0 110 H400 V168 H0Z", p.mid],
          ["M0 119 H400 V121 H0Z M0 131 H400 V134 H0Z", p.horizon],
        ]}
      />
    ),
    near: edge(p),
  }),
  // Bars rising month on month.
  expenses: ({ paint: p }) => ({
    far: (
      <Land
        paths={[
          [[100, 86, 92, 70, 78, 54, 40].map((y, i) => `M${12 + i * 56} 168 V${y} q0 -6 6 -6 h28 q6 0 6 6 V168Z`).join(" "), p.far],
        ]}
      />
    ),
    mid: table(p),
    near: edge(p),
  }),
  // Loose sheets on a desk.
  notes: ({ paint: p }) => ({
    far: <Land paths={[["M-10 168 L20 66 L130 88 L108 168Z M150 168 L172 82 L260 74 L272 168Z M300 168 L330 60 L420 84 V168Z", p.far]]} />,
    mid: table(p),
    near: edge(p),
  }),
};
