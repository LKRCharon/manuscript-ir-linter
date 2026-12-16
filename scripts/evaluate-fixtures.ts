#!/usr/bin/env bun
import { readFile } from "node:fs/promises";
import process from "node:process";
import {
  ACTIVE_PROFILES,
  analyzeProse,
  type ActiveProseProfile,
  type ProseIssueKind,
} from "../src/prose";

const defaultFixture = new URL("../fixtures/logic-cases.json", import.meta.url);
const usage = `Manuscript IR Linter — Prose Rule Regression Evaluator

Usage:
  bun run evaluate
  bun run evaluate -- --json
  bun run evaluate -- path/to/fixtures.json`;

interface FixtureCase {
  id: string;
  label?: string;
  profile: ActiveProseProfile;
  text: string;
  expectedKinds?: ProseIssueKind[];
  forbiddenKinds?: ProseIssueKind[];
}

function fail(message: string): never {
  process.stderr.write(`${message}\n\n${usage}\n`);
  process.exit(2);
}

function parseArgs(args: string[]): { json: boolean; fixture: string | URL } {
  let json = false;
  let fixture: string | URL = defaultFixture;
  for (const arg of args) {
    if (arg === "--json") json = true;
    else if (arg === "--help" || arg === "-h") {
      process.stdout.write(`${usage}\n`);
      process.exit(0);
    } else if (arg.startsWith("-")) fail(`Unrecognized option: ${arg}`);
    else if (fixture !== defaultFixture)
      fail("Only one fixture file can be specified.");
    else fixture = arg;
  }
  return { json, fixture };
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const fixtureText = await readFile(options.fixture, "utf8");
  const fixture = JSON.parse(fixtureText) as { cases?: FixtureCase[] };
  if (!Array.isArray(fixture.cases))
    fail("Fixture JSON must contain a cases array.");

  const results = fixture.cases.map((testCase) => {
    if (!testCase.id || typeof testCase.text !== "string")
      fail("Every fixture case requires id and text.");
    if (!ACTIVE_PROFILES.includes(testCase.profile))
      fail(`${testCase.id} uses unknown profile: ${testCase.profile}`);
    const analysis = analyzeProse(testCase.text, testCase.profile);
    const detected = unique(analysis.issues.map((issue) => issue.kind));
    const expected = unique(testCase.expectedKinds ?? []);
    const forbidden = unique(testCase.forbiddenKinds ?? []);
    const missing = expected.filter((kind) => !detected.includes(kind));
    const forbiddenHits = forbidden.filter((kind) => detected.includes(kind));
    return {
      id: testCase.id,
      label: testCase.label ?? testCase.id,
      profile: testCase.profile,
      expected,
      forbidden,
      detected,
      missing,
      forbiddenHits,
      pass: missing.length === 0 && forbiddenHits.length === 0,
    };
  });

  const failed = results.filter((result) => !result.pass);
  const kinds = unique(
    results.flatMap((result) => [
      ...result.expected,
      ...result.forbidden,
      ...result.detected,
    ]),
  ).sort();
  const byKind = Object.fromEntries(
    kinds.map((kind) => [
      kind,
      {
        expectedCases: results.filter((r) => r.expected.includes(kind)).length,
        detectedCases: results.filter((r) => r.detected.includes(kind)).length,
        forbiddenHits: results.filter((r) => r.forbiddenHits.includes(kind))
          .length,
      },
    ]),
  );
  const summary = {
    fixture:
      typeof options.fixture === "string"
        ? options.fixture
        : "fixtures/logic-cases.json",
    total: results.length,
    passed: results.length - failed.length,
    failed: failed.length,
    byKind,
    results,
  };

  if (options.json) {
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  } else {
    results.forEach((result) => {
      const status = result.pass ? "PASS" : "FAIL";
      const detected =
        result.detected.length > 0 ? result.detected.join(", ") : "none";
      const details = result.pass
        ? ""
        : ` · missing=${result.missing.join(",") || "none"} forbidden=${result.forbiddenHits.join(",") || "none"}`;
      process.stdout.write(
        `${status} ${result.id} · detected=${detected}${details}\n`,
      );
    });
    process.stdout.write(
      `\n${summary.passed}/${summary.total} fixture cases passed. This is a deterministic rule regression check, not an accuracy benchmark.\n`,
    );
    process.stdout.write(
      "Rule counts are case counts only (expected / detected / forbidden hits):\n",
    );
    Object.entries(byKind).forEach(([kind, counts]) =>
      process.stdout.write(
        `  ${kind}: ${counts.expectedCases} / ${counts.detectedCases} / ${counts.forbiddenHits}\n`,
      ),
    );
  }
  if (failed.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Evaluation failed: ${message}\n`);
  process.exitCode = 1;
});
