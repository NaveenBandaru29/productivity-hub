const { AndroidConfig, withAndroidManifest, withDangerousMod } = require("expo/config-plugins");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");

// Exclude private app storage from Android transports, including OEM device transfers.
// The in-app JSON export is the supported path for moving portable records.
const domains = [
  "root", "file", "database", "sharedpref", "external",
  "device_root", "device_file", "device_database", "device_sharedpref",
];

module.exports = function withPrivateBackup(config) {
  config = withAndroidManifest(config, mod => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    app.$["android:fullBackupContent"] = "false";
    app.$["android:dataExtractionRules"] = "@xml/hub_data_extraction_rules";
    return mod;
  });
  return withDangerousMod(config, ["android", async mod => {
    const directory = path.join(mod.modRequest.platformProjectRoot, "app/src/main/res/xml");
    const rules = ["cloud-backup", "device-transfer", "cross-platform-transfer"].map(transport => [
      transport === "cross-platform-transfer" ? '  <cross-platform-transfer platform="ios">' : `  <${transport}>`,
      ...domains.map(domain => `    <exclude domain="${domain}" path="." />`),
      `  </${transport}>`,
    ].join("\n"));
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, "hub_data_extraction_rules.xml"),
      ["<?xml version=\"1.0\" encoding=\"utf-8\"?>", "<data-extraction-rules>", ...rules,
        "</data-extraction-rules>", ""].join("\n"));
    return mod;
  }]);
};
