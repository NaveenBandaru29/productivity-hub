import { useState } from "react";
import { View, useWindowDimensions, type DimensionValue } from "react-native";
import { layout, spacing } from "../../src/hub/design";
import { modules } from "../../src/hub/registry";
import { Page } from "../../src/hub/ui";

export default function Insights() {
  const { fontScale } = useWindowDimensions();
  const [contentWidth, setContentWidth] = useState(0);
  const twoColumns = contentWidth / fontScale >= layout.tablet;
  const reportWidth: DimensionValue = twoColumns
    ? Math.floor((contentWidth - spacing.lg) / 2)
    : "100%";

  return (
    <Page title="Insights">
      <View
        onLayout={({ nativeEvent }) => setContentWidth(nativeEvent.layout.width)}
        style={{
          width: "100%",
          flexDirection: twoColumns ? "row" : "column",
          flexWrap: twoColumns ? "wrap" : "nowrap",
          alignItems: "flex-start",
          gap: spacing.lg,
        }}
      >
        {modules.map(({ id, insights: Report }) => Report && (
          <View key={id} style={{ width: reportWidth }}>
            <Report />
          </View>
        ))}
      </View>
    </Page>
  );
}
