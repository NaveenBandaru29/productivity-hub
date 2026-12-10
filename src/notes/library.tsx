import React, { useCallback, useMemo, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  Platform,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import {
  Btn,
  EmptyState,
  Field,
  GroupLabel,
  Label,
  Page,
  Panel,
  Row,
  useColors,
} from "../hub/ui";
import { setSetting, settings, useHub } from "../hub/storage";
import { Icon, type IconName } from "../hub/icons";
import { Reveal, Touch } from "../hub/motion";
import { layout, shadow, spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { addSamples, linkedReminders } from "./actions";
import { NoteActions } from "./note-actions";
import { QuickCapture } from "./capture";
import {
  collections,
  notesIn,
  noteTint,
  queryNotes,
  sorts,
  titleOf,
  type Collection,
  type NoteRow,
} from "./model";

import { paper, PaperAction } from "./paper";

const icons: Record<Collection, IconName> = {
  "All notes": "note",
  "Quick Thoughts": "quick",
  Pinned: "pin",
  Favorites: "star",
  Reminders: "bell",
  Archive: "archive",
  Trash: "delete",
};
const compose = () => router.push("/note");

function Flags({
  pinned,
  favorite,
  reminded,
}: {
  pinned: boolean;
  favorite: boolean;
  reminded: boolean;
}) {
  const c = useColors();
  if (!pinned && !favorite && !reminded) return null;
  return (
    <View style={[paper.centered, { gap: 6 }]}>
      {pinned && <Icon name="pin" color={c.accent} size={14} />}
      {favorite && <Icon name="star" color={c.accent} size={14} />}
      {reminded && <Icon name="bell" color={c.accent} size={14} />}
    </View>
  );
}

function Card({
  item,
  reminded,
  compact,
  onActions,
}: {
  onActions: () => void;
  item: NoteRow;
  reminded: boolean;
  compact: boolean;
}) {
  const c = useColors(),
    n = item.value;
  const title = titleOf(n);
  const preview = (
    n.title.trim() ? n.body : n.body.trim().split("\n").slice(1).join("\n")
  )
    .replace(/^- \[([ x])\] /gm, (_, mark) => (mark === "x" ? "☑ " : "☐ "))
    .replace(/^# /gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1");
  const tint = noteTint(n.color, c.dark, c.surface);
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={"Open " + title}
      accessibilityHint="Hold to show note actions"
      onLongPress={onActions}
      onPress={() =>
        router.push({ pathname: "/note", params: { id: item.id } })
      }
      style={{
        padding: compact ? spacing.md + 2 : spacing.lg,
        borderRadius: 18,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: c.border,
        backgroundColor: tint,
        gap: 8,
        flexGrow: 1,
        minHeight: compact ? 0 : 154,
        boxShadow: shadow.card,
      }}
    >
      <View style={paper.spread}>
        <View style={[paper.centered, { gap: 6 }]}>
          {n.quick && (
            <View
              style={{
                backgroundColor: c.surface,
                width: 30,
                height: 30,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="pen" color={c.accent} size={16} />
            </View>
          )}
          <Flags pinned={n.pinned} favorite={n.favorite} reminded={reminded} />
        </View>
        <Text
          style={[
            typography.caption,
            {
              color: c.muted,
              paddingEnd: 36,
              fontVariant: ["tabular-nums"],
            },
          ]}
        >
          {formatDate(new Date(item.updated))}
        </Text>
      </View>
      <View style={{ gap: 5, flex: 1, minWidth: 0 }}>
        <Text
          numberOfLines={compact ? 2 : 3}
          style={[
            styles.cardTitle,
            { color: c.fg, paddingEnd: 34 },
          ]}
        >
          {title}
        </Text>
        {!!preview && (
          <Text
            numberOfLines={compact ? 1 : 3}
            style={[typography.caption, { color: c.muted }]}
          >
            {preview}
          </Text>
        )}
        {!!n.labels.length && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
            {n.labels.map((label) => (
              <Text
                key={label}
                numberOfLines={1}
                style={[
                  typography.caption,
                  {
                    maxWidth: "100%",
                    backgroundColor: c.surface,
                    color: c.accent,
                    borderRadius: 8,
                    paddingHorizontal: 8,
                    paddingVertical: 2,
                  },
                ]}
              >
                #{label}
              </Text>
            ))}
          </View>
        )}
      </View>
    </Touch>
  );
}

export default function Library() {
  const c = useColors(),
    { width, fontScale } = useWindowDimensions(),
    wide = width / fontScale >= 900;
  const rows = useHub((s) => s.rows),
    notes = useMemo(() => notesIn(rows), [rows]);
  const reminded = useMemo(() => linkedReminders(rows), [rows]);
  const [collection, setCollection] = useState<Collection>("All notes"),
    [menu, setMenu] = useState(false);
  const [label, setLabel] = useState(""),
    [search, setSearch] = useState(""),
    [filters, setFilters] = useState(false);
  const [actionNote, setActionNote] = useState<NoteRow | null>(null);
  const saved = useMemo(() => {
    const row = rows.find(
      (r) => r.kind === "hub.setting" && r.id === "notesLayout" && !r.deleted,
    );
    return row?.kind === "hub.setting" && row.value.key === "notesLayout"
      ? row.value
      : null;
  }, [rows]);
  const view = saved?.view ?? "grid",
    order = saved?.sort ?? "Recently edited";
  const appearance = settings(rows).appearance;
  const labels = useMemo(
    () =>
      [
        ...new Set(
          notes
            .filter(
              (n) =>
                n.value.state ===
                (collection === "Trash"
                  ? "trash"
                  : collection === "Archive"
                    ? "archive"
                    : "active"),
            )
            .flatMap((n) => n.value.labels),
        ),
      ].sort(),
    [notes, collection],
  );
  const found = useMemo(
    () =>
      queryNotes(
        notes,
        collection,
        search,
        label,
        order,
        new Set(reminded.keys()),
      ),
    [notes, collection, search, label, order, reminded],
  );
  const sections = useMemo(() => {
    if (collection !== "All notes" || !found.some((item) => item.value.pinned)) {
      return [{ heading: "", items: found }];
    }
    return [
      { heading: "Pinned", items: found.filter((item) => item.value.pinned) },
      { heading: "Other notes", items: found.filter((item) => !item.value.pinned) },
    ].filter((section) => section.items.length > 0);
  }, [collection, found]);
  const [measured, setMeasured] = useState(0);
  const columns =
    view === "list"
      ? 1
      : Math.max(
          1,
          Math.min(
            3,
            Math.floor((measured + 12) / (Math.max(140, 150 * fontScale) + 12)),
          ),
        );
  const change = (next: Collection) => {
    setActionNote(null);
    setCollection(next);
    setLabel("");
    setMenu(false);
  };
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "web") return;
      function key(e: KeyboardEvent) {
        if (
          actionNote ||
          e.defaultPrevented ||
          e.altKey ||
          e.metaKey ||
          e.ctrlKey ||
          (e.target instanceof HTMLElement &&
            (e.target.isContentEditable ||
              /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)))
        )
          return;
        if (e.key === "n") {
          e.preventDefault();
          compose();
        }
        if (e.key === "/") {
          e.preventDefault();
          document.getElementById("notebook-search")?.focus();
        }
      }
      window.addEventListener("keydown", key);
      return () => window.removeEventListener("keydown", key);
    }, [actionNote]),
  );
  const navigation = (
    <View
      style={[
        styles.nav,
        { backgroundColor: c.surface, borderColor: c.border },
      ]}
    >
      <Text
        style={[
          typography.eyebrow,
          {
            color: c.muted,
            textTransform: "uppercase",
            paddingHorizontal: spacing.sm,
            paddingVertical: spacing.sm,
          },
        ]}
      >
        Notebook
      </Text>
      {collections.map((name) => (
        <Btn
          key={name}
          quiet
          title={name}
          icon={icons[name]}
          selected={collection === name}
          onPress={() => change(name)}
        />
      ))}
      <View
        style={[
          styles.navFoot,
          { borderTopColor: c.border },
        ]}
      >
        <Btn
          quiet
          title={c.dark ? "Use light theme" : "Use dark theme"}
          icon={c.dark ? "light" : "dark"}
          onPress={() =>
            setSetting({ ...appearance, mode: c.dark ? "light" : "dark" })
          }
        />
        <Btn
          quiet
          title="Hub settings"
          icon="settings"
          onPress={() => router.push("/(tabs)/settings")}
        />
      </View>
    </View>
  );
  return (
    <Page
      title="Notes"
      eyebrow="Notebook"
      description="A quiet place for thoughts, lists and plans."
      headerAction={<Btn title="New note" primary icon="plus" onPress={compose} />}
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/(tabs)/apps")
      }
    >
      <View
        style={{
          flexDirection: wide ? "row" : "column",
          gap: wide ? 24 : 12,
          alignItems: "stretch",
        }}
      >
        {wide && <View style={{ width: 194 }}>{navigation}</View>}
        <View style={{ minWidth: 0, flex: 1, gap: spacing.lg }}>
          <View
            style={[
              styles.search,
              {
                backgroundColor: c.surface,
                borderColor: c.border,
                boxShadow: shadow.card,
              },
            ]}
          >
            <Icon name="search" size={18} color={c.muted} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Field
                hideLabel
                label="Search notes"
                nativeID="notebook-search"
                placeholder="Search notes"
                value={search}
                onChangeText={setSearch}
                style={paper.field}
              />
            </View>
            <PaperAction
              label={label ? "#" + label : "Filter & sort"}
              icon="settings"
              selected={filters || !!label}
              expanded={filters}
              onPress={() => setFilters(!filters)}
            />
          </View>
          {(collection === "All notes" || collection === "Quick Thoughts") && (
            <QuickCapture
              onSaved={() => {
                setSearch("");
                setLabel("");
              }}
            />
          )}
          <View style={paper.spread}>
            <View style={[paper.centered, { gap: spacing.sm }]}>
              {wide ? (
                <Text
                  accessibilityRole="header"
                  style={[typography.section, { color: c.fg }]}
                >
                  {collection}
                </Text>
              ) : (
                <Touch
                  accessibilityRole="button"
                  accessibilityLabel={collection}
                  accessibilityState={{ expanded: menu }}
                  onPress={() => setMenu(!menu)}
                  style={{ ...paper.centered, minHeight: 44, gap: 6 }}
                >
                  <Text style={[typography.section, { color: c.fg }]}>
                    {collection}
                  </Text>
                  <Icon name={menu ? "up" : "down"} size={17} color={c.muted} />
                </Touch>
              )}
              <View
                style={[
                  styles.count,
                  { backgroundColor: c.wash, borderColor: c.border },
                ]}
              >
                <Text style={[typography.label, { color: c.accent }]}>
                  {found.length}
                </Text>
              </View>
            </View>
            <View style={paper.toolbar}>
              <PaperAction
                label="Grid view"
                icon="apps"
                selected={view === "grid"}
                onPress={() =>
                  setSetting({ key: "notesLayout", view: "grid", sort: order })
                }
              />
              <PaperAction
                label="List view"
                icon="list"
                selected={view === "list"}
                onPress={() =>
                  setSetting({ key: "notesLayout", view: "list", sort: order })
                }
              />
            </View>
          </View>
          {!wide && menu && navigation}
          {filters && (
            <Panel>
              <Label bold>Sort by</Label>
              <Row>
                {sorts.map((s) => (
                  <Btn
                    key={s}
                    title={s}
                    selected={s === order}
                    onPress={() =>
                      setSetting({ key: "notesLayout", view, sort: s })
                    }
                  />
                ))}
              </Row>
              {!!labels.length && (
                <>
                  <Label bold>Labels</Label>
                  <Row>
                    <Btn
                      title="Any label"
                      selected={!label}
                      onPress={() => setLabel("")}
                    />
                    {labels.map((l) => (
                      <Btn
                        key={l}
                        title={"#" + l}
                        selected={label === l}
                        onPress={() => setLabel(label === l ? "" : l)}
                      />
                    ))}
                  </Row>
                </>
              )}
            </Panel>
          )}
          <View
            onLayout={(e) => setMeasured(e.nativeEvent.layout.width)}
            style={{ gap: spacing.lg }}
          >
            {sections.map(({ heading, items }) => (
              <View key={heading} style={{ gap: spacing.sm }}>
                {!!heading && <GroupLabel>{heading}</GroupLabel>}
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: spacing.md,
                  }}
                >
                  {items.map((item) => (
                    <View
                      key={item.id}
                      style={{
                        width:
                          columns === 1
                            ? "100%"
                            : Math.floor(
                                (measured - spacing.md * (columns - 1)) /
                                  columns,
                              ),
                      }}
                    >
                      <View style={{ flexGrow: 1 }}>
                        <Card
                          compact={view === "list"}
                          item={item}
                          reminded={reminded.has(item.id)}
                          onActions={() => setActionNote(item)}
                        />
                        <View style={{ position: "absolute", right: 2, top: 2 }}>
                          <PaperAction
                            label={"Actions for " + titleOf(item.value)}
                            icon="more"
                            expanded={actionNote?.id === item.id}
                            onPress={() => setActionNote(item)}
                          />
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </View>
          {!found.length && (
            <Reveal>
              <Panel>
                <EmptyState
                  icon={search || label ? "search" : icons[collection]}
                  title={
                    search || label
                      ? "No matching notes"
                      : collection === "All notes"
                        ? "Your notebook is ready"
                        : "No notes here yet"
                  }
                  description={
                    search || label
                      ? "Try a different search or clear the label."
                      : collection === "All notes"
                        ? "Capture a thought above, start a note, or explore three editable examples."
                        : (
                            {
                              Pinned: "Hold a note and choose Pin note to keep it here.",
                              Favorites: "Star a note to find it here.",
                              Reminders: "Add a reminder in the note editor.",
                              Archive:
                                "Archived notes stay here until you restore them.",
                              Trash:
                                "Deleted notes stay here until you restore or erase them.",
                              "Quick Thoughts":
                                "Save a thought using the capture field above.",
                            } as Record<string, string>
                          )[collection]
                  }
                  action={
                    search || label ? (
                      <Btn
                        title="Clear filters"
                        onPress={() => {
                          setLabel("");
                          setSearch("");
                        }}
                      />
                    ) : (
                      collection === "All notes" &&
                      !rows.some((r) => r.kind === "notes.note") && (
                        <Btn
                          title="Add example notes"
                          icon="note"
                          onPress={addSamples}
                        />
                      )
                    )
                  }
                />
              </Panel>
            </Reveal>
          )}
        </View>
      </View>
      {actionNote && (
        <NoteActions item={actionNote} onClose={() => setActionNote(null)} />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  nav: {
    gap: 2,
    padding: spacing.sm,
    borderRadius: layout.radius,
    borderWidth: StyleSheet.hairlineWidth,
    boxShadow: shadow.card,
  },
  navFoot: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    gap: 2,
  },
  search: {
    ...paper.centered,
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 56,
  },
  count: {
    minWidth: 26,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
  },
  cardTitle: {
    ...typography.subheading,
    fontSize: 17,
    lineHeight: 23,
    letterSpacing: -0.3,
  },
});
