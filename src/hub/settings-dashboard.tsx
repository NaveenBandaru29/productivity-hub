import React, { useRef } from "react";
import { widgetDropIndex } from "./gesture-decisions";
import { DraggableWidget } from "./gestures";
import { modules, widgets } from "./registry";
import {
  SettingsGroup,
  SettingsIconButton,
  SettingsRow,
  SettingsToggle,
} from "./settings-ui";
import { settings, setSetting } from "./storage";
import { Label, Row, run, useColors } from "./ui";

export function DashboardSettings({
  dashboard,
}: {
  dashboard: ReturnType<typeof settings>["dashboard"];
}) {
  const c = useColors();
  const positions = useRef(new Map<string, number>());
  const active = dashboard.widgets;
  const available = widgets.filter(({ id }) => !active.includes(id));

  function order(ids: string[]) {
    return setSetting({ ...dashboard, widgets: ids });
  }

  function move(index: number, destination: number) {
    const ids = [...active];
    const [id] = ids.splice(index, 1);
    ids.splice(destination, 0, id);
    return order(ids);
  }

  return (
    <>
      <SettingsGroup title="Widgets on Home">
        {active.length === 0 && <Label small>Add a widget to show it on Home.</Label>}
        {active.map((id, index) => {
          const label = widgets.find((widget) => widget.id === id)?.title ?? id;
          return (
            <DraggableWidget
              key={id}
              label={label}
              color={c.fg}
              background={c.surface}
              onDrop={(offset) => {
                const destination = widgetDropIndex(
                  active,
                  positions.current,
                  index,
                  offset,
                );
                if (destination !== index) run(() => move(index, destination));
              }}
              onMeasure={(y, height) => positions.current.set(id, y + height / 2)}
            >
              <Row>
                <SettingsIconButton
                  icon="up"
                  label={`Move ${label} up`}
                  disabled={index === 0}
                  onPress={() => move(index, index - 1)}
                />
                <SettingsIconButton
                  icon="down"
                  label={`Move ${label} down`}
                  disabled={index === active.length - 1}
                  onPress={() => move(index, index + 1)}
                />
                <SettingsIconButton
                  icon="delete"
                  label={`Remove ${label}`}
                  onPress={() => order(active.filter((value) => value !== id))}
                />
              </Row>
            </DraggableWidget>
          );
        })}
      </SettingsGroup>
      {available.length > 0 && (
        <SettingsGroup title="Available widgets">
          {available.map(({ id, title }) => (
            <SettingsRow
              key={id}
              title={`Add ${title}`}
              icon="plus"
              onPress={() => order([...active, id])}
            />
          ))}
        </SettingsGroup>
      )}
      <SettingsGroup title="Shortcut visibility">
        {modules.flatMap((module) =>
          module.shortcuts.map(({ id, title }) => (
            <SettingsToggle
              key={id}
              title={title}
              icon={module.icon}
              enabled={!dashboard.hidden.includes(id)}
              onChange={(enabled) =>
                setSetting({
                  ...dashboard,
                  hidden: enabled
                    ? dashboard.hidden.filter((value) => value !== id)
                    : [...dashboard.hidden, id],
                })
              }
            />
          )),
        )}
      </SettingsGroup>
    </>
  );
}
