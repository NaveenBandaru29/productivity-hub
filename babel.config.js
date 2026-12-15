// Bottom Sheet 5.2.14 passes web dependency lists to Reanimated 4.7.
// Native worklets track their captured values. Remove this override when
// the library omits those arguments on native.
function nativeSheetHooks() {
  const hooks = new Set([
    "useAnimatedStyle",
    "useAnimatedProps",
    "useAnimatedReaction",
    "useDerivedValue",
    "useAnimatedScrollHandler",
  ]);
  return {
    visitor: {
      CallExpression({ node }) {
        const name = node.callee.name;
        if (!hooks.has(name)) return;
        const index = name === "useAnimatedReaction" ? 2 : 1;
        const args = node.arguments;
        if (
          args.length === index + 1 &&
          args[index].type === "ArrayExpression"
        ) {
          args.pop();
        }
      },
    },
  };
}

module.exports = function (api) {
  const platform = api.caller((caller) => caller?.platform);
  return {
    presets: ["babel-preset-expo"],
    overrides:
      platform === "android" || platform === "ios"
        ? [
            {
              test: /[\\/]@gorhom[\\/]bottom-sheet[\\/]src[\\/]/,
              plugins: [nativeSheetHooks],
            },
          ]
        : [],
  };
};
