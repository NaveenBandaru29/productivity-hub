"use dom";

import { Editor, Extension } from "@tiptap/core";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { StarterKit } from "@tiptap/starter-kit";
import { Fragment, type Node } from "@tiptap/pm/model";
import { Plugin, TextSelection } from "@tiptap/pm/state";
import { useDOMImperativeHandle, type DOMProps } from "expo/dom";
import { useEffect, useRef, useState, type Ref } from "react";
import type { NoteDocument } from "./document";

type Props = {
  ref: Ref<{ command: (name: unknown) => void }>;
  dom?: DOMProps;
  initial: NoteDocument;
  readOnly: boolean;
  ink: string;
  muted: string;
  accent: string;
  fill: string;
  onFill: string;
  surface: string;
  border: string;
  onReady: () => Promise<void>;
  onCaret?: (top: number | null) => Promise<void>;
  onBody: (body: NoteDocument) => Promise<void>;
  onMarks: (marks: string[]) => Promise<void>;
  onSave: () => Promise<void>;
};

const marks = {
  Bold: "bold",
  Italic: "italic",
  Underline: "underline",
  Strikethrough: "strike",
  "Bullet list": "bulletList",
  "Numbered list": "orderedList",
  Checklist: "taskList",
};
function activeNames(editor: Editor) {
  const values = Object.entries(marks)
    .filter(([, type]) => editor.isActive(type))
    .map(([name]) => name);
  for (const level of [1, 2])
    if (editor.isActive("heading", { level })) values.push("Heading " + level);
  return values;
}

function command(editor: Editor | null, name: unknown) {
  if (!editor?.isEditable) return;
  if (name === "Blur") return editor.commands.blur();
  if (name === "Focus") return editor.commands.focus("start");
  const chain = editor.chain().focus();
  switch (name) {
    case "Heading 1":
      return chain.toggleHeading({ level: 1 }).run();
    case "Heading 2":
      return chain.toggleHeading({ level: 2 }).run();
    case "Bold":
      return chain.toggleBold().run();
    case "Italic":
      return chain.toggleItalic().run();
    case "Underline":
      return chain.toggleUnderline().run();
    case "Strikethrough":
      return chain.toggleStrike().run();
    case "Bullet list":
      return chain.toggleBulletList().run();
    case "Numbered list":
      return chain.toggleOrderedList().run();
    case "Checklist":
      return chain.toggleTaskList().run();
    case "Clear formatting":
      return chain.unsetAllMarks().clearNodes().run();
    case "Undo":
      return chain.undo().run();
    case "Redo":
      return chain.redo().run();
  }
}

// Store completed items last so the visual order, keyboard traversal, and
// accessibility tree agree. Keep the caret inside its original item.
const Tasks = Extension.create({
  name: "noteTasks",
  addKeyboardShortcuts() {
    return {
      "Mod-Enter": () => {
        const { editor } = this;
        if (!editor.isEditable || !editor.isActive("taskItem")) return false;
        return editor.commands.updateAttributes("taskItem", {
          checked: !editor.getAttributes("taskItem").checked,
        });
      },
    };
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction(transactions, _, state) {
          if (!transactions.some((t) => t.docChanged)) return null;
          const tr = state.tr;
          const { anchor, head } = state.selection;
          let start = anchor,
            end = head;
          state.doc.descendants((node, pos) => {
            if (node.type.name !== "taskList") return;
            const entries: { item: Node; offset: number }[] = [];
            node.forEach((item, offset) => entries.push({ item, offset }));
            const sorted = entries
              .slice()
              .sort(
                (a, b) =>
                  Number(a.item.attrs.checked) - Number(b.item.attrs.checked),
              );
            if (sorted.every((entry, i) => entry === entries[i])) return false;
            let dest = pos + 1;
            for (const { item, offset } of sorted) {
              const source = pos + 1 + offset;
              if (anchor >= source && anchor < source + item.nodeSize)
                start = dest + anchor - source;
              if (head >= source && head < source + item.nodeSize)
                end = dest + head - source;
              dest += item.nodeSize;
            }
            tr.replaceWith(
              pos + 1,
              pos + 1 + node.content.size,
              Fragment.fromArray(sorted.map((e) => e.item)),
            );
            return false;
          });
          if (!tr.docChanged) return null;
          if (state.selection instanceof TextSelection)
            tr.setSelection(TextSelection.create(tr.doc, start, end));
          return tr;
        },
      }),
    ];
  },
});

const css = `
/* Expo lays the page out as a flex row. Without a width of its own the editor is
   only as wide as its text, so an empty note has nothing to tap. */
.note-composer{position:relative;isolation:isolate;flex:1 1 100%;width:100%;min-width:0}
.note-composer .tiptap{outline:none;min-height:220px;line-height:1.6;font-size:16px;white-space:pre-wrap;overflow-wrap:anywhere;caret-color:var(--accent);color:var(--ink)}
.note-composer ::selection{background:color-mix(in srgb,var(--accent) 22%,transparent)}
.note-composer :is(p,h1,h2,ul,ol){margin:0 0 11px}
.note-composer :is(h1,h2){font-family:BricolageGrotesque_700Bold,system-ui,sans-serif;line-height:1.34;letter-spacing:-.02em}
.note-composer :is(h1,h2):not(:first-child){margin-top:22px}
.note-composer h1{font-size:22px}
.note-composer h2{font-size:18px}
.note-composer strong{font-weight:700}
.note-composer .tiptap[contenteditable=true]>p:only-child:has(>br:only-child)::before{content:"Start writing…";color:var(--muted);float:left;height:0;pointer-events:none}
.note-composer :is(ol,ul){padding-inline-start:24px}
.note-composer li p{margin:0}
.note-composer li{margin-block:4px}
.note-composer li::marker{color:var(--accent)}
.note-composer ul[data-type=taskList]{padding:0;list-style:none}
.note-composer ul[data-type=taskList]>li{display:flex;align-items:flex-start;gap:12px;padding:6px 0}
.note-composer li>div{flex:1;min-width:0}
.note-composer li>label{cursor:pointer;padding:10px;margin:-7px -10px -10px;display:flex;user-select:none}
.note-composer input[type=checkbox]{
  appearance:none;-webkit-appearance:none;display:inline-grid;place-content:center;
  width:20px;height:20px;margin:0;cursor:pointer;
  border:1.6px solid var(--muted);border-radius:6px;transition:background-color .16s;
}
.note-composer input:checked{background:var(--fill);border-color:var(--fill);color:var(--onFill)}
.note-composer input::before{
  content:"";width:4px;height:9px;border:solid currentColor;border-width:0 2px 2px 0;
  transform:translateY(-1px) rotate(45deg) scale(0);transition:transform .16s;
}
.note-composer input:checked::before{transform:translateY(-1px) rotate(45deg) scale(1)}
.note-composer li[data-checked=true]>div{text-decoration:line-through;color:var(--muted)}
.note-composer li[data-checked=false]+li[data-checked=true]{border-top:1px solid var(--border);padding-top:14px;margin-top:8px}
.note-bubble{
  position:absolute;z-index:3;display:flex;padding:4px;background:var(--ink);
  border-radius:16px;box-shadow:0 5px 18px #0002;animation:show-note-tools .16s ease-out
}
.note-bubble button{width:40px;height:40px;border:0;border-radius:12px;color:var(--surface);font:16px system-ui;background:none;cursor:pointer}
.note-bubble button[aria-pressed=true],.note-bubble button:hover{background:color-mix(in srgb,var(--surface) 21%,transparent)}
@keyframes show-note-tools{from{opacity:0;transform:translateY(3px) scale(.97)}}
@media(prefers-reduced-motion:reduce){
  .note-composer input[type=checkbox],.note-composer input::before,.note-bubble{transition:none;animation:none}
}
`;

export default function RichBody({
  ref,
  initial,
  readOnly,
  ink,
  muted,
  accent,
  fill,
  onFill,
  surface,
  border,
  onReady,
  onCaret,
  onBody,
  onMarks,
  onSave,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const instance = useRef<Editor | null>(null);
  const seed = useRef(initial);
  const callbacks = useRef({ onBody, onMarks, onSave, onCaret, onReady });
  const [bubble, setBubble] = useState<{
    top: number;
    left: number;
    active: string[];
  } | null>(null);
  useEffect(() => {
    callbacks.current = { onBody, onMarks, onSave, onCaret, onReady };
  }, [onBody, onMarks, onSave, onCaret, onReady]);
  useDOMImperativeHandle(
    ref,
    () => ({
      command(name: unknown) {
        command(instance.current, name);
      },
    }),
    [],
  );

  useEffect(() => {
    let lastMarks = "";
    // The native parent scrolls the entire note. Send only line changes
    // across the DOM bridge, and let the browser handle its own scrolling.
    let caret: number | null = null;
    function reportCaret(top: number | null) {
      if (caret === top) return;
      caret = top;
      void callbacks.current.onCaret?.(top);
    }
    let frame = 0;
    const save = () => {
      void callbacks.current.onSave().catch(() => {
        /* DraftWriter displays Retry save. */
      });
    };
    function refresh(editor: Editor) {
      if (readOnly) return;
      const active = activeNames(editor);
      if (active.join() !== lastMarks) {
        lastMarks = active.join();
        void callbacks.current.onMarks(active);
      }
      cancelAnimationFrame(frame);
      if (
        !editor.isFocused ||
        (editor.state.selection.empty && !callbacks.current.onCaret)
      ) {
        setBubble(null);
        return;
      }
      frame = requestAnimationFrame(() => {
        const element = host.current;
        if (!element || editor.isDestroyed) return;
        if (callbacks.current.onCaret) {
          const coords = editor.view.coordsAtPos(editor.state.selection.head);
          reportCaret(
            Math.max(
              0,
              Math.round(coords.top - element.getBoundingClientRect().top),
            ),
          );
        }
        const selection = window.getSelection();
        if (
          !selection?.rangeCount ||
          selection.isCollapsed ||
          !element.contains(selection.anchorNode)
        )
          return setBubble(null);
        const rect = selection.getRangeAt(0).getBoundingClientRect();
        const bounds = element.getBoundingClientRect();
        const top = rect.top - bounds.top;
        setBubble({
          top: top > 54 ? top - 52 : rect.bottom - bounds.top + 6,
          left: Math.max(
            0,
            Math.min(
              bounds.width - 168,
              rect.left - bounds.left + rect.width / 2 - 84,
            ),
          ),
          active,
        });
      });
    }
    const editor = new Editor({
      element: host.current!,
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2] },
          link: false,
          code: false,
          codeBlock: false,
          blockquote: false,
          horizontalRule: false,
          trailingNode: false,
        }),
        TaskList,
        TaskItem,
        Tasks,
      ],
      content: seed.current,
      editable: !readOnly,
      enableContentCheck: true,
      editorProps: {
        attributes: {
          "aria-label": "Note content",
          role: "textbox",
          "aria-multiline": "true",
          "aria-readonly": String(readOnly),
        },
        handleKeyDown: (_, event) => {
          if (
            (event.ctrlKey || event.metaKey) &&
            event.key.toLowerCase() === "s"
          ) {
            event.preventDefault();
            event.stopPropagation();
            save();
            return true;
          }
          return false;
        },
      },
      onFocus: ({ editor }) => refresh(editor),
      onTransaction: ({ editor }) => refresh(editor),
      onUpdate: ({ editor }) => {
        if (!readOnly)
          void callbacks.current.onBody(editor.getJSON() as NoteDocument);
      },
      onBlur: () => {
        cancelAnimationFrame(frame);
        reportCaret(null);
        setBubble(null);
        save();
      },
    });
    instance.current = editor;
    void callbacks.current.onReady();
    if (readOnly)
      editor.view.dom
        .querySelectorAll("input")
        .forEach((box) => (box.disabled = true));
    return () => {
      cancelAnimationFrame(frame);
      instance.current = null;
      editor.destroy();
    };
  }, [readOnly]);
  return (
    <div
      className="note-composer"
      style={
        {
          "--ink": ink,
          "--muted": muted,
          "--accent": accent,
          "--fill": fill,
          "--onFill": onFill,
          "--surface": surface,
          "--border": border,
          fontFamily: "InstrumentSans_400Regular,system-ui,sans-serif",
        } as React.CSSProperties
      }
    >
      <style>{css}</style>
      <div ref={host} />
      {bubble && (
        <div
          role="toolbar"
          aria-label="Selected text"
          className="note-bubble"
          style={{ top: bubble.top, left: bubble.left }}
        >
          {["Bold", "Italic", "Underline", "Strikethrough"].map((name, i) => (
            <button
              key={name}
              type="button"
              aria-label={name + " selection"}
              title={name}
              aria-pressed={bubble.active.includes(name)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => command(instance.current, name)}
              style={{
                fontWeight: i === 0 ? 700 : 500,
                fontStyle: i === 1 ? "italic" : "normal",
                textDecoration:
                  i === 2 ? "underline" : i === 3 ? "line-through" : "none",
              }}
            >
              {name[0]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
