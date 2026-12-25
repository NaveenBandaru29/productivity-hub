import React from "react";
import { Text } from "react-native";
import { render, screen } from "@testing-library/react-native";
import { WaterSelector } from "../src/water/water-ui";
import { Choices } from "../src/wellbeing/ui";
import { Page } from "../src/hub/ui";

jest.mock("expo-router", () => ({
  usePreventRemove: jest.fn(() => () => {}),
  router: { push: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({}),
}));

// At the largest system text sizes a 320 pt phone gives each of three tabs
// about 96 pt. These caps keep tab labels and page titles inside their box.
const labelOf = (name: string) =>
  screen.getByText(name, { exact: true }) as unknown as {
    props: React.ComponentProps<typeof Text>;
  };

test("water view tabs stay on one line at large text sizes", async () => {
  await render(
    <WaterSelector
      label="Hydration views"
      value="today"
      onChange={() => {}}
      options={[
        { value: "today", label: "Today" },
        { value: "history", label: "History" },
        { value: "analytics", label: "Analytics" },
      ]}
    />,
  );
  for (const name of ["Today", "History", "Analytics"]) {
    const { props } = labelOf(name);
    expect(props.numberOfLines).toBe(1);
    expect(props.maxFontSizeMultiplier).toBe(1.3);
    expect(props.adjustsFontSizeToFit).toBe(true);
  }
});

test("wellbeing section tabs stay on one line, chips may still wrap", async () => {
  const options = [
    { value: "overview", label: "Overview" },
    { value: "usage", label: "Usage" },
  ] as const;
  const view = await render(
    <Choices
      sliding
      label="Sections"
      value="overview"
      options={options}
      onChange={() => {}}
    />,
  );
  expect(labelOf("Overview").props.numberOfLines).toBe(1);
  expect(labelOf("Usage").props.maxFontSizeMultiplier).toBe(1.3);

  await view.rerender(
    <Choices
      label="Sections"
      value="overview"
      options={options}
      onChange={() => {}}
    />,
  );
  expect(labelOf("Overview").props.numberOfLines).toBeUndefined();
  expect(labelOf("Overview").props.maxFontSizeMultiplier).toBeUndefined();
});

test("page titles cap their text scale so long words are not clipped", async () => {
  await render(
    <Page title="Appearance">
      <Text>Body</Text>
    </Page>,
  );
  const title = screen.getByRole("header", { name: "Appearance" }) as unknown as {
    props: React.ComponentProps<typeof Text>;
  };
  expect(title.props.maxFontSizeMultiplier).toBe(1.5);
});
