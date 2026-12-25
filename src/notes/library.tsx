import { linesOf } from "./document";
import { ActionSheet } from "../hub/action-sheet";
import { MediaChoices } from "./attachments";
import React, { useCallback, useMemo, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  Platform,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { KeyboardScroll } from "../hub/keyboard-scroll";
import { router, useFocusEffect } from "expo-router";
import {
  Btn,
  EmptyState,
  Field,
  Label,
  Panel,
  Row,
  useColors,
} from "../hub/ui";
import { setSetting, settings, useHub } from "../hub/storage";
import { Icon, type IconName } from "../hub/icons";
import { Reveal, Touch } from "../hub/motion";
import { layout, spacing, typography } from "../hub/design";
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

function Card({
  item,
  reminded,
  compact,
  onActions,
}: {
  item: NoteRow;
  reminded: boolean;
  compact: boolean;
  onActions: () => void;
}) {
  const c = useColors(),
    n = item.value;
  const title = titleOf(n);
  const lines = linesOf(n.body)
    .filter((l) => l.text.trim())
    .slice(n.title.trim() ? 0 : 1)
    .slice(0, compact ? 1 : 4);
  const flags = [
    n.pinned && "pin",
    n.favorite && "star",
    reminded && "bell",
    n.quick && "pen",
    n.attachments?.[0]?.kind,
  ] as const;
  return (
    <View
      style={{
        backgroundColor: noteTint(n.color, c.dark, c.surface),
        borderWidth: 1,
        borderColor: c.divider,
        borderRadius: layout.radius,
      }}
    >
      <Touch
        accessibilityRole="button"
        accessibilityLabel={"Open " + title}
        accessibilityHint="Hold to show note actions"
        onLongPress={onActions}
        onPress={() =>
          router.push({ pathname: "/note", params: { id: item.id } })
        }
        style={{ padding: compact ? 12 : 14, gap: 9 }}
      >
        <View
          style={{
            ...paper.centered,
            paddingEnd: 25,
            gap: 4,
            flexWrap: "wrap",
          }}
        >
          <Text
            numberOfLines={3}
            style={[
              typography.subheading,
              { flexGrow: 1, flexShrink: 1, color: c.fg },
            ]}
          >
            {title}
          </Text>
          {flags.map(
            (icon) =>
              icon && <Icon key={icon} name={icon} size={14} color={c.muted} />,
          )}
        </View>
        {lines.length > 0 && (
          <View style={{ gap: 4 }}>
            {lines.map((line, i) => {
              const check = line.checked !== undefined;
              return (
                <View key={i} style={paper.centered}>
                  {check && (
                    <View
                      style={{
                        width: 13,
                        height: 13,
                        borderWidth: 1,
                        borderColor: c.muted,
                        borderRadius: 2,
                      }}
                    >
                      {line.checked && (
                        <Icon name="check" size={11} color={c.accent} />
                      )}
                    </View>
                  )}
                  <Text
                    numberOfLines={compact ? 1 : 4}
                    style={[
                      typography.caption,
                      {
                        flex: 1,
                        color: c.fg,
                        textDecorationLine: line.checked
                          ? "line-through"
                          : "none",
                      },
                    ]}
                  >
                    {(line.prefix ?? "") + line.text}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
        <View style={paper.spread}>
          {n.labels.map((l) => (
            <Text
              key={l}
              numberOfLines={1}
              style={[
                typography.label,
                {
                  maxWidth: "100%",
                  color: c.fg,
                  backgroundColor: c.surface,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 12,
                },
              ]}
            >
              #{l}
            </Text>
          ))}
          <Text style={[typography.numeric, { fontSize: 10, color: c.muted }]}>
            {formatDate(new Date(item.updated))}
          </Text>
        </View>
      </Touch>
      <View style={{ position: "absolute", right: 0, top: 0 }}>
        <PaperAction
          label={"Actions for " + title}
          icon="more"
          onPress={onActions}
        />
      </View>
    </View>
  );
}

function Chip({
  title,
  icon,
  active,
  onPress,
}: {
  title: string;
  icon?: IconName;
  active: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected: active }}
      feedback
      onPress={onPress}
      style={{ minHeight: 44, justifyContent: "center" }}
    >
      <View
        style={{
          ...paper.centered,
          gap: 5,
          backgroundColor: active ? c.tint : c.surface,
          borderWidth: 1,
          borderColor: active ? c.accent : c.border,
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: 24,
        }}
      >
        {icon && (
          <Icon name={icon} size={14} color={active ? c.accent : c.muted} />
        )}
        <Text
          style={[typography.label, { color: active ? c.accent : c.muted }]}
        >
          {title}
        </Text>
      </View>
    </Touch>
  );
}

/** Cards drawn at a time, so a large notebook still opens quickly. */
const pageSize = 40;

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
  const [media, setMedia] = useState(false);
  const [capture, setCapture] = useState(false);
  const scroll = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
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
  const [shown, setShown] = useState(pageSize);
  const sections = useMemo(() => {
    // Pinned notes sort first here, so they are never the ones held back.
    const drawn = [
      ...found.filter((item) => item.value.pinned),
      ...found.filter((item) => !item.value.pinned),
    ].slice(0, shown);
    if (
      collection !== "All notes" ||
      !found.some((item) => item.value.pinned)
    ) {
      return [{ heading: "", items: found.slice(0, shown) }];
    }
    return [
      { heading: "Pinned", items: drawn.filter((item) => item.value.pinned) },
      {
        heading: "Other notes",
        items: drawn.filter((item) => !item.value.pinned),
      },
    ].filter((section) => section.items.length > 0);
  }, [collection, found, shown]);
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
    setShown(pageSize);
    setLabel("");
    setMenu(false);
  };
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "web") return;
      function key(e: KeyboardEvent) {
        if (
          actionNote ||
          menu ||
          filters ||
          media ||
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
    }, [actionNote, menu, filters, media]),
  );
  const navigation = (
    <View
      style={
        wide
          ? [styles.nav, { backgroundColor: c.surface, borderColor: c.border }]
          : undefined
      }
    >
      {wide && (
        <Text
          style={[
            typography.label,
            {
              color: c.muted,
              paddingHorizontal: spacing.sm,
              paddingVertical: spacing.sm,
            },
          ]}
        >
          Notebook
        </Text>
      )}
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
      <View style={[styles.navFoot, { borderTopColor: c.border }]}>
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
          onPress={() => {
            setMenu(false);
            router.push("/(tabs)/settings");
          }}
        />
      </View>
    </View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardScroll
        ref={scroll}
        contentContainerStyle={{
          width: "100%",
          alignSelf: "center",
          maxWidth: layout.maxWidth,
          padding: spacing.lg,
          paddingBottom: 40,
        }}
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
                { backgroundColor: c.surface, borderColor: c.border },
              ]}
            >
              <PaperAction
                icon="previous"
                label="Back to Apps"
                onPress={() =>
                  router.canGoBack()
                    ? router.back()
                    : router.replace("/(tabs)/apps")
                }
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Field
                  hideLabel
                  label="Search notes"
                  nativeID="notebook-search"
                  placeholder="Search your notes"
                  value={search}
                  onChangeText={setSearch}
                  style={[
                    paper.field,
                    { fontSize: 14, minHeight: 44, paddingVertical: 6 },
                  ]}
                />
              </View>
              {search !== "" && (
                <PaperAction
                  icon="close"
                  label="Clear search"
                  onPress={() => setSearch("")}
                />
              )}
              <PaperAction
                icon={view === "grid" ? "list" : "apps"}
                label={view === "grid" ? "List view" : "Grid view"}
                onPress={() =>
                  setSetting({
                    key: "notesLayout",
                    view: view === "grid" ? "list" : "grid",
                    sort: order,
                  })
                }
              />
              <Touch
                accessibilityRole="button"
                tooltip={wide ? "Filter & sort" : "Notebook collections"}
                accessibilityLabel={"Collections, " + found.length + " notes"}
                accessibilityState={{ expanded: wide ? filters : menu }}
                onPress={() => (wide ? setFilters(!filters) : setMenu(!menu))}
                style={{
                  width: 42,
                  minHeight: 44,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <View style={[styles.count, { backgroundColor: c.selected }]}>
                  <Text style={[typography.label, { color: c.onSelected }]}>
                    {found.length}
                  </Text>
                </View>
              </Touch>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ flexGrow: 0, marginVertical: -6 }}
              contentContainerStyle={{ gap: 6 }}
            >
              <Chip
                title="Notes"
                icon="note"
                active={collection === "All notes" && !label}
                onPress={() => change("All notes")}
              />
              <Chip
                title="Reminders"
                icon="bell"
                active={collection === "Reminders"}
                onPress={() => change("Reminders")}
              />
              {[...new Set([...(label ? [label] : []), ...labels])].map((l) => (
                <Chip
                  key={l}
                  title={"#" + l}
                  active={l === label}
                  onPress={() => setLabel(label === l ? "" : l)}
                />
              ))}
            </ScrollView>
            {capture && (
              <QuickCapture
                autoFocus
                onSaved={() => {
                  setSearch("");
                  change("Quick Thoughts");
                  setCapture(false);
                }}
              />
            )}
            <View
              onLayout={(e) => setMeasured(e.nativeEvent.layout.width)}
              style={{ gap: spacing.lg }}
            >
              {sections.map(({ heading, items }) => (
                <View key={heading} style={{ gap: spacing.sm }}>
                  <View style={paper.spread}>
                    <Text
                      accessibilityRole="header"
                      style={[
                        typography.label,
                        { color: c.muted },
                      ]}
                    >
                      {heading === "Other notes"
                        ? "Others"
                        : heading || collection}
                    </Text>
                    {items === sections[0].items && (
                      <Text style={[typography.caption, { color: c.muted }]}>
                        {collection} · {found.length}
                      </Text>
                    )}
                  </View>
                  <View
                    style={{
                      alignItems: "flex-start",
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
                            columns === 1 ||
                            (items.length === 1 && heading === "Pinned")
                              ? "100%"
                              : Math.floor(
                                  (measured - spacing.md * (columns - 1)) /
                                    columns,
                                ),
                        }}
                      >
                        <Card
                          compact={view === "list"}
                          item={item}
                          reminded={reminded.has(item.id)}
                          onActions={() => setActionNote(item)}
                        />
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </View>
            {found.length > shown && (
              <Btn
                quiet
                title="Show more notes"
                icon="down"
                onPress={() => setShown(shown + pageSize)}
              />
            )}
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
                          ? "Capture a quick thought, start a note, or explore three editable examples."
                          : (
                              {
                                Pinned:
                                  "Hold a note and choose Pin note to keep it here.",
                                Favorites: "Star a note to find it here.",
                                Reminders: "Add a reminder in the note editor.",
                                Archive:
                                  "Archived notes stay here until you restore them.",
                                Trash:
                                  "Deleted notes stay here until you restore or erase them.",
                                "Quick Thoughts":
                                  "Save a thought using Quick Thought.",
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
        {found.length > 0 && (
          <Text
            style={[
              typography.caption,
              { color: c.muted, textAlign: "center", marginTop: 16 },
            ]}
          >
            Everything stays on this device.
          </Text>
        )}
      </KeyboardScroll>
      {menu && !wide && (
        <ActionSheet
          title="Notebook collections"
          closeLabel="Close collections"
          onClose={() => setMenu(false)}
        >
          {navigation}
        </ActionSheet>
      )}
      {filters && (
        <ActionSheet
          title="Filter & sort"
          closeLabel="Close filters"
          onClose={() => setFilters(false)}
        >
          <Label bold>Sort by</Label>
          <Row>
            {sorts.map((s) => (
              <Btn
                key={s}
                title={s}
                selected={s === order}
                onPress={async () => {
                  await setSetting({ key: "notesLayout", view, sort: s });
                  setFilters(false);
                }}
              />
            ))}
          </Row>
          <Label bold>Labels</Label>
          <Row>
            <Btn
              title="All labels"
              selected={!label}
              onPress={() => setLabel("")}
            />
            {labels.map((l) => (
              <Btn
                key={l}
                title={"#" + l}
                selected={l === label}
                onPress={() => setLabel(l === label ? "" : l)}
              />
            ))}
          </Row>
        </ActionSheet>
      )}
      {media && (
        <ActionSheet
          title="New media note"
          closeLabel="Close attachment"
          onClose={() => setMedia(false)}
        >
          <MediaChoices
            choose={(tool) => {
              setMedia(false);
              router.push({ pathname: "/note", params: { media: tool } });
            }}
          />
        </ActionSheet>
      )}
      <View
        style={{
          borderTopWidth: 1,
          borderColor: c.divider,
          backgroundColor: c.surface,
        }}
      >
        <View
          style={{
            ...paper.spread,
            width: "100%",
            alignSelf: "center",
            maxWidth: layout.maxWidth,
            paddingHorizontal: 12,
            paddingVertical: 8,
          }}
        >
          <View style={paper.toolbar}>
            <PaperAction
              label="New checklist"
              icon="checklist"
              onPress={() =>
                router.push({ pathname: "/note", params: { checklist: "1" } })
              }
            />
            <PaperAction
              label="Quick Thought"
              icon="pen"
              expanded={capture}
              onPress={() => {
                setCapture(!capture);
                scroll.current?.scrollTo({ y: 0, animated: false });
              }}
            />
            <PaperAction
              label="New media note"
              icon="attach"
              expanded={media}
              selected={media}
              onPress={() => setMedia(!media)}
            />
            <PaperAction
              label="Filter & sort"
              icon="settings"
              expanded={filters}
              onPress={() => {
                setFilters(!filters);
              }}
            />
            {!wide && (
              <PaperAction
                label="Notebook collections"
                icon="more"
                expanded={menu}
                onPress={() => {
                  setMenu(!menu);
                }}
              />
            )}
          </View>
          <Touch
            accessibilityRole="button"
            accessibilityLabel="New note"
            feedback
            onPress={compose}
            style={{
              ...paper.centered,
              gap: 3,
              minHeight: 44,
              paddingHorizontal: 12,
              borderRadius: 16,
              backgroundColor: c.selected,
            }}
          >
            <Icon name="plus" color={c.onSelected} size={17} />
            {width / fontScale >= 370 && (
              <Text style={[typography.button, { color: c.onSelected }]}>
                New note
              </Text>
            )}
          </Touch>
        </View>
      </View>
      {actionNote && (
        <NoteActions item={actionNote} onClose={() => setActionNote(null)} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  nav: {
    gap: 2,
    padding: spacing.sm,
    borderRadius: layout.radius,
    borderWidth: StyleSheet.hairlineWidth,
  },
  navFoot: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    gap: 2,
  },
  search: {
    ...paper.centered,
    borderRadius: 30,
    borderWidth: 1,
    minHeight: 50,
  },
  count: {
    minWidth: 28,
    minHeight: 28,
    paddingHorizontal: 5,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
