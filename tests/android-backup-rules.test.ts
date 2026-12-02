import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { XML } from "expo/config-plugins";

import { z } from "zod";

const withPrivateBackup = require("../plugins/with-private-backup");

test("Android backup rules identify the iOS transport and exclude private storage on every transport", async (t) => {
  const platformProjectRoot = await mkdtemp(join(tmpdir(), "hub-backup-test-"));
  t.after(() => rm(platformProjectRoot, { recursive: true, force: true }));

  const config = withPrivateBackup({ name: "Hub", slug: "hub" });
  await config.mods.android.dangerous({ ...config, modRequest: { platformProjectRoot } });

  const file = join(platformProjectRoot, "app/src/main/res/xml/hub_data_extraction_rules.xml");
  const sectionSchema = z.object({
    $: z.object({ platform: z.string() }).optional(),
    exclude: z.array(z.object({ $: z.object({ domain: z.string(), path: z.string() }) })),
  });
  const xml = await XML.readXMLAsync({ path: file });
  const rules = z.record(z.string(), z.tuple([sectionSchema])).parse(xml["data-extraction-rules"]);
  assert.equal(rules["cross-platform-transfer"][0].$?.platform, "ios");
  const domains = [
    "database", "device_database", "device_file", "device_root", "device_sharedpref",
    "external", "file", "root", "sharedpref",
  ];
  for (const transport of ["cloud-backup", "device-transfer", "cross-platform-transfer"]) {
    const [section] = rules[transport];
    const exclusions = section.exclude.map(({ $ }) => {
      assert.equal($.path, ".");
      return $.domain;
    });
    assert.deepEqual(exclusions.sort(), domains);
  }
});
