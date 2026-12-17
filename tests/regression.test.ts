import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkSnapshot, compareRegression, saveSnapshot } from "../src/regression";

test("detects repeated numeric claim drift and ignores a single numeric edit", () => {
  const base = "# Results\n\nAccuracy is 98.2%.\n\nTable 1 reports accuracy 98.2%.";
  const changed = "# Results\n\nAccuracy is 98.2%.\n\nTable 1 reports accuracy 91.7%.";
  expect(compareRegression(base, changed).diagnostics.map(d => d.code)).toContain("NUMERIC_CLAIM_MISMATCH");
  expect(compareRegression("Accuracy is 98.2%.", "Accuracy is 91.7%.").diagnostics).toHaveLength(0);
});

test("detects removed commitments and definitions", () => {
  const base = '<!-- ir:concept id=qsr term="QSR" -->\n<!-- ir:promise id=eval text="report results" -->\nQSR is defined here.';
  const head = "QSR is used here.";
  const codes = compareRegression(base, head).diagnostics.map(d => d.code);
  expect(codes).toContain("DEFINITION_REMOVED");
  expect(codes).toContain("COMMITMENT_REMOVED");
});

test("snapshot check reports introduced diagnostics only", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mil-regression-"));
  const path = join(dir, "base.md"); const snap = join(dir, ".mil", "snapshot.json");
  const base = "Accuracy is 98.2%.\nTable accuracy 98.2%.";
  const head = "Accuracy is 98.2%.\nTable accuracy 91.7%.";
  await writeFile(path, base); await saveSnapshot(snap, path, base);
  const report = await checkSnapshot(snap, path, head, true);
  expect(report.mode).toBe("check"); expect(report.only_new).toBe(true); expect(report.diagnostics[0]?.status).toBe("introduced");
  expect(JSON.parse(readFileSync(snap, "utf8")).schema_version).toBe("0.1.0");
});
