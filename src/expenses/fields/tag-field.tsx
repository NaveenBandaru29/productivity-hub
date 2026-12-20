import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { spacing } from "../../hub/design";
import { Btn, Field } from "../../hub/ui";

/** Free-text tags with suggestions from earlier entries; duplicates ignored case-insensitively. */
export function TagField({
  tags,
  suggestions,
  onChange,
}: {
  tags: string[];
  suggestions: string[];
  onChange: (tags: string[]) => void;
}) {
  const [text, setText] = useState("");
  const has = (tag: string) =>
    tags.some((t) => t.toLocaleLowerCase() === tag.toLocaleLowerCase());
  function add(raw: string) {
    const tag = raw.trim().replace(/^#/, "").slice(0, 30);
    setText("");
    if (!tag || has(tag) || tags.length >= 20) return;
    onChange([...tags, tag]);
  }
  const query = text.trim().toLocaleLowerCase();
  const offered = suggestions
    .filter((s) => !has(s) && (!query || s.toLocaleLowerCase().includes(query)))
    .slice(0, 6);
  return (
    <View style={{ gap: spacing.sm }}>
      <Field
        label="Tags (optional)"
        value={text}
        placeholder="Add a tag and press Enter"
        maxLength={30}
        onChangeText={(value) => (value.endsWith(",") ? add(value.slice(0, -1)) : setText(value))}
        onSubmitEditing={() => add(text)}
        submitBehavior="submit"
        returnKeyType="done"
      />
      {(tags.length > 0 || offered.length > 0 || !!query) && (
        <View style={styles.wrap}>
          {tags.map((tag) => (
            <Btn key={tag} pill selected title={"#" + tag} hint={"Remove tag " + tag} onPress={() => onChange(tags.filter((t) => t !== tag))} />
          ))}
          {!!query && !has(text.trim()) && (
            <Btn pill icon="plus" title={"Add #" + text.trim()} onPress={() => add(text)} />
          )}
          {offered.map((tag) => (
            <Btn key={"s-" + tag} pill title={"#" + tag} hint={"Add tag " + tag} onPress={() => add(tag)} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});
