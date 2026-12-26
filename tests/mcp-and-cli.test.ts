import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { handleJsonRpcMessage } from "../src/mcp";
import { ADAPT_SAMPLE_ZH } from "../src/adapt-sample";
import { DEEP_AUDIT_SAMPLE_ZH } from "../src/deep-sample";
import {
  classifyParagraphSentences,
  compareToBlueprint,
  extractLogicBlueprint,
  validateDeepLogicAudit,
} from "../src/index";

const ROOT = resolve(import.meta.dir, "..");
const CLI_BIN = join(ROOT, "bin/manuscript-ir-linter.mjs");
const MCP_BIN = join(ROOT, "bin/manuscript-ir-linter-mcp.mjs");
const DEMO_IR = join(ROOT, "examples/demo.json");

describe("MCP server protocol & tools", () => {
  test("handles initialize, ping, notifications, and lists tools/resources/prompts", async () => {
    const init = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-03-26" },
    });
    expect(init?.result).toBeDefined();
    expect((init?.result as { protocolVersion: string }).protocolVersion).toBe(
      "2025-03-26",
    );

    const notif = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      method: "notifications/initialized",
    });
    expect(notif).toBeNull();

    const ping = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 2,
      method: "ping",
    });
    expect(ping?.result).toEqual({});

    const toolsRes = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/list",
    });
    const toolNames = (
      toolsRes?.result as { tools: Array<{ name: string }> }
    ).tools.map((t) => t.name);
    expect(toolNames).toEqual([
      "lint_manuscript",
      "compile_markdown_to_ir",
      "analyze_impact",
      "export_audit_report",
      "list_rules",
      "extract_logic_blueprint",
      "compare_to_blueprint",
      "prepare_deep_logic_packet",
      "save_deep_logic_audit",
      "writing_harness",
    ]);

    const resourcesRes = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 4,
      method: "resources/list",
    });
    expect(
      (resourcesRes?.result as { resources: unknown[] }).resources.length,
    ).toBe(5);

    const promptsRes = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 5,
      method: "prompts/list",
    });
    expect((promptsRes?.result as { prompts: unknown[] }).prompts.length).toBe(
      5,
    );
  });

  test("executes all 5 MCP tools and reads resources & prompts", async () => {
    // 1. lint_manuscript on demo.json with layer filter
    const lintRes = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 10,
      method: "tools/call",
      params: {
        name: "lint_manuscript",
        arguments: {
          file_path: DEMO_IR,
          profile: "balanced",
          layer: "all",
          min_severity: "warning",
        },
      },
    });
    const lintPayload = (
      lintRes?.result as {
        structuredContent: {
          summary: { errors: number; warnings: number };
          findings: Array<{ code: string }>;
        };
      }
    ).structuredContent;
    expect(lintPayload.summary.errors).toBe(1);
    expect(lintPayload.findings.some((f) => f.code === "BANNED_ALIAS_USED")).toBe(
      true,
    );
    expect(
      lintPayload.findings.some((f) => f.code === "PROSE_EVIDENCE_GAP"),
    ).toBe(true);

    // 2. compile_markdown_to_ir
    const compileRes = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 11,
      method: "tools/call",
      params: {
        name: "compile_markdown_to_ir",
        arguments: {
          content: "# Test Doc\n\n## Ch1\n<!-- ir:scope A -->\n\nHello world.",
        },
      },
    });
    const ir = (
      compileRes?.result as {
        structuredContent: { ir_version: string; document: { title: string } };
      }
    ).structuredContent;
    expect(ir.ir_version).toBe("0.2.0");
    expect(ir.document.title).toBe("Test Doc");

    // 3. analyze_impact
    const impactRes = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 12,
      method: "tools/call",
      params: {
        name: "analyze_impact",
        arguments: {
          file_path: DEMO_IR,
          target_id: "theft-attack",
          target_kind: "concept",
        },
      },
    });
    const impact = (
      impactRes?.result as { structuredContent: { count: number } }
    ).structuredContent;
    expect(impact.count).toBeGreaterThan(0);

    // 4. export_audit_report to temp file
    const dir = mkdtempSync(join(tmpdir(), "mir-mcp-"));
    const htmlPath = join(dir, "report.html");
    try {
      const exportRes = await handleJsonRpcMessage({
        jsonrpc: "2.0",
        id: 13,
        method: "tools/call",
        params: {
          name: "export_audit_report",
          arguments: {
            file_path: DEMO_IR,
            output_path: htmlPath,
          },
        },
      });
      const exported = (
        exportRes?.result as { structuredContent: { written: boolean } }
      ).structuredContent;
      expect(exported.written).toBe(true);
      expect(readFileSync(htmlPath, "utf8")).toContain("CONCEPT_USED_BEFORE_DEFINITION");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }

    // 5. list_rules
    const rulesRes = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 14,
      method: "tools/call",
      params: {
        name: "list_rules",
        arguments: { layer: "prose", profile: "technical" },
      },
    });
    const rules = (
      rulesRes?.result as {
        structuredContent: { rules: Array<{ code: string }> };
      }
    ).structuredContent.rules;
    expect(rules.some((r) => r.code === "PROSE_REFERENCE_GAP")).toBe(true);

    // Resources & prompts
    const schemaRes = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 15,
      method: "resources/read",
      params: { uri: "manuscript-ir://schema/ir-0.2.0" },
    });
    expect(
      (
        schemaRes?.result as { contents: Array<{ text: string }> }
      ).contents[0].text,
    ).toContain("Manuscript IR 0.2.0");

    const promptRes = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 16,
      method: "prompts/get",
      params: {
        name: "plan_safe_edit",
        arguments: { file_path: "demo.json", target_id: "theft-attack" },
      },
    });
    expect(
      (
        promptRes?.result as {
          messages: Array<{ content: { text: string } }>;
        }
      ).messages[0].content.text,
    ).toContain("analyze_impact");
  });

  test("built stdio MCP binary responds cleanly over stdin/stdout via Node", () => {
    const requests = [
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-03-26" },
      }),
      JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
      JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "lint_manuscript",
          arguments: {
            content: "这个方案能够显著提升效率，因此值得马上推广。",
            profile: "balanced",
          },
        },
      }),
    ].join("\n") + "\n";

    const proc = spawnSync("node", [MCP_BIN], {
      input: requests,
      encoding: "utf8",
    });
    expect(proc.status).toBe(0);
    const lines = proc.stdout.trim().split("\n").map((l) => JSON.parse(l));
    expect(lines.length).toBe(2); // notification produces no response
    expect(lines[0].result.serverInfo.name).toBe("manuscript-ir-linter");
    expect(
      lines[1].result.structuredContent.findings.some(
        (f: { code: string }) => f.code === "PROSE_CAUSAL_JUMP",
      ),
    ).toBe(true);
  });
});

describe("built CLI binary end-to-end", () => {
  test("supports rules, markdown format, layer/severity filters, and --fail-on", () => {
    const rulesRun = spawnSync("node", [CLI_BIN, "rules", "--json"], {
      encoding: "utf8",
    });
    expect(rulesRun.status).toBe(0);
    const rulesJson = JSON.parse(rulesRun.stdout) as { count: number };
    expect(rulesJson.count).toBeGreaterThan(15);

    const mdRun = spawnSync(
      "node",
      [
        CLI_BIN,
        "lint",
        "--format",
        "markdown",
        "--layer",
        "structure",
        "--min-severity",
        "error",
        "--fail-on",
        "error",
        DEMO_IR,
      ],
      { encoding: "utf8" },
    );
    expect(mdRun.status).toBe(1); // demo.json has 1 structure error
    expect(mdRun.stdout).toContain("CONCEPT_USED_BEFORE_DEFINITION");
    expect(mdRun.stdout).not.toContain("PROSE_EVIDENCE_GAP");

    // Also verify `manuscript-ir-linter mcp` subcommand works over stdio
    const mcpSub = spawnSync("node", [CLI_BIN, "mcp"], {
      input:
        JSON.stringify({ jsonrpc: "2.0", id: 9, method: "ping" }) + "\n",
      encoding: "utf8",
    });
    expect(mcpSub.status).toBe(0);
    expect(JSON.parse(mcpSub.stdout.trim())).toEqual({
      jsonrpc: "2.0",
      id: 9,
      result: {},
    });
  });

  test("extract_logic_blueprint & compare_to_blueprint work via engine and MCP", async () => {
    const bp = extractLogicBlueprint(ADAPT_SAMPLE_ZH.exemplarText, {
      sectionFilter: "实践与应用",
    });
    expect(bp.source_kind).toBe("latex");
    expect(bp.telemetry.code_blocks).toBeGreaterThanOrEqual(7);
    expect(bp.telemetry.output_blocks).toBeGreaterThanOrEqual(2);
    expect(bp.telemetry.figures).toBeGreaterThanOrEqual(3);
    expect(bp.move_sequence).toContain("cli_walkthrough");
    expect(bp.move_sequence).toContain("calibration");
    expect(bp.move_sequence).toContain("interactive_demo");

    const report = compareToBlueprint(
      ADAPT_SAMPLE_ZH.exemplarText,
      ADAPT_SAMPLE_ZH.targetText,
      { sectionFilter: "实践与应用" },
    );
    expect(report.alignment_score).toBeLessThan(70);
    expect(report.coverage.missing).toBeGreaterThanOrEqual(3);
    expect(report.actions.some((a) => a.kind === "cli_walkthrough")).toBe(true);
    expect(report.actions.some((a) => a.kind === "output_example")).toBe(true);
    expect(report.actions.some((a) => a.kind === "calibration")).toBe(true);

    const mcpAdapt = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 21,
      method: "tools/call",
      params: {
        name: "compare_to_blueprint",
        arguments: {
          exemplar_content: ADAPT_SAMPLE_ZH.exemplarText,
          target_content: ADAPT_SAMPLE_ZH.targetText,
          section_filter: "实践与应用",
        },
      },
    });
    const mcpPayload = (
      mcpAdapt?.result as { structuredContent: { alignment_score: number } }
    ).structuredContent;
    expect(mcpPayload.alignment_score).toBe(report.alignment_score);

    // v0.4.0 sentence-level 7-role discourse classification & clean single-role tagging
    const multi = classifyParagraphSentences(
      "以下是一次实测输出示例，z_score 从 5.09 降至 1.67。这说明改写攻击显著削弱了水印信号。需要注意的是，单次检测分数并不能代替系统性的误报率评估。",
      "paragraph",
    );
    expect(multi.sentences.length).toBe(3);
    expect(multi.sentences[0].role).toBe("evidence");
    expect(multi.sentences[1].role).toBe("interpretation");
    expect(multi.sentences[2].role).toBe("caveat");

    // Ch.6 opening intro paragraph must NOT be polluted with setup_install/interactive_demo/case_study tags
    // and must NOT split URLs like https://github.com/... across sentences
    expect(bp.blocks[0].primary_role).toBe("motivation");
    expect(bp.blocks[0].moves).toEqual(["overview"]);
    expect(bp.blocks[0].sentences.length).toBe(2);
    expect(bp.blocks[0].sentences[1].role).toBe("motivation");
    expect(bp.discourse.counts.interpretation).toBeGreaterThanOrEqual(2);
    expect(bp.discourse.total_units).toBeGreaterThan(20);
    expect(bp.chains.code_to_evidence_rate ?? 0).toBeGreaterThanOrEqual(0.5);
    expect(bp.chains.grounding_ratio).toBeGreaterThan(0.2);
  });

  test("deep semantic logic MCP protocol (prepare_deep_logic_packet + save_deep_logic_audit + CLI)", async () => {
    // 1. Validate built-in sample
    const sampleCheck = validateDeepLogicAudit(DEEP_AUDIT_SAMPLE_ZH);
    expect(sampleCheck.valid).toBe(true);
    expect(sampleCheck.stats?.implicit_units).toBeGreaterThanOrEqual(2);
    expect(sampleCheck.stats?.support_edges).toBeGreaterThanOrEqual(8);

    // 2. MCP prepare_deep_logic_packet (adapt mode)
    const pktRes = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 30,
      method: "tools/call",
      params: {
        name: "prepare_deep_logic_packet",
        arguments: {
          exemplar_content: ADAPT_SAMPLE_ZH.exemplarText,
          target_content: ADAPT_SAMPLE_ZH.targetText,
          section_filter: "实践与应用",
        },
      },
    });
    const pkt = (
      pktRes?.result as {
        structuredContent: {
          mode: string;
          units: Array<{ id: string; doc: string }>;
        };
      }
    ).structuredContent;
    expect(pkt.mode).toBe("adapt");
    expect(pkt.units.some((u) => u.id === "E1" && u.doc === "exemplar")).toBe(true);
    expect(pkt.units.some((u) => u.id === "T1" && u.doc === "target")).toBe(true);

    // 3. MCP save_deep_logic_audit writes validated JSON + offline HTML
    const dir = mkdtempSync(join(tmpdir(), "mir-deep-"));
    const jsonOut = join(dir, "deep-logic-audit.json");
    const htmlOut = join(dir, "deep-logic-report.html");
    try {
      const saveRes = await handleJsonRpcMessage({
        jsonrpc: "2.0",
        id: 31,
        method: "tools/call",
        params: {
          name: "save_deep_logic_audit",
          arguments: {
            audit: DEEP_AUDIT_SAMPLE_ZH,
            output_json_path: jsonOut,
            output_html_path: htmlOut,
          },
        },
      });
      const saved = (
        saveRes?.result as {
          structuredContent: { valid: boolean; written_json: string; written_html: string };
        }
      ).structuredContent;
      expect(saved.valid).toBe(true);
      expect(readFileSync(jsonOut, "utf8")).toContain("mil_deep_logic_audit");
      expect(readFileSync(htmlOut, "utf8")).toContain("深度语义漏洞");

      // 4. Reject invalid role cleanly
      const badRes = await handleJsonRpcMessage({
        jsonrpc: "2.0",
        id: 32,
        method: "tools/call",
        params: {
          name: "save_deep_logic_audit",
          arguments: {
            audit: { ...DEEP_AUDIT_SAMPLE_ZH, discourse_units: [{ id: "T1", doc: "target", section: "S", text: "Hi", role: "bogus" }] },
          },
        },
      });
      expect((badRes?.result as { isError?: boolean }).isError).toBe(true);

      // 5. CLI validate-deep
      const cliVal = spawnSync("node", [CLI_BIN, "validate-deep", jsonOut], {
        encoding: "utf8",
      });
      expect(cliVal.status).toBe(0);
      expect(JSON.parse(cliVal.stdout).valid).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("detects structural order inversions and supports conditional optional modules (--no-frontend)", () => {
    // 1. Conditional module adaptation: marking interactive_demo as N/A removes missing penalty & raises score
    const baseReport = compareToBlueprint(
      ADAPT_SAMPLE_ZH.exemplarText,
      ADAPT_SAMPLE_ZH.targetText,
      { sectionFilter: "实践与应用" },
    );
    const noFrontendReport = compareToBlueprint(
      ADAPT_SAMPLE_ZH.exemplarText,
      ADAPT_SAMPLE_ZH.targetText,
      { sectionFilter: "实践与应用", optionalMoves: ["interactive_demo"] },
    );
    expect(noFrontendReport.coverage.not_applicable).toBe(1);
    expect(noFrontendReport.coverage.missing).toBe(baseReport.coverage.missing - 1);
    expect(noFrontendReport.alignment_score).toBeGreaterThan(baseReport.alignment_score);
    expect(
      noFrontendReport.move_matrix.find((r) => r.kind === "interactive_demo")
        ?.status,
    ).toBe("not_applicable");
    expect(
      noFrontendReport.actions.some((a) => a.kind === "interactive_demo"),
    ).toBe(false);
    expect(noFrontendReport.ai_prompt_zh).toContain("不适用");

    // 2. Order inversion detection: putting interactive_demo BEFORE cli_walkthrough/python_api triggers P0 order action
    const invertedTarget = `# 实践与应用

## 在线演示功能

启动前端在线演示界面，浏览器访问 http://127.0.0.1:8000/，支持预设回放与实时模型工作台。

## 代码调用功能

命令行调用入口：

\`\`\`bash
marksec-toolkit generate --method KGW --prompt "test"
\`\`\`

Python 代码示例：

\`\`\`python
from marksec import Watermarker
wm = Watermarker(method="KGW")
wm.generate_text("test")
\`\`\`
`;
    const invReport = compareToBlueprint(
      ADAPT_SAMPLE_ZH.exemplarText,
      invertedTarget,
      { sectionFilter: "实践与应用" },
    );
    expect(invReport.order_inversions.length).toBeGreaterThanOrEqual(1);
    expect(
      invReport.order_inversions.some(
        (inv) =>
          inv.severity === "P0" &&
          (inv.earlier_in_exemplar === "cli_walkthrough" ||
            inv.earlier_in_exemplar === "python_api") &&
          inv.later_in_exemplar === "interactive_demo",
      ),
    ).toBe(true);
    expect(invReport.actions.some((a) => a.kind === "order" && a.priority === "P0")).toBe(
      true,
    );
  });
});
