import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Rect, Svg as Viewport } from "react-native-svg";
import type { Setting } from "./backup";
import { contrast, surfaceColors } from "./accent";
import { fonts, spacing, typography } from "./design";
import { Icon } from "./icons";
import { Reveal, Touch } from "./motion";
import { setSetting } from "./storage";
import { Btn, Field, Panel, Row, run, useColors } from "./ui";

type Appearance = Extract<Setting, { key: "appearance" }>;
const themes = { light: "Light", dark: "Dark", system: "System" } as const;
const swatches = [
  ["Forest", "#316C56"],
  ["Blue", "#31649B"],
  ["Indigo", "#5856D6"],
  ["Plum", "#85496A"],
  ["Terracotta", "#B75234"],
  ["Gold", "#E9B942"],
  ["Graphite", "#6E6E73"],
] as const;

function MiniScreen({ dark, accent }: { dark: boolean; accent: string }) {
  const c = surfaceColors(accent, dark);
  return (
    <>
      <Rect
        width="78"
        height="86"
        rx="9"
        fill={c.surface}
        stroke={c.border}
        strokeWidth="2"
      />
      <Rect x="31" y="5" width="16" height="2.5" rx="1.25" fill={c.border} />
      <Rect x="9" y="16" width="27" height="4" rx="2" fill={c.fg} />
      <Rect
        x="9"
        y="25"
        width="60"
        height="21"
        rx="5"
        fill={accent}
        opacity=".22"
      />
      <Circle cx="20" cy="35" r="5" fill={accent} />
      <Rect x="30" y="33" width="26" height="3" rx="1.5" fill={c.fg} />
      {[55, 66, 77].map((y) => (
        <React.Fragment key={y}>
          <Circle cx="12" cy={y} r="2.5" fill={accent} />
          <Rect
            x="20"
            y={y - 1.5}
            width={y === 66 ? 34 : 46}
            height="3"
            rx="1.5"
            fill={c.border}
          />
        </React.Fragment>
      ))}
    </>
  );
}

function ThemePreview({
  mode,
  accent,
}: {
  mode: Appearance["mode"];
  accent: string;
}) {
  return (
    <Svg aria-hidden width="100%" height={85} viewBox="-2 -2 82 90">
      <MiniScreen dark={mode === "dark"} accent={accent} />
      {mode === "system" && (
        <Viewport x={39} width={40} height={87} viewBox="39 0 40 87">
          <MiniScreen dark accent={accent} />
        </Viewport>
      )}
    </Svg>
  );
}

export function AppearancePanel({ appearance }: { appearance: Appearance }) {
  const c = useColors();
  const [editing, setEditing] = useState(false);
  const [custom, setCustom] = useState(appearance.accent);
  const current = appearance.accent.toUpperCase();
  const preset = swatches.find(([, hex]) => hex === current);
  function choose(accent: string) {
    return run(async () => {
      await setSetting({ ...appearance, accent });
      setEditing(false);
    });
  }
  return (
    <Panel title="App theme">
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="App theme"
        style={{ flexDirection: "row", gap: 8 }}
      >
        {(Object.keys(themes) as Appearance["mode"][]).map((mode) => {
          const active = appearance.mode === mode;
          return (
            <Touch
              key={mode}
              accessibilityRole="radio"
              accessibilityLabel={themes[mode] + " theme"}
              accessibilityState={{ checked: active }}
              feedback
              onPress={() => run(() => setSetting({ ...appearance, mode }))}
              style={{
                flex: 1,
                minWidth: 0,
                alignItems: "center",
                paddingVertical: spacing.sm + 2,
                gap: 8,
                borderWidth: active ? 2 : 1,
                borderRadius: 18,
                backgroundColor: active ? c.wash : c.bg,
                borderColor: active ? c.accent : c.border,
              }}
            >
              <ThemePreview mode={mode} accent={current} />
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  flexWrap: "wrap",
                  gap: 4,
                }}
              >
                <Icon
                  name={mode}
                  color={active ? c.accent : c.muted}
                  size={14}
                />
                <Text
                  style={{
                    fontFamily: fonts.semibold,
                    fontSize: 13,
                    color: active ? c.accent : c.fg,
                  }}
                >
                  {themes[mode]}
                </Text>
              </View>
            </Touch>
          );
        })}
      </View>

      <View
        style={{
          borderTopWidth: StyleSheet.hairlineWidth,
          borderColor: c.border,
          paddingTop: spacing.md + 2,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 6,
        }}
      >
        <View style={{ gap: 2 }}>
          <Text style={[typography.subheading, { color: c.fg }]}>
            Accent colour
          </Text>
          <Text style={[typography.caption, { color: c.muted }]}>
            {preset?.[0] ?? current}
          </Text>
        </View>
        <Touch
          accessibilityRole="button"
          accessibilityLabel="Custom accent color"
          accessibilityState={{ expanded: editing }}
          onPress={() => {
            setCustom(current);
            setEditing(!editing);
          }}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            borderWidth: preset ? 1 : 2,
            borderColor: preset ? c.border : c.accent,
            backgroundColor: preset ? c.surface : current,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="custom" size={18} color={preset ? c.muted : c.onAccent} />
        </Touch>
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel="Accent color">
        <Row>
          {swatches.map(([name, hex]) => {
            const active = current === hex;
            return (
              <Touch
                key={hex}
                accessibilityRole="radio"
                accessibilityLabel={name + " accent"}
                accessibilityState={{ checked: active }}
                feedback
                onPress={() => choose(hex)}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 2,
                  borderColor: active ? c.accent : "transparent",
                }}
              >
                <View
                  style={{
                    width: 32,
                    height: 32,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 16,
                    backgroundColor: hex,
                  }}
                >
                  {active && (
                    <Icon
                      name="check"
                      size={17}
                      color={
                        contrast(hex, "#FFFFFF") >= 4.5 ? "#FFFFFF" : "#000000"
                      }
                    />
                  )}
                </View>
              </Touch>
            );
          })}
        </Row>
      </View>

      {editing && (
        <Reveal style={{ gap: 10 }}>
          <Field
            label="Custom accent (#RRGGBB)"
            value={custom}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={7}
            onChangeText={setCustom}
          />
          <Btn
            title="Apply color"
            icon="check"
            disabled={!/^#[a-f\d]{6}$/i.test(custom)}
            onPress={() => choose(custom.toUpperCase())}
          />
        </Reveal>
      )}
    </Panel>
  );
}
