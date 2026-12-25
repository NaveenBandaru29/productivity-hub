import type { HubModule } from "../hub/registry";
import { withNoun, type WeeklyInput } from "./metrics";

/** What a tool has recorded today, such as "1,550 mL of water today". */
export function todayLine(module: HubModule, input: WeeklyInput) {
  const value = module.weekly?.daily(input).at(-1)?.value;
  return value ? withNoun(module.weekly!.format(value, input), module.weekly!.noun) + " today" : null;
}
