import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";
import type { StepHour } from "./model";

export interface StepPermission {
  granted: boolean;
  canAskAgain: boolean;
}

interface NativeSteps {
  availability(): Promise<"ready" | "update" | "missing">;
  getPermission(): Promise<StepPermission>;
  requestPermission(): Promise<StepPermission>;
  subscribe(): Promise<void>;
  unsubscribe(): Promise<void>;
  read(start: number, end: number): Promise<StepHour[]>;
}

/** Null on iOS, the web, Expo Go and builds made before steps were added. */
export const stepCounter =
  Platform.OS === "android"
    ? requireOptionalNativeModule<NativeSteps>("StepCounter")
    : null;
