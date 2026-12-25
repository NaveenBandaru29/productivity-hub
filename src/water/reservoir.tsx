import { GoalBurst } from "../hub/illustrations";
import { SkyButton, SkyFigure } from "../hub/sky";
import { countingVolume, headlineUnit, volume, type Unit } from "./hydration";

/** Today's water on the sky above the lake, which rises with every glass. */
export function Reservoir({
  ml,
  goal,
  unit,
  onEdit,
}: {
  ml: number;
  goal: number | null;
  unit: Unit;
  onEdit: () => void;
}) {
  const amount = (value: number) => {
    const shown = headlineUnit(value, unit);
    return volume(value, shown) + " " + shown;
  };
  // Taken from the final amount, so the unit never changes while it counts.
  const figure = headlineUnit(ml, unit);
  const share = goal ? ml / goal : null;
  const rest = goal ? amount(goal) + " goal" : null;
  return (
    <>
      <GoalBurst reached={goal !== null && ml >= goal} />
      <SkyFigure
        value={ml}
        format={countingVolume(ml, figure)}
        unit={figure}
        progress={share ?? undefined}
        label={
          share === null
            ? undefined
            : amount(ml) + " of " + rest + ", " + Math.round(share * 100) + "%"
        }
        detail={
          goal === null
            ? "Logged today"
            : ml >= goal
              ? "Daily goal reached"
              : amount(goal - ml) + " to go of " + amount(goal)
        }
      />
      <SkyButton
        icon="pen"
        title={goal === null ? "Set daily goal" : "Edit daily goal"}
        onPress={onEdit}
      />
    </>
  );
}
