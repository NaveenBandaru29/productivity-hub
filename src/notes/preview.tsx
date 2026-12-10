import React from "react";
import { Text, View } from "react-native";
import { fonts, typography } from "../hub/design";
import { useColors, Label } from "../hub/ui";
import { Touch } from "../hub/motion";
import { Icon } from "../hub/icons";

function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((s, i) =>
    s.startsWith("**") && s.endsWith("**") && s.length > 4 ? (
      <Text key={i} style={{ fontFamily: fonts.bold }}>
        {s.slice(2, -2)}
      </Text>
    ) : s.startsWith("*") && s.endsWith("*") && s.length > 2 ? (
      <Text key={i} style={{ fontStyle: "italic" }}>
        {s.slice(1, -1)}
      </Text>
    ) : (
      s
    ),
  );
}
export function Preview({
  body,
  toggle,
}: {
  body: string;
  toggle?: (line: number) => void;
}) {
  const c = useColors();
  if (!body.trim()) return <Label small>No text yet.</Label>;
  return (
    <View style={{ gap: 4 }}>
      {body.split("\n").map((line, index) => {
        const check = /^- \[([ x])\] (.*)$/.exec(line);
        if (check)
          return (
            <Touch
              key={index}
              accessibilityRole="checkbox"
              accessibilityLabel={check[2] || "Checklist item"}
              accessibilityState={{
                checked: check[1] === "x",
                disabled: !toggle,
              }}
              disabled={!toggle}
              onPress={() => toggle?.(index)}
              style={{
                minHeight: 44,
                alignItems: "center",
                flexDirection: "row",
                gap: 9,
              }}
            >
              <View
                style={{
                  borderWidth: 1,
                  borderRadius: 4,
                  borderColor: c.accent,
                  width: 20,
                  height: 20,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {check[1] === "x" && (
                  <Icon name="check" size={16} color={c.accent} />
                )}
              </View>
              <Text
                style={[
                  typography.body,
                  {
                    color: c.fg,
                    flex: 1,
                    textDecorationLine:
                      check[1] === "x" ? "line-through" : "none",
                  },
                ]}
              >
                {inline(check[2])}
              </Text>
            </Touch>
          );
        const heading = line.startsWith("# ");
        return (
          <Text
            key={index}
            selectable
            accessibilityRole={heading ? "header" : undefined}
            style={[
              heading ? typography.section : typography.body,
              { color: c.fg },
            ]}
          >
            {inline(heading ? line.slice(2) : line.replace(/^- /, "• "))}
          </Text>
        );
      })}
    </View>
  );
}
