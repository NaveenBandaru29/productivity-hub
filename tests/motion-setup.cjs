// Gesture Handler asks for a native runtime pointer. Jest runs the web worklet adapter.
jest.mock("react-native-worklets", () => ({
  ...jest.requireActual("react-native-worklets"),
  getUIRuntimeHolder: () => undefined,
}));
require("react-native-reanimated").setUpTests();
// Jest can't run the native scroll handler worklets inside a bottom sheet.
jest.mock("@gorhom/bottom-sheet", () => {
  const React = require("react");
  const mock = require("@gorhom/bottom-sheet/mock");
  // The stock stand-in drops the footer, where long sheets keep their Save.
  class Sheet extends mock.default {
    render() {
      const Footer = this.props.footerComponent;
      return React.createElement(
        React.Fragment,
        null,
        super.render(),
        Footer && React.createElement(Footer),
      );
    }
  }
  return {
    __esModule: true,
    ...mock,
    default: Sheet,
    BottomSheetFooter: ({ children }) => children,
  };
});
