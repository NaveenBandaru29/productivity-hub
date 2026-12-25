import React from "react";
import { render } from "@testing-library/react-native";
import {
  GoalBurst,
  SceneArt,
  StreakPlant,
  plantStage,
  sceneFor,
} from "../src/hub/illustrations";
import { Landscape, openBlooms, type SceneName } from "../src/hub/scene";
import { EmptyState } from "../src/hub/ui";

test("Home opens a flower per share of the day and all of them when it is done", () => {
  expect([null, 0, 0.05, 0.5, 0.99, 1, 1.4].map(openBlooms)).toEqual([
    0, 0, 1, 2, 4, 5, 5,
  ]);
});

test("a streak grows from a seed to a bloom", () => {
  expect([0, 1, 2, 3, 4, 6, 7, 90].map(plantStage)).toEqual([
    0, 1, 2, 2, 3, 3, 4, 4,
  ]);
});

test("a goal is celebrated when it is met on screen, not when the page opens", async () => {
  const opened = await render(<GoalBurst reached />);
  expect(opened.toJSON()).toBeNull();
  await opened.unmount();

  const view = await render(<GoalBurst reached={false} />);
  expect(view.toJSON()).toBeNull();
  await view.rerender(<GoalBurst reached />);
  expect(view.toJSON()).not.toBeNull();
});

test("drawings stay out of the way of screen readers", async () => {
  const view = await render(
    <>
      <SceneArt scene="wallet" />
      <StreakPlant days={7} />
      <Landscape scene="home" progress={1} />
      <EmptyState icon="wallet" title="No accounts" description="Add one." />
    </>,
  );
  expect(view.getAllByRole("header")).toHaveLength(1);
  expect(sceneFor("wallet")).toBe("wallet");
  expect(sceneFor("settings")).toBeUndefined();
});

test("every place in the hub draws, full size and as a picture, measured or not", async () => {
  const places: SceneName[] = [
    "home", "reminders", "calendar", "todo",
    "pomodoro", "wellbeing", "water", "steps", "expenses", "notes",
  ];
  for (const scene of places)
    for (const progress of [null, 0, 1, 3]) {
      const view = await render(<Landscape scene={scene} progress={progress} scale={progress ? 0.4 : 1} />);
      expect(view.toJSON()).not.toBeNull();
      await view.unmount();
    }
});
