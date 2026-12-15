// Gesture Handler asks for a native runtime pointer. Jest runs the web worklet adapter.
jest.mock("react-native-worklets", () => ({
  ...jest.requireActual("react-native-worklets"),
  getUIRuntimeHolder: () => undefined,
}));
require("react-native-reanimated").setUpTests();
// Jest can't run the native scroll handler worklets inside a bottom sheet.
jest.mock("@gorhom/bottom-sheet", () => ({
  __esModule: true,
  ...require("@gorhom/bottom-sheet/mock"),
}));
