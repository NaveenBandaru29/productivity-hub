const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");

const serviceClass = "app.minimal.wellbeing.LimitRestrictionService";

module.exports = function withWellbeingBlocking(config) {
  const includeBlocking = process.env.WELLBEING_APP_BLOCKING === "1";
  return withAndroidManifest(config, mod => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    const services = (app.service ?? []).filter(service => service.$["android:name"] !== serviceClass);

    if (includeBlocking) {
      services.push({
        $: {
          "android:name": serviceClass,
          "android:exported": "true",
          "android:label": "@string/wellbeing_restriction_name",
          "android:permission": "android.permission.BIND_ACCESSIBILITY_SERVICE",
        },
        "intent-filter": [{
          action: [{ $: { "android:name": "android.accessibilityservice.AccessibilityService" } }],
        }],
        "meta-data": [{
          $: {
            "android:name": "android.accessibilityservice",
            "android:resource": "@xml/wellbeing_restriction_service",
          },
        }],
      });
    }
    app.service = services;
    return mod;
  });
};
