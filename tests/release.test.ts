import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { version } from "../package.json";
import { classifySentenceRole } from "../src/discourse";
import {
  compareToBlueprint,
  prepareDeepAuditPacket,
  validateDeepLogicAudit,
} from "../src/index";
import { handleJsonRpcMessage } from "../src/mcp";
import { DEEP_AUDIT_SAMPLE_ZH } from "../src/deep-sample";
import { sourceStatus } from "../src/binding";

const text =
  "在 100 个样本中，基线准确率为 80%，本方法为 75%。因此，本方法的准确率高于基线。";
const cli = (...args: string[]) =>
  execFileSync("node", ["bin/manuscript-ir-linter.mjs", ...args], {
    input: text,
    encoding: "utf8",
  });
async function call(name: string, args: Record<string, unknown>) {
  const r = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name, arguments: args },
  });
  return (r?.result as any).structuredContent;
}

test("package version is shared by help and built CLI", () => {
  expect(cli("--version").trim()).toBe(version);
  expect(cli("--help")).toContain("v" + version);
  expect(cli()).toContain("v" + version);
});
test("a structurally complete argument cannot certify its numbers", async () => {
  const report = JSON.parse(cli("--json"));
  expect(report.checks.evidence_consistency).toBe("UNKNOWN");
  expect(report.checks.semantic_review).toBe("UNKNOWN");
  expect(report.checks.argument_signals.claims).toBeGreaterThan(0);
  expect(cli("--summary-only")).not.toContain("/100");
  expect(
    JSON.parse(cli("--profile", "off", "--json")).checks.argument_signals,
  ).toBeNull();
  expect((await call("lint_manuscript", { content: text })).checks).toEqual(
    report.checks,
  );
});
test("no applicable dimensions and a missing applicable dimension differ", () => {
  const plain = "# Notes\n\nA quiet afternoon.";
  const code = plain + "\n\n```js\nfoo()\n```";
  const report = compareToBlueprint(plain, plain);
  expect(report.alignment_score).toBeNull();
  expect(JSON.stringify(report)).not.toContain("null/100");
  expect(compareToBlueprint(code, plain).alignment_score).toBe(0);
  expect(compareToBlueprint(code, code).alignment_score).toBe(100);
});
test("unsupported sentences stay neutral even after a known role", () => {
  expect(classifySentenceRole("A quiet afternoon.", "evidence")).toMatchObject({
    role: "unknown",
    source: "rule",
    score: 0,
  });
  expect(classifySentenceRole("The algorithm runs.")).toMatchObject({
    role: "mechanism",
    source: "rule",
    reason: "algorithm",
  });
});
test("audit binding covers both full inputs and survives validation", async () => {
  const { binding } = prepareDeepAuditPacket({
    targetContent: text,
    exemplarContent: "sample",
  });
  expect(binding.source_sha256).toBe(
    createHash("sha256").update(text).digest("hex"),
  );
  const audit = { ...DEEP_AUDIT_SAMPLE_ZH, binding };
  const saved = validateDeepLogicAudit(audit).audit!;
  expect(sourceStatus(saved, text, "sample")).toBe("MATCH");
  expect(sourceStatus(saved, text)).toBe("UNVERIFIED");
  expect(sourceStatus(saved, text + "!", "sample")).toBe("STALE");
  expect(sourceStatus(saved, text, "changed")).toBe("STALE");
  expect(sourceStatus(DEEP_AUDIT_SAMPLE_ZH, text, "sample")).toBe("UNVERIFIED");
  expect(validateDeepLogicAudit({ ...audit, binding: {} }).valid).toBe(false);
  expect(
    (
      await call("save_deep_logic_audit", {
        audit,
        target_content: text,
        exemplar_content: "changed",
      })
    ).source_status,
  ).toBe("STALE");
});
