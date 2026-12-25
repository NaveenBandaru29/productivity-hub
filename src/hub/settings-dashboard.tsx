import React, { useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionSheet } from "./action-sheet";
import { fonts, hueColor, spacing, typography } from "./design";
import { widgetDropIndex } from "./gesture-decisions";
import { DraggableWidget } from "./gestures";
import { Icon, type IconName } from "./icons";
import { Touch } from "./motion";
import { modules, widgets } from "./registry";
import { SettingsGroup } from "./settings-ui";
import { settings, setSetting } from "./storage";
import { SymbolIcon } from "./symbols";
import { ToggleSwitch } from "./toggle-switch";
import { run, useColors } from "./ui";

type Dashboard = ReturnType<typeof settings>["dashboard"];
const widgetName = (id: string) =>
  widgets.find((w) => w.id === id)?.title ?? id;

function WidgetMenu({
  label,
  first,
  last,
  onMove,
  onRemove,
  onClose,
}: {
  label: string;
  first: boolean;
  last: boolean;
  onMove: (direction: 1 | -1) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const c = useColors();
  const actions: {
    title: string;
    icon: IconName;
    disabled?: boolean;
    onPress: () => void;
  }[] = [
    {
      title: "Move up",
      icon: "up",
      disabled: first,
      onPress: () => onMove(-1),
    },
    {
      title: "Move down",
      icon: "down",
      disabled: last,
      onPress: () => onMove(1),
    },
    { title: "Remove from Home", icon: "delete", onPress: onRemove },
    { title: "Cancel", icon: "close", onPress: onClose },
  ];
  return (
    <ActionSheet
      title={label}
      closeLabel="Close widget actions"
      onClose={onClose}
    >
      <View>
        {actions.map((action) => {
          const color = action.icon === "delete" ? c.danger : c.fg;
          return (
            <Touch
              accessibilityRole="button"
              accessibilityLabel={action.title}
              key={action.icon}
              disabled={action.disabled}
              accessibilityState={{ disabled: !!action.disabled }}
              onPress={action.onPress}
              style={[
                styles.row,
                styles.action,
                {
                  opacity: action.disabled ? 0.4 : 1,
                  borderColor: c.divider,
                },
              ]}
            >
              <Icon name={action.icon} color={color} size={18} />
              <Text style={[styles.label, { color }]}>{action.title}</Text>
            </Touch>
          );
        })}
      </View>
    </ActionSheet>
  );
}

export function DashboardSettings({ dashboard }: { dashboard: Dashboard }) {
  const c = useColors();
  const positions = useRef(new Map<string, number>());
  const [menu, setMenu] = useState<string | null>(null);
  const active = dashboard.widgets;
  const available = widgets.filter(({ id }) => !active.includes(id));
  const selected = menu === null ? -1 : active.indexOf(menu);
  function order(ids: string[]) {
    setMenu(null);
    run(() => setSetting({ ...dashboard, widgets: ids }));
  }
  function move(index: number, destination: number) {
    if (
      index === destination ||
      destination < 0 ||
      destination >= active.length
    )
      return;
    const ids = [...active];
    const [id] = ids.splice(index, 1);
    ids.splice(destination, 0, id);
    order(ids);
  }
  function showShortcut(id: string, enabled: boolean) {
    run(() =>
      setSetting({
        ...dashboard,
        hidden: enabled
          ? dashboard.hidden.filter((value) => value !== id)
          : [...dashboard.hidden, id],
      }),
    );
  }
  return (
    <>
      <SettingsGroup title="Widgets on Home">
        {active.length === 0 && (
          <Text
            style={[typography.body, { color: c.muted, padding: spacing.lg }]}
          >
            Choose a widget below to show it on Home.
          </Text>
        )}
        {active.map((id, index) => {
          const label = widgetName(id);
          return (
            <DraggableWidget
              key={id}
              label={label}
              color={c.fg}
              gripColor={c.muted}
              background={c.surface}
              onDrop={(distance) =>
                move(
                  index,
                  widgetDropIndex(active, positions.current, index, distance),
                )
              }
              onMeasure={(y, height) =>
                positions.current.set(id, y + height / 2)
              }
            >
              <Touch
                accessibilityRole="button"
                tooltip
                accessibilityLabel={label + " actions"}
                accessibilityState={{ expanded: menu === id }}
                onPress={() => setMenu(id)}
                style={styles.more}
              >
                <SymbolIcon name="more" size={18} color={c.muted} />
              </Touch>
            </DraggableWidget>
          );
        })}
      </SettingsGroup>
      {available.length > 0 && (
        <SettingsGroup title="Available widgets">
          {available.map(({ id, title }) => (
            <Touch
              key={id}
              accessibilityRole="button"
              accessibilityLabel={"Add " + title}
              feedback
              onPress={() => order([...active, id])}
              style={styles.row}
            >
              <SymbolIcon name="add" color={c.accent} size={18} />
              <Text style={[styles.label, { color: c.fg }]}>Add {title}</Text>
            </Touch>
          ))}
        </SettingsGroup>
      )}
      <SettingsGroup title="Shortcut visibility">
        {modules.flatMap((module) =>
          module.shortcuts.map(({ id, title }) => (
            <View key={id} style={styles.row}>
              <SymbolIcon
                name={id === "wellbeing.focus" ? "timer" : module.icon}
                size={18}
                color={hueColor(module.hue, c.dark)}
              />
              <Text style={[styles.label, { color: c.fg }]}>{title}</Text>
              <ToggleSwitch
                label={title}
                value={!dashboard.hidden.includes(id)}
                onValueChange={(enabled) => showShortcut(id, enabled)}
              />
            </View>
          )),
        )}
      </SettingsGroup>
      {menu !== null && selected >= 0 && (
        <WidgetMenu
          label={widgetName(menu)}
          first={selected === 0}
          last={selected === active.length - 1}
          onClose={() => setMenu(null)}
          onMove={(delta) => move(selected, selected + delta)}
          onRemove={() => order(active.filter((id) => id !== menu))}
        />
      )}
    </>
  );
}
const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    minHeight: 44,
  },
  label: { flex: 1, ...typography.button, fontFamily: fonts.regular },
  more: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  action: { minHeight: 52, borderTopWidth: 1 },
});
