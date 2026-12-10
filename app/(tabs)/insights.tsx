import { View, useWindowDimensions } from "react-native";
import { layout, spacing } from "../../src/hub/design";
import { modules } from "../../src/hub/registry";
import { EmptyState, Page, Panel } from "../../src/hub/ui";

export default function Insights() {
  const { width, fontScale } = useWindowDimensions();
  const twoColumns = width / fontScale >= layout.tablet;
  const reports = modules.filter((module) => module.insights);
  return (
    <Page
      title="Insights"
      eyebrow="This week"
      description="A weekly read on reminders, screen time, and hydration. Measured on this device."
    >
      {reports.length > 0 ? (
        <View
          style={{
            width: "100%",
            flexDirection: twoColumns ? "row" : "column",
            flexWrap: twoColumns ? "wrap" : "nowrap",
            alignItems: twoColumns ? "flex-start" : "stretch",
            gap: spacing.xl,
          }}
        >
          {reports.map(({ id, insights: Report }) =>
            Report ? (
              <View
                key={id}
                style={
                  twoColumns
                    ? { flexGrow: 1, flexBasis: 420, minWidth: 0 }
                    : { width: "100%" }
                }
              >
                <Report />
              </View>
            ) : null,
          )}
        </View>
      ) : (
        <Panel>
          <EmptyState
            icon="insights"
            title="No reports yet"
            description="Reports appear here as soon as one of your tools has something to measure."
          />
        </Panel>
      )}
    </Page>
  );
}
