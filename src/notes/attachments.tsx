import React, { useEffect, useState } from "react";
import { Image, Text, View, useWindowDimensions } from "react-native";
import { ActionSheet } from "../hub/action-sheet";
import { Skeleton } from "../hub/loading";
import { loadMedia } from "../hub/database";
import { Btn, Label, useColors } from "../hub/ui";
import { typography } from "../hub/design";
import { Icon } from "../hub/icons";
import { Touch, Reveal } from "../hub/motion";
import { usePopup } from "../hub/popup";
import { PaperAction, paper } from "./paper";
import { Canvas, Sketch } from "./drawing";
import { duration, pickImage } from "./media-files";
import { mediaNames, type Attachment } from "./media";
import { Playback, Recorder } from "./voice";

export type Tool = Attachment["kind"];
export type Selection = Tool | "choose" | Attachment;

export function MediaChoices({ choose }: { choose: (tool: Tool) => void }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {(["drawing", "voice", "image"] as const).map((tool) => (
        <Touch
          key={tool}
          feedback
          accessibilityRole="button"
          accessibilityLabel={mediaNames[tool]}
          onPress={() => choose(tool)}
          style={{
            flex: 1,
            minHeight: 86,
            padding: 8,
            gap: 8,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: c.dark ? c.surface : c.wash,
            borderRadius: 16,
          }}
        >
          <Icon name={tool} size={23} color={c.accent} />
          <Text
            style={[typography.button, { color: c.fg, textAlign: "center" }]}
          >
            {mediaNames[tool]}
          </Text>
        </Touch>
      ))}
    </View>
  );
}

function Preview({
  note,
  item,
  onReady,
}: {
  onReady?: () => void;
  note: string;
  item: Exclude<Attachment, { kind: "drawing" }>;
}) {
  const { height } = useWindowDimensions();
  const [data, setData] = useState(item.data);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (item.data) return;
    let alive = true;
    loadMedia(note, item.id)
      .then((value) => {
        if (alive) setData(value);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [note, item]);
  if (failed) return <Label>This attachment could not be opened.</Label>;
  if (!data)
    return (
      <Skeleton
        label="Loading attachment"
        heights={item.kind === "image" ? [16, 200] : [16, 48]}
      />
    );
  return item.kind === "image" ? (
    <Image
      source={{ uri: "data:" + item.mime + ";base64," + data }}
      resizeMode="contain"
      accessibilityLabel="Image preview"
      onLoad={onReady}
      onError={() => setFailed(true)}
      style={{
        width: "100%",
        height: Math.min(370, height * 0.42),
        borderRadius: 16,
      }}
    />
  ) : (
    <Playback item={item} data={data} />
  );
}

function ImagePicker({ save }: { save: (item: Attachment) => void }) {
  const [image, setImage] = useState<Attachment>();
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      {image?.kind === "image" ? (
        <Preview
          key={image.id}
          note=""
          item={image}
          onReady={() => setReady(true)}
        />
      ) : (
        <Label small>
          Choose a JPEG, PNG or WebP image up to 12 MB. A copy stays in this
          note.
        </Label>
      )}
      {!!error && <Label>{error}</Label>}
      <Btn
        pill
        icon="image"
        primary={!image}
        title={image ? "Choose another" : "Choose image"}
        loading={busy}
        disabled={busy}
        onPress={async () => {
          setError("");
          setBusy(true);
          try {
            const picked = await pickImage();
            if (picked) {
              setReady(false);
              setImage(picked);
            }
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Unable to open this image.",
            );
          } finally {
            setBusy(false);
          }
        }}
      />
      {image && (
        <Btn
          primary
          pill
          disabled={!ready || busy}
          title="Save image"
          icon="check"
          onPress={() => save(image)}
        />
      )}
    </>
  );
}

export function MediaSheet({
  note,
  selection,
  select,
  save,
  readOnly,
}: {
  note: string;
  selection: Selection;
  select: (value: Selection | null) => void;
  save: (item: Attachment) => void;
  readOnly: boolean;
}) {
  const item = typeof selection === "string" ? undefined : selection;
  const kind = typeof selection === "string" ? selection : selection.kind;
  const title = kind === "choose" ? "Add to note" : mediaNames[kind];
  return (
    <ActionSheet
      title={title}
      closeLabel="Close attachment"
      onClose={() => select(null)}
      drawing={kind === "drawing"}
    >
      {kind === "choose" ? (
        <MediaChoices choose={select} />
      ) : item && item.kind !== "drawing" ? (
        <Preview note={note} item={item} />
      ) : item?.kind === "drawing" && readOnly ? (
        <View style={{ aspectRatio: 600 / 440, backgroundColor: "#FFFFFF" }}>
          <Sketch lines={item.strokes} />
        </View>
      ) : kind === "drawing" ? (
        <Canvas drawing={item} save={save} />
      ) : kind === "voice" ? (
        <Recorder save={save} />
      ) : (
        <ImagePicker save={save} />
      )}
    </ActionSheet>
  );
}

export function AttachmentList({
  items,
  open,
  remove,
}: {
  items: Attachment[];
  open: (item: Attachment) => void;
  remove?: (id: string) => void;
}) {
  const c = useColors();
  const { confirm } = usePopup();
  return (
    <View style={{ gap: 8 }}>
      {items.map((item, i) => {
        const title = mediaNames[item.kind];
        const name = title + " " + (i + 1);
        return (
          <Reveal
            key={item.id}
            style={[
              paper.centered,
              { backgroundColor: c.wash, padding: 6, borderRadius: 16 },
            ]}
          >
            <Touch
              accessibilityRole="button"
              accessibilityLabel={"Open " + name}
              onPress={() => open(item)}
              style={[
                paper.centered,
                { flex: 1, minHeight: 48, paddingStart: 6 },
              ]}
            >
              {item.kind === "drawing" ? (
                <View
                  style={{
                    width: 54,
                    height: 40,
                    borderRadius: 8,
                    backgroundColor: "#FFFFFF",
                    overflow: "hidden",
                  }}
                >
                  <Sketch lines={item.strokes} />
                </View>
              ) : (
                <Icon name={item.kind} color={c.accent} size={20} />
              )}
              <Text style={[typography.button, { color: c.fg, flex: 1 }]}>
                {title}
                {item.kind === "voice" ? " · " + duration(item.ms) : ""}
              </Text>
              <Icon
                name={item.kind === "voice" ? "play" : "next"}
                size={16}
                color={c.muted}
              />
            </Touch>
            {remove && (
              <PaperAction
                icon="delete"
                label={"Remove " + name}
                onPress={() =>
                  confirm({
                    tone: "danger",
                    icon: "delete",
                    title: "Remove " + title.toLowerCase() + "?",
                    description:
                      "This attachment will be removed from this note.",
                    confirmLabel: "Remove attachment",
                    cancelLabel: "Keep attachment",
                    onConfirm: () => remove(item.id),
                  })
                }
              />
            )}
          </Reveal>
        );
      })}
    </View>
  );
}
