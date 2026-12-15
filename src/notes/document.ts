import { z } from "zod";

const mark = z.strictObject({
  type: z.enum(["bold", "italic", "underline", "strike"]),
});
type Mark = z.infer<typeof mark>;
const inline = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("text"),
    text: z.string().min(1),
    marks: z.array(mark).optional(),
  }),
  z.strictObject({
    type: z.literal("hardBreak"),
    marks: z.array(mark).optional(),
  }),
]);
const paragraph = z.strictObject({
  type: z.literal("paragraph"),
  content: z.array(inline).optional(),
});
type Paragraph = z.infer<typeof paragraph>;
const heading = z.strictObject({
  type: z.literal("heading"),
  attrs: z.strictObject({ level: z.union([z.literal(1), z.literal(2)]) }),
  content: z.array(inline).optional(),
});
type Block =
  | Paragraph
  | z.infer<typeof heading>
  | {
      type: "orderedList" | "bulletList" | "taskList";
      attrs?: { start: number; type?: string | null };
      content: {
        type: "listItem" | "taskItem";
        attrs?: { checked: boolean };
        content: [Paragraph, ...Block[]];
      }[];
    };
// Restrict imported data to the exact nodes and marks supported by the editor.
// A list item always starts with a paragraph, including when it has sublists.
const block: z.ZodType<Block> = z.lazy(() => {
  const content = z.tuple([paragraph], block);
  const items = z
    .array(z.strictObject({ type: z.literal("listItem"), content }))
    .min(1);
  return z.discriminatedUnion("type", [
    paragraph,
    heading,
    z.strictObject({ type: z.literal("bulletList"), content: items }),
    z.strictObject({
      type: z.literal("orderedList"),
      attrs: z.strictObject({
        start: z.number().int().nonnegative(),
        type: z.enum(["1", "a", "A", "i", "I"]).nullable().optional(),
      }),
      content: items,
    }),
    z.strictObject({
      type: z.literal("taskList"),
      content: z
        .array(
          z.strictObject({
            type: z.literal("taskItem"),
            attrs: z.strictObject({ checked: z.boolean() }),
            content: z.tuple([paragraph], paragraph),
          }),
        )
        .min(1),
    }),
  ]);
});
export const documentSchema = z.strictObject({
  type: z.literal("doc"),
  content: z.array(block).min(1),
});
export type NoteDocument = z.infer<typeof documentSchema>;
export function emptyDocument(checklist = false): NoteDocument {
  const line: Paragraph = { type: "paragraph" };
  return {
    type: "doc",
    content: checklist
      ? [
          {
            type: "taskList",
            content: [
              { type: "taskItem", attrs: { checked: false }, content: [line] },
            ],
          },
        ]
      : [line],
  };
}

type Line = { text: string; checked?: boolean; prefix?: string };
export function linesOf(doc: NoteDocument) {
  const lines: Line[] = [];
  function visit(node: Block, meta: Omit<Line, "text"> = {}) {
    if (
      node.type === "orderedList" ||
      node.type === "bulletList" ||
      node.type === "taskList"
    ) {
      node.content.forEach((item, i) =>
        item.content.forEach((child, j) =>
          visit(
            child,
            j
              ? {}
              : (item.attrs ?? {
                  prefix:
                    node.type === "bulletList"
                      ? "• "
                      : (node.attrs?.start ?? 1) + i + ". ",
                }),
          ),
        ),
      );
    } else if (node.type === "paragraph" || node.type === "heading") {
      lines.push({
        ...meta,
        text: (node.content ?? [])
          .map((part) => (part.type === "text" ? part.text : "\n"))
          .join(""),
      });
    }
  }
  doc.content.forEach((b) => visit(b));
  return lines;
}
export const plainText = (doc: NoteDocument) =>
  linesOf(doc)
    .map((l) => l.text)
    .join("\n");

// Only used to read the pre-v8 Notes format. HTML stays literal text.
function legacyInline(
  text: string,
  marks: Mark[] = [],
): z.infer<typeof inline>[] {
  // A row of separators isn't emphasis. Keep its exact length on import.
  if (/^\s*(?:\*+|_+|~+)\s*$/.test(text)) return [{ type: "text", text }];
  const parts: z.infer<typeof inline>[] = [];
  function add(value: string) {
    if (value)
      parts.push({
        type: "text",
        text: value,
        ...(marks.length ? { marks } : {}),
      });
  }
  let from = 0;
  for (const m of text.matchAll(
    /(\*\*\*|\*\*|~~|\*|__|_)(\S(?:.*?\S)?)\1(?!\w)/g,
  )) {
    if (m[1].startsWith("_") && /\w/.test(text[m.index - 1] ?? "")) continue;
    add(text.slice(from, m.index));
    const extra: Mark[] =
      m[1] === "***"
        ? [{ type: "bold" }, { type: "italic" }]
        : [
            {
              type:
                m[1] === "~~"
                  ? "strike"
                  : m[1].length === 2
                    ? "bold"
                    : "italic",
            },
          ];
    parts.push(...legacyInline(m[2], [...marks, ...extra]));
    from = m.index + m[0].length;
  }
  add(text.slice(from));
  return parts;
}
export function convertLegacy(text: string): NoteDocument {
  const blocks: Block[] = [];
  for (const line of text.split(/\r\n?|\n/)) {
    const match =
      /^(?:(#{1,2})\s+|(?:[-+*]\s+)?\[([ xX]?)\](?:\s+|$)|([-+*])\s+|(\d{1,9})\.\s+)(.*)$/.exec(
        line,
      );
    const text = match ? match[5] : line;
    const value = text ? { content: legacyInline(text) } : {};
    const p: Paragraph = { type: "paragraph", ...value };
    if (!match) blocks.push(p);
    else if (match[1])
      blocks.push({
        type: "heading",
        attrs: { level: match[1] === "#" ? 1 : 2 },
        ...value,
      });
    else {
      const type =
        match[2] !== undefined
          ? "taskList"
          : match[3]
            ? "bulletList"
            : "orderedList";
      const last = blocks.at(-1);
      const group: Extract<Block, { type: typeof type }> =
        last?.type === type &&
        (type !== "orderedList" ||
          Number(match[4]) === (last.attrs?.start ?? 1) + last.content.length)
          ? last
          : {
              type,
              ...(type === "orderedList"
                ? { attrs: { start: Number(match[4]), type: null } }
                : {}),
              content: [],
            };
      if (group !== last) blocks.push(group);
      group.content.push(
        type === "taskList"
          ? {
              type: "taskItem",
              attrs: { checked: !!match[2].trim() },
              content: [p],
            }
          : { type: "listItem", content: [p] },
      );
    }
  }
  for (const block of blocks) {
    if (block.type === "taskList")
      block.content.sort(
        (a, b) => Number(a.attrs?.checked) - Number(b.attrs?.checked),
      );
  }
  return { type: "doc", content: blocks };
}
