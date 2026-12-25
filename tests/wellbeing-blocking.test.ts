import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const plugin = require("../plugins/with-wellbeing-blocking.js") as {
  blockingMode(env: Record<string, string | undefined>): string | null;
  applyBlocking(manifest: Manifest, mode: string | null): Manifest;
};

type Node = { $: Record<string, string>; [key: string]: unknown };
type Manifest = {
  manifest: {
    $: Record<string, string>;
    "uses-permission"?: Node[];
    application: { $: Record<string, string>; service?: Node[]; receiver?: Node[] }[];
  };
};

function manifest(): Manifest {
  return {
    manifest: {
      $: { "xmlns:android": "http://schemas.android.com/apk/res/android" },
      "uses-permission": [
        { $: { "android:name": "android.permission.INTERNET" } },
        { $: { "android:name": "android.permission.SYSTEM_ALERT_WINDOW" } },
      ],
      application: [{ $: { "android:name": ".MainApplication" } }],
    },
  };
}

const names = (nodes: Node[] | undefined) => (nodes ?? []).map(node => node.$["android:name"]);
const sensitive = /ACCESSIBILITY|NOTIFICATION_LISTENER|SMS/;

test("blocking mode follows the EAS profile env", () => {
  assert.equal(plugin.blockingMode({}), null);
  assert.equal(plugin.blockingMode({ WELLBEING_APP_BLOCKING: "0" }), null);
  assert.equal(plugin.blockingMode({ WELLBEING_APP_BLOCKING: "1" }), "overlay");
  assert.equal(
    plugin.blockingMode({ WELLBEING_APP_BLOCKING: "1", WELLBEING_BLOCKING_MODE: "accessibility" }),
    "accessibility",
  );
});

test("overlay blocking declares no Play Protect sensitive components", () => {
  const result = plugin.applyBlocking(manifest(), "overlay").manifest;
  const app = result.application[0];
  assert.deepEqual(names(app.service), ["app.minimal.wellbeing.UsageLimitMonitorService"]);
  assert.equal(app.service?.[0].$["android:foregroundServiceType"], "specialUse");
  assert.deepEqual(names(app.receiver), ["app.minimal.wellbeing.UsageLimitMonitorBootReceiver"]);
  const permissions = result["uses-permission"] ?? [];
  assert.ok(names(permissions).includes("android.permission.SYSTEM_ALERT_WINDOW"));
  assert.ok(names(permissions).includes("android.permission.FOREGROUND_SERVICE_SPECIAL_USE"));
  assert.ok(permissions.every(permission => permission.$["tools:node"] !== "remove"));
  assert.doesNotMatch(JSON.stringify(result), sensitive);
});

test("no blocking removes the overlay permission and both blockers", () => {
  const result = plugin.applyBlocking(manifest(), null).manifest;
  assert.equal(result.application[0].service?.length ?? 0, 0);
  assert.equal(result.application[0].receiver, undefined);
  const overlay = (result["uses-permission"] ?? [])
    .filter(permission => permission.$["android:name"] === "android.permission.SYSTEM_ALERT_WINDOW");
  assert.deepEqual(overlay.map(permission => permission.$["tools:node"]), ["remove"]);
  assert.equal(result.$["xmlns:tools"], "http://schemas.android.com/tools");
  assert.doesNotMatch(JSON.stringify(result), sensitive);
});

test("legacy accessibility mode keeps the original service", () => {
  const result = plugin.applyBlocking(manifest(), "accessibility").manifest;
  assert.deepEqual(names(result.application[0].service), ["app.minimal.wellbeing.LimitRestrictionService"]);
  assert.match(JSON.stringify(result), /BIND_ACCESSIBILITY_SERVICE/);
});

test("applying twice does not duplicate entries", () => {
  const once = plugin.applyBlocking(manifest(), "overlay");
  const twice = plugin.applyBlocking(once, "overlay").manifest;
  assert.equal(twice.application[0].service?.length, 1);
  assert.equal(names(twice["uses-permission"]).filter(name => name.endsWith("SYSTEM_ALERT_WINDOW")).length, 1);
});
