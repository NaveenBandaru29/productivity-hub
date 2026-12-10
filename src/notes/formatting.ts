export const formats = [
  "Heading",
  "Bold",
  "Italic",
  "Bullet list",
  "Checklist",
] as const;
export type Format = (typeof formats)[number];
export function applyFormat(
  text: string,
  start: number,
  end: number,
  format: Format,
) {
  start = Math.max(0, Math.min(start, text.length));
  end = Math.max(start, Math.min(end, text.length));
  const selected = text.slice(start, end);
  if (format === "Bold" || format === "Italic") {
    const mark = format === "Bold" ? "**" : "*";
    return (
      text.slice(0, start) +
      mark +
      (selected || (format === "Bold" ? "bold text" : "italic text")) +
      mark +
      text.slice(end)
    );
  }
  const left = text.slice(0, start).lastIndexOf("\n") + 1;
  const next = text.indexOf("\n", Math.max(start, end - 1));
  const right = next < 0 ? text.length : next;
  const prefix =
    format === "Heading" ? "# " : format === "Checklist" ? "- [ ] " : "- ";
  return (
    text.slice(0, left) +
    text
      .slice(left, right)
      .split("\n")
      .map((s) => prefix + s.replace(/^(?:# |[-*] (?:\[[ x]\] )?)/, ""))
      .join("\n") +
    text.slice(right)
  );
}
export function toggleCheck(body: string, index: number) {
  return body
    .split("\n")
    .map((line, i) =>
      i !== index
        ? line
        : line.replace(/^- \[([ x])\]/, (_, mark) =>
            mark === "x" ? "- [ ]" : "- [x]",
          ),
    )
    .join("\n");
}
