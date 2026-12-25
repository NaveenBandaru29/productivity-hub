const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");

// Legacy blocker: an Accessibility service. Play Protect blocks sideloaded installs of any
// app that declares one, so it is only used when WELLBEING_BLOCKING_MODE=accessibility.
const serviceClass = "app.minimal.wellbeing.LimitRestrictionService";

// Default blocker: Usage Access + a "display over other apps" screen, run by a foreground service.
const monitorClass = "app.minimal.wellbeing.UsageLimitMonitorService";
const bootReceiverClass = "app.minimal.wellbeing.UsageLimitMonitorBootReceiver";
const overlayPermission = "android.permission.SYSTEM_ALERT_WINDOW";
const monitorPermissions = [
  overlayPermission,
  "android.permission.FOREGROUND_SERVICE",
  "android.permission.FOREGROUND_SERVICE_SPECIAL_USE",
  "android.permission.RECEIVE_BOOT_COMPLETED",
];

/** "overlay", "accessibility" or null (no blocking), from the build environment. */
function blockingMode(env = process.env) {
  if (env.WELLBEING_APP_BLOCKING !== "1") return null;
  return env.WELLBEING_BLOCKING_MODE === "accessibility" ? "accessibility" : "overlay";
}

function legacyAccessibilityService() {
  return {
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
  };
}

function monitorService() {
  return {
    $: {
      "android:name": monitorClass,
      "android:exported": "false",
      "android:foregroundServiceType": "specialUse",
    },
    property: [{
      $: {
        "android:name": "android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE",
        "android:value": "Shows a full-screen block over apps whose user-chosen daily time limit is reached.",
      },
    }],
  };
}

function bootReceiver() {
  return {
    $: { "android:name": bootReceiverClass, "android:exported": "true" },
    "intent-filter": [{
      action: [
        { $: { "android:name": "android.intent.action.BOOT_COMPLETED" } },
        { $: { "android:name": "android.intent.action.MY_PACKAGE_REPLACED" } },
      ],
    }],
  };
}

function applyBlocking(manifest, mode) {
  const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
  const ours = [serviceClass, monitorClass];
  app.service = (app.service ?? []).filter(service => !ours.includes(service.$["android:name"]));
  app.receiver = (app.receiver ?? []).filter(receiver => receiver.$["android:name"] !== bootReceiverClass);
  if (mode === "accessibility") app.service.push(legacyAccessibilityService());
  if (mode === "overlay") {
    app.service.push(monitorService());
    app.receiver.push(bootReceiver());
  }
  if (app.receiver.length === 0) delete app.receiver;

  // Expo's template declares SYSTEM_ALERT_WINDOW. Keep it only for the overlay blocker.
  AndroidConfig.Manifest.ensureToolsAvailable(manifest);
  const permissions = (manifest.manifest["uses-permission"] ?? [])
    .filter(permission => permission.$["android:name"] !== overlayPermission);
  if (mode === "overlay") {
    for (const name of monitorPermissions) {
      if (!permissions.some(permission => permission.$["android:name"] === name)) {
        permissions.push({ $: { "android:name": name } });
      }
    }
  } else {
    permissions.push({ $: { "android:name": overlayPermission, "tools:node": "remove" } });
  }
  manifest.manifest["uses-permission"] = permissions;
  return manifest;
}

module.exports = function withWellbeingBlocking(config) {
  const mode = blockingMode();
  return withAndroidManifest(config, mod => {
    mod.modResults = applyBlocking(mod.modResults, mode);
    return mod;
  });
};
module.exports.blockingMode = blockingMode;
module.exports.applyBlocking = applyBlocking;
