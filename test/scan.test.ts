import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { isRebuildable, scan } from "../src/scan.ts";

let root: string;

before(async () => {
  root = await mkdtemp(join(tmpdir(), "disk-report-"));
  await mkdir(join(root, "app", "node_modules"), { recursive: true });
  await mkdir(join(root, "photos", "build"), { recursive: true });
  await writeFile(join(root, "app", "package.json"), "{}");
  await writeFile(join(root, "app", "node_modules", "lib.js"), "x".repeat(100));
  await writeFile(join(root, "photos", "a.jpg"), "same content");
  await writeFile(join(root, "photos", "build", "b.jpg"), "same content");
  await writeFile(join(root, "photos", "c.jpg"), "other stuff!");
});

after(() => rm(root, { recursive: true, force: true }));

test("a build folder counts only next to a project file", () => {
  assert.equal(isRebuildable("build", new Set(["package.json"])), true);
  assert.equal(isRebuildable("build", new Set(["a.jpg"])), false);
});

test("reports rebuildable folders and identical files", async () => {
  const report = await scan(root, 1);
  assert.deepEqual(report.rebuildable, [{ path: join(root, "app", "node_modules"), size: 100 }]);
  assert.equal(report.duplicates.length, 1);
  assert.equal(report.duplicates[0].length, 2);
});
