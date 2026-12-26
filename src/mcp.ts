#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import process from "node:process";
import irSchema020 from "../schema/manuscript-ir-0.2.0.schema.json";
import reportSchema030 from "../schema/report-0.3.0.schema.json";
import reportSchema020 from "../schema/report-0.2.0.schema.json";
import semanticSchema010 from "../schema/semantic-logic-0.1.0.schema.json";
import {
  analyzeInput,
  compareToBlueprint,
  createAuditReport,
  createDeepAuditReportHtml,
  createUnifiedReport,
  extractLogicBlueprint,
  filterFindings,
  findImpact,
  markdownToIR,
  MOVE_SPECS,
  prepareDeepAuditPacket,
  PROFILE_OPTIONS,
  RULE_CATALOG,
  validateDeepLogicAudit,
  type InputMode,
  type LayerFilterOption,
  type MoveKind,
  type ProseProfile,
  type Severity,
} from "./index";

import { runWriting, writingFields } from "./writing";

const SERVER_NAME = "manuscript-ir-linter";
import { sourceStatus } from "./binding";
import { version as SERVER_VERSION } from "../package.json";
const DEFAULT_PROTOCOL_VERSION = "2025-03-26";
const SUPPORTED_PROTOCOL_VERSIONS = new Set([
  "2024-11-05",
  "2025-03-26",
  "2025-06-18",
]);

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

const MCP_TOOLS = [
  {
    name: "lint_manuscript",
    description:
      "Run offline two-layer logic & structure linting on a Manuscript IR JSON or Markdown/text draft. Checks both deterministic macro structure (hierarchy, concept order/cycles, banned aliases, promises, scope jumps, abstract streaks) and heuristic micro prose arguments (evidence gaps, causal jumps, topic drift, vague wording, citations, numbers). Provide either `content` or `file_path`.",
    inputSchema: {
      type: "object",
      properties: {
        content: {
          type: "string",
          description:
            "Raw Markdown text, plain prose, or Manuscript IR JSON string. Mutually exclusive with file_path.",
        },
        file_path: {
          type: "string",
          description:
            "Absolute or workspace-relative path to a local .json, .md, or .txt file. Never modified.",
        },
        mode: {
          type: "string",
          enum: ["auto", "ir", "markdown"],
          default: "auto",
          description: "Input format detection mode.",
        },
        profile: {
          type: "string",
          enum: ["balanced", "logic", "technical", "academic", "off"],
          default: "balanced",
          description:
            "Prose linting profile. Use 'academic' for papers or 'technical' for RFCs with numbers and citations, 'logic' for strict argument-only checks, or 'off' for deterministic IR structure only.",
        },
        layer: {
          type: "string",
          enum: ["all", "structure", "prose"],
          default: "all",
          description: "Filter findings to structure IR, prose logic, or both.",
        },
        min_severity: {
          type: "string",
          enum: ["info", "warning", "error"],
          default: "info",
          description: "Minimum severity level to return.",
        },
        include_prose_blocks: {
          type: "boolean",
          default: false,
          description:
            "Include full parsed prose blocks in structured output (defaults to false to keep agent context compact).",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "compile_markdown_to_ir",
    description:
      "Compile a Markdown draft (including optional inline <!-- ir:concept ... -->, <!-- ir:promise ... -->, <!-- ir:scope ... --> directives) into a valid Manuscript IR v0.2.0 JSON tree.",
    inputSchema: {
      type: "object",
      properties: {
        content: {
          type: "string",
          description: "Raw Markdown text. Mutually exclusive with file_path.",
        },
        file_path: {
          type: "string",
          description: "Path to a local Markdown file.",
        },
        title: {
          type: "string",
          description: "Optional fallback document title if no leading H1 heading is present.",
        },
        profile: {
          type: "string",
          enum: ["balanced", "logic", "technical", "academic", "off"],
          default: "balanced",
          description: "Default prose_profile embedded in the compiled IR analysis config.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "analyze_impact",
    description:
      "Compute downstream change impact before editing a node or concept in a Manuscript IR JSON or annotated Markdown file. Follows sibling edges, concept definitions, prerequisite chains, and references.",
    inputSchema: {
      type: "object",
      properties: {
        target_id: {
          type: "string",
          description: "The node ID or concept ID being edited.",
        },
        target_kind: {
          type: "string",
          enum: ["auto", "node", "concept"],
          default: "auto",
          description: "Disambiguate whether target_id is a node or a concept.",
        },
        content: {
          type: "string",
          description: "Inline Manuscript IR JSON or Markdown text.",
        },
        file_path: {
          type: "string",
          description: "Path to a local .json or .md file.",
        },
      },
      required: ["target_id"],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "export_audit_report",
    description:
      "Generate a self-contained offline HTML audit report (audit-report.html) for human review. If output_path is supplied, writes the HTML file to disk; otherwise returns the HTML string.",
    inputSchema: {
      type: "object",
      properties: {
        content: {
          type: "string",
          description: "Inline Manuscript IR JSON or Markdown text.",
        },
        file_path: {
          type: "string",
          description: "Path to a local .json or .md file.",
        },
        output_path: {
          type: "string",
          description: "Optional file path where the standalone HTML report should be saved.",
        },
        profile: {
          type: "string",
          enum: ["balanced", "logic", "technical", "academic", "off"],
          default: "balanced",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "list_rules",
    description:
      "Return the complete catalog of deterministic Manuscript IR structure rules and heuristic LogicLint prose rules, optionally filtered by layer or profile.",
    inputSchema: {
      type: "object",
      properties: {
        layer: {
          type: "string",
          enum: ["all", "structure", "prose"],
          default: "all",
        },
        profile: {
          type: "string",
          enum: ["all", "balanced", "logic", "technical", "academic"],
          default: "all",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "extract_logic_blueprint",
    description:
      "Extract the structural and pedagogical logic blueprint (outline, rhetorical moves, code/output/figure/cross-reference telemetry, and move sequence) from a high-quality exemplar document (.tex, .md, or IR .json).",
    inputSchema: {
      type: "object",
      properties: {
        content: {
          type: "string",
          description: "Inline LaTeX, Markdown, or IR JSON exemplar text.",
        },
        file_path: {
          type: "string",
          description: "Path to a local .tex, .md, or .json exemplar file.",
        },
        section_filter: {
          type: "string",
          description:
            "Optional LaTeX \\section title substring to extract only that section (e.g. '实践与应用').",
        },
        title: {
          type: "string",
          description: "Optional display title for the exemplar blueprint.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "compare_to_blueprint",
    description:
      "Extract the logic blueprint from an exemplar document and compare a target draft against it. Returns an alignment score (0-100 or null if inapplicable), move-by-move matrix (matched/partial/missing), prioritized P0/P1/P2 revision actions, and a ready-to-use revision prompt.",
    inputSchema: {
      type: "object",
      properties: {
        exemplar_content: {
          type: "string",
          description: "Inline exemplar text (.tex, .md, or IR JSON).",
        },
        exemplar_file_path: {
          type: "string",
          description: "Path to local exemplar file (.tex, .md, or .json).",
        },
        target_content: {
          type: "string",
          description: "Inline target draft text (.tex, .md, or IR JSON).",
        },
        target_file_path: {
          type: "string",
          description: "Path to local target draft file (.tex, .md, or .json).",
        },
        section_filter: {
          type: "string",
          description:
            "Optional LaTeX \\section title substring applied to both files (e.g. '实践与应用').",
        },
        optional_moves: {
          type: "array",
          items: { type: "string" },
          description:
            "Optional list of MoveKinds that are N/A for this target (e.g. ['interactive_demo'] for a toolkit with no web frontend). Excluded from missing penalties.",
        },
        profile: {
          type: "string",
          enum: ["balanced", "logic", "technical", "academic", "off"],
          default: "balanced",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "prepare_deep_logic_packet",
    description:
      "Prepare a numbered-sentence semantic scaffold packet (T1..Tm, plus E1..En when an exemplar is provided) together with local heuristic baselines and the DeepLogicAudit JSON contract. Use this as step 1 before performing deep LLM semantic reasoning (implicit roles, unstated assumptions, argument graph edges, and grounded paragraph rewrites).",
    inputSchema: {
      type: "object",
      properties: {
        target_content: {
          type: "string",
          description: "Inline target manuscript (.tex, .md, or IR JSON).",
        },
        target_file_path: {
          type: "string",
          description: "Path to local target manuscript (.tex, .md, or .json).",
        },
        exemplar_content: {
          type: "string",
          description: "Optional inline exemplar manuscript for adaptation mode.",
        },
        exemplar_file_path: {
          type: "string",
          description: "Optional path to local exemplar manuscript for adaptation mode.",
        },
        section_filter: {
          type: "string",
          description: "Optional LaTeX \\section title substring (e.g. '实践与应用').",
        },
        optional_moves: {
          type: "array",
          items: { type: "string" },
          description:
            "Optional MoveKinds marked N/A for conditional adaptation (e.g. ['interactive_demo']).",
        },
        profile: {
          type: "string",
          enum: ["balanced", "logic", "technical", "academic", "off"],
          default: "balanced",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "save_deep_logic_audit",
    description:
      "Strictly validate an AI-produced DeepLogicAudit JSON (kind='mil_deep_logic_audit', schema_version='0.1.0'), compute verified 7-role semantic stats, and optionally write the validated JSON (for offline drop-in visualization at https://limen.codes/mil/) and/or a standalone offline HTML report.",
    inputSchema: {
      type: "object",
      properties: {
        target_content: { type: "string", description: "Exact current target text for hash comparison" },
        exemplar_content: { type: "string", description: "Exact exemplar text for adaptation audits" },
        audit: {
          description:
            "DeepLogicAudit JSON object or JSON string produced by the AI agent.",
        },
        output_json_path: {
          type: "string",
          description:
            "Optional file path to save the validated deep-logic-audit.json (ready to open in MIL web workbench).",
        },
        output_html_path: {
          type: "string",
          description:
            "Optional file path to save a standalone offline HTML deep logic report.",
        },
      },
      required: ["audit"],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "writing_harness",
    description:
      "Guide an agent from an editable writing brief to a grounded revision check. Choose styles and init, or study an exemplar and distill grounded notes. For multiple texts, survey a corpus and synthesize its grounded mapping. Use propose and compare to weigh competing orders and groupings. Use feedback and learn for reversible author-reviewed preferences. Use plan, review, then check with a completed review template. For a blind prediction use reader with only the excerpt. Inline text only, no file access or external calls. Outputs can contain private manuscript text.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: Object.keys(writingFields) },
        exemplar: { type: "string", description: "Approved reference text for study or distill." },
        corpus: { type: "object", description: "Focus author label and samples [{id,work,author,context,exemplar,notes?}]. Group versions under the same work ID." },
        mapping: { type: "object", description: "Filled survey template with grounded observations across samples." },
        stories: { type: "object", description: "Filled story template with alternatives, evidence gaps and conditional recommendation." },
        history: { type: "object", description: "Optional prior {brief,feedback} for feedback only. Replays the prior update before carrying reusable records." },
        feedback: { type: "object", description: "Filled feedback template. Only apply exact preferences selected by the author." },
        notes: { type: "object", description: "Filled study template for distill. Inspect the resulting brief before reuse." },
        style: { type: "string", description: "Optional style ID for init. Defaults to open." },
        brief: { type: "object", description: "Include audience, question, limits (strings), optional voice (strings), style (ID or {name,guide,moves:[{id,prompt}]}), works [{id,condition,question,observable,compareWith?}]." },
        draft: { type: "string", description: "Full text for review or check. Only the selected passage for reader." },
        base: { type: "string", description: "Optional previous draft. Supply the same text to review and check." },
        answers: { type: "object", description: "Completed review template for check." },
      },
      required: ["action"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
];

const MCP_RESOURCES = [
  {
    uri: "manuscript-ir://schema/ir-0.2.0",
    name: "Manuscript IR 0.2.0 JSON Schema",
    description: "JSON Schema Draft 2020-12 contract for Manuscript IR v0.2.0.",
    mimeType: "application/schema+json",
  },
  {
    uri: "manuscript-ir://schema/report-0.3.0",
    name: "Unified Audit Report 0.3.0 JSON Schema",
    description: "Versioned machine-readable report contract returned by CLI and MCP.",
    mimeType: "application/schema+json",
  },
  {
    uri: "manuscript-ir://schema/semantic-logic-0.1.0",
    name: "Deep Semantic Logic Audit 0.1.0 JSON Schema",
    description:
      "Schema contract for AI-produced deep semantic logic audits (mil_deep_logic_audit) rendered offline by MIL.",
    mimeType: "application/schema+json",
  },
  {
    uri: "manuscript-ir://rules/catalog",
    name: "Complete Rule Catalog",
    description: "All Macro IR structural rules and Micro LogicLint prose rules.",
    mimeType: "application/json",
  },
  {
    uri: "manuscript-ir://guide/workflow",
    name: "Conservative Agent Review Workflow",
    description: "Recommended triage order and human-in-the-loop editing protocol for AI agents.",
    mimeType: "text/markdown",
  },
];

const MCP_PROMPTS = [
  {
    name: "review_manuscript",
    description:
      "Perform a structured two-layer audit (Macro IR structure first, then Micro LogicLint prose reasoning) and propose minimal surgical edits without silently rewriting.",
    arguments: [
      {
        name: "file_path",
        description: "Path to the .md or .json manuscript to review.",
        required: true,
      },
      {
        name: "profile",
        description: "Prose profile: balanced, logic, technical, academic, or off (default: balanced).",
        required: false,
      },
    ],
  },
  {
    name: "plan_safe_edit",
    description:
      "Analyze downstream impact before changing a core section or concept, and produce a safe revision checklist.",
    arguments: [
      {
        name: "file_path",
        description: "Path to the Manuscript IR JSON or annotated Markdown file.",
        required: true,
      },
      {
        name: "target_id",
        description: "Node ID or concept ID you plan to edit.",
        required: true,
      },
    ],
  },
  {
    name: "adapt_to_exemplar",
    description:
      "Extract structural logic from an exemplar chapter/section and produce a faithful revision plan for a target draft.",
    arguments: [
      {
        name: "exemplar_file_path",
        description: "Path to the reference exemplar (.tex, .md, or .json).",
        required: true,
      },
      {
        name: "target_file_path",
        description: "Path to the draft to adapt (.tex, .md, or .json).",
        required: true,
      },
      {
        name: "section_filter",
        description: "Optional LaTeX section title to isolate (e.g. '实践与应用').",
        required: false,
      },
    ],
  },
  {
    name: "deep_semantic_audit",
    description:
      "Run deep LLM semantic logic extraction on a manuscript via prepare_deep_logic_packet -> semantic reasoning (implicit roles, unstated assumptions, support edges) -> save_deep_logic_audit.",
    arguments: [
      {
        name: "file_path",
        description: "Path to the .tex, .md, or .json manuscript to analyze.",
        required: true,
      },
      {
        name: "section_filter",
        description: "Optional LaTeX section title to isolate.",
        required: false,
      },
      {
        name: "output_json_path",
        description: "Optional output path for deep-logic-audit.json (drop into limen.codes/mil/).",
        required: false,
      },
    ],
  },
  {
    name: "deep_adapt_to_exemplar",
    description:
      "Extract deep rhetorical & argumentative logic from an exemplar and produce grounded semantic rewrites for a target draft, saved as a validated DeepLogicAudit JSON + HTML report.",
    arguments: [
      {
        name: "exemplar_file_path",
        description: "Path to the reference exemplar (.tex, .md, or .json).",
        required: true,
      },
      {
        name: "target_file_path",
        description: "Path to the target draft (.tex, .md, or .json).",
        required: true,
      },
      {
        name: "section_filter",
        description: "Optional LaTeX section title to isolate (e.g. '实践与应用').",
        required: false,
      },
      {
        name: "output_json_path",
        description: "Optional output path for deep-logic-audit.json.",
        required: false,
      },
    ],
  },
];

const AGENT_WORKFLOW_GUIDE = `# Manuscript IR Linter — Conservative Agent Review Workflow

1. Run \`lint_manuscript\` with \`profile: "technical"\` for RFCs, \`profile: "academic"\` for papers or \`profile: "balanced"\` for general drafts.
2. Triage \`layer: "structure"\` \`error\` findings first (concept ordering, dependency cycles, hierarchy errors, broken references).
3. Review \`layer: "structure"\` warnings next (\`BANNED_ALIAS_USED\`, \`PROMISE_UNFULFILLED\`, \`SCOPE_JUMP\`, \`ABSTRACT_STREAK\`, \`CONCEPT_LOAD_HIGH\`).
4. Review \`layer: "prose"\` findings (\`PROSE_EVIDENCE_GAP\`, \`PROSE_CAUSAL_JUMP\`, \`PROSE_TOPIC_DRIFT\`, \`PROSE_REFERENCE_GAP\`). Treat heuristic prose prompts as questions for the author, never proof of a logical fallacy.
5. Before modifying any core concept or section, call \`analyze_impact\` with its \`target_id\` to inspect every downstream node that depends on it.
6. Present minimal, concrete revision proposals for author approval instead of silently rewriting domain prose.
`;

async function loadInputSource(args: Record<string, unknown>): Promise<{
  text: string;
  label: string;
  extHint: InputMode;
}> {
  const content = typeof args.content === "string" ? args.content : undefined;
  const filePath = typeof args.file_path === "string" ? args.file_path : undefined;
  if (content && filePath) {
    throw new Error("Provide either 'content' or 'file_path', not both.");
  }
  if (!content && !filePath) {
    throw new Error("Either 'content' or 'file_path' is required.");
  }
  if (filePath) {
    const text = await readFile(filePath, "utf8");
    const extHint: InputMode = filePath.endsWith(".json")
      ? "ir"
      : /\.(?:md|markdown|txt)$/i.test(filePath)
        ? "markdown"
        : "auto";
    return { text, label: filePath, extHint };
  }
  return { text: content!, label: "inline", extHint: "auto" };
}

function validateProfile(raw: unknown): ProseProfile {
  if (raw === undefined) return "balanced";
  if (typeof raw === "string" && PROFILE_OPTIONS.some((p) => p.id === raw)) {
    return raw as ProseProfile;
  }
  throw new Error(
    `Invalid profile "${String(raw)}". Expected one of: ${PROFILE_OPTIONS.map((p) => p.id).join(", ")}.`,
  );
}

function validateMode(raw: unknown, fallback: InputMode): InputMode {
  if (raw === undefined || raw === "auto") return fallback;
  if (raw === "ir" || raw === "markdown") return raw;
  throw new Error(`Invalid mode "${String(raw)}". Expected auto, ir, or markdown.`);
}

async function callTool(
  name: string,
  args: Record<string, unknown> = {},
): Promise<{
  content: Array<{ type: "text"; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}> {
  try {
    if (name === "writing_harness") {
      const result = runWriting(args);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
        structuredContent: result,
      };
    }

    if (name === "lint_manuscript") {
      const src = await loadInputSource(args);
      const profile = validateProfile(args.profile);
      const mode = validateMode(args.mode, src.extHint);
      const layer = (
        args.layer === "structure" || args.layer === "prose" ? args.layer : "all"
      ) as LayerFilterOption;
      const minSeverity = (
        args.min_severity === "error" || args.min_severity === "warning"
          ? args.min_severity
          : "info"
      ) as Severity;
      const includeBlocks = Boolean(args.include_prose_blocks);

      const { ir, result, inputKind } = analyzeInput(src.text, {
        mode,
        proseProfile: profile,
        title:
          src.label !== "inline"
            ? src.label.replace(/^.*\//, "").replace(/\.[^.]+$/, "")
            : undefined,
      });

      const fullReport = createUnifiedReport(ir, result, src.label);
      const filtered = filterFindings(fullReport.findings, {
        layer,
        minSeverity,
      });
      const payload = {
        ...fullReport,
        input_kind: inputKind,
        filter: { layer, min_severity: minSeverity },
        returned_findings: filtered.length,
        findings: filtered,
        prose: fullReport.prose
          ? includeBlocks
            ? fullReport.prose
            : {
                version: fullReport.prose.version,
                profile: fullReport.prose.profile,
                score: fullReport.prose.score,
                metrics: fullReport.prose.metrics,
              }
          : null,
      };
      return {
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
        structuredContent: payload,
      };
    }

    if (name === "compile_markdown_to_ir") {
      const src = await loadInputSource(args);
      const profile = validateProfile(args.profile);
      const title =
        typeof args.title === "string"
          ? args.title
          : src.label !== "inline"
            ? src.label.replace(/^.*\//, "").replace(/\.[^.]+$/, "")
            : undefined;
      const ir = markdownToIR(src.text, { title, profile });
      return {
        content: [{ type: "text", text: JSON.stringify(ir, null, 2) }],
        structuredContent: ir as unknown as Record<string, unknown>,
      };
    }

    if (name === "analyze_impact") {
      const targetId =
        typeof args.target_id === "string" ? args.target_id.trim() : "";
      if (!targetId) throw new Error("target_id is required.");
      const src = await loadInputSource(args);
      const kind =
        args.target_kind === "node" || args.target_kind === "concept"
          ? args.target_kind
          : undefined;
      const { result } = analyzeInput(src.text, {
        mode: src.extHint,
        proseProfile: "off",
      });
      const impacted = findImpact(result, targetId, kind);
      const payload = {
        source: src.label,
        target_id: targetId,
        target_kind: kind ?? "auto",
        count: impacted.length,
        impacted,
      };
      return {
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
        structuredContent: payload,
      };
    }

    if (name === "export_audit_report") {
      const src = await loadInputSource(args);
      const profile = validateProfile(args.profile);
      const { ir, result } = analyzeInput(src.text, {
        mode: src.extHint,
        proseProfile: profile,
      });
      const html = createAuditReport(ir, result, src.label);
      const outputPath =
        typeof args.output_path === "string" ? args.output_path.trim() : "";
      if (outputPath) {
        await writeFile(outputPath, html, "utf8");
        const payload = {
          written: true,
          output_path: outputPath,
          bytes: Buffer.byteLength(html, "utf8"),
          findings: result.findings.length,
        };
        return {
          content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
          structuredContent: payload,
        };
      }
      return {
        content: [{ type: "text", text: html }],
      };
    }

    if (name === "list_rules") {
      const layer =
        args.layer === "structure" || args.layer === "prose"
          ? args.layer
          : "all";
      const profile =
        args.profile === "balanced" ||
        args.profile === "logic" ||
        args.profile === "technical" || args.profile === "academic"
          ? args.profile
          : "all";
      const rules = RULE_CATALOG.filter(
        (r) =>
          (layer === "all" || r.layer === layer) &&
          (profile === "all" ||
            r.profiles.includes("all") ||
            r.profiles.includes(profile)),
      );
      const payload = { count: rules.length, rules };
      return {
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
        structuredContent: payload,
      };
    }

    if (name === "extract_logic_blueprint") {
      const src = await loadInputSource(args);
      const sectionFilter =
        typeof args.section_filter === "string" && args.section_filter.trim()
          ? args.section_filter.trim()
          : undefined;
      const title =
        typeof args.title === "string" && args.title.trim()
          ? args.title.trim()
          : src.label !== "inline"
            ? src.label.replace(/^.*\//, "")
            : undefined;
      const bp = extractLogicBlueprint(src.text, { title, sectionFilter });
      return {
        content: [{ type: "text", text: JSON.stringify(bp, null, 2) }],
        structuredContent: bp as unknown as Record<string, unknown>,
      };
    }

    if (name === "compare_to_blueprint") {
      const exSrc = await loadInputSource({
        content: args.exemplar_content,
        file_path: args.exemplar_file_path,
      });
      const tgSrc = await loadInputSource({
        content: args.target_content,
        file_path: args.target_file_path,
      });
      const sectionFilter =
        typeof args.section_filter === "string" && args.section_filter.trim()
          ? args.section_filter.trim()
          : undefined;
      const optionalMoves = Array.isArray(args.optional_moves)
        ? args.optional_moves.filter(
            (m): m is MoveKind => typeof m === "string" && m in MOVE_SPECS,
          )
        : undefined;
      const profile = validateProfile(args.profile);
      const report = compareToBlueprint(exSrc.text, tgSrc.text, {
        exemplarTitle: exSrc.label !== "inline" ? exSrc.label.replace(/^.*\//, "") : undefined,
        targetTitle: tgSrc.label !== "inline" ? tgSrc.label.replace(/^.*\//, "") : undefined,
        sectionFilter,
        proseProfile: profile,
        optionalMoves,
      });
      return {
        content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
        structuredContent: report as unknown as Record<string, unknown>,
      };
    }

    if (name === "prepare_deep_logic_packet") {
      const tgSrc = await loadInputSource({
        content: args.target_content,
        file_path: args.target_file_path,
      });
      const hasExemplar = Boolean(
        args.exemplar_content || args.exemplar_file_path,
      );
      const exSrc = hasExemplar
        ? await loadInputSource({
            content: args.exemplar_content,
            file_path: args.exemplar_file_path,
          })
        : null;
      const sectionFilter =
        typeof args.section_filter === "string" && args.section_filter.trim()
          ? args.section_filter.trim()
          : undefined;
      const optionalMoves = Array.isArray(args.optional_moves)
        ? args.optional_moves.filter(
            (m): m is MoveKind => typeof m === "string" && m in MOVE_SPECS,
          )
        : undefined;
      const profile = validateProfile(args.profile);
      const packet = prepareDeepAuditPacket({
        targetContent: tgSrc.text,
        targetTitle:
          tgSrc.label !== "inline" ? tgSrc.label.replace(/^.*\//, "") : undefined,
        exemplarContent: exSrc?.text,
        exemplarTitle:
          exSrc && exSrc.label !== "inline"
            ? exSrc.label.replace(/^.*\//, "")
            : undefined,
        sectionFilter,
        proseProfile: profile,
        optionalMoves,
      });
      return {
        content: [{ type: "text", text: JSON.stringify(packet, null, 2) }],
        structuredContent: packet as unknown as Record<string, unknown>,
      };
    }

    if (name === "save_deep_logic_audit") {
      const check = validateDeepLogicAudit(args.audit);
      if (!check.valid || !check.audit || !check.stats) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `DeepLogicAudit validation failed:\n- ${check.errors.join("\n- ")}`,
            },
          ],
        };
      }
      const target = typeof args.target_content === "string" ? args.target_content : undefined;
      const exemplar = typeof args.exemplar_content === "string" ? args.exemplar_content : undefined;
      const outJson =
        typeof args.output_json_path === "string"
          ? args.output_json_path.trim()
          : "";
      const outHtml =
        typeof args.output_html_path === "string"
          ? args.output_html_path.trim()
          : "";
      if (outJson) {
        await writeFile(outJson, JSON.stringify(check.audit, null, 2), "utf8");
      }
      if (outHtml) {
        await writeFile(outHtml, createDeepAuditReportHtml(check.audit, target, exemplar), "utf8");
      }
      const payload = {
        valid: true,
        source_status: sourceStatus(check.audit, target, exemplar),
        mode: check.audit.mode,
        overall_logic_score: check.audit.overall_logic_score,
        stats: check.stats,
        written_json: outJson || null,
        written_html: outHtml || null,
      };
      return {
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
        structuredContent: payload,
      };
    }

    return {
      isError: true,
      content: [{ type: "text", text: `Unknown tool: ${name}` }],
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      isError: true,
      content: [{ type: "text", text: `Tool "${name}" failed: ${message}` }],
    };
  }
}

function readResource(uri: string): {
  contents: Array<{ uri: string; mimeType: string; text: string }>;
} {
  if (uri === "manuscript-ir://schema/ir-0.2.0") {
    return {
      contents: [
        {
          uri,
          mimeType: "application/schema+json",
          text: JSON.stringify(irSchema020, null, 2),
        },
      ],
    };
  }
  if (uri === "manuscript-ir://schema/report-0.2.0" || uri === "manuscript-ir://schema/report-0.3.0") {
    return {
      contents: [
        {
          uri,
          mimeType: "application/schema+json",
          text: JSON.stringify(uri.endsWith("0.3.0") ? reportSchema030 : reportSchema020, null, 2),
        },
      ],
    };
  }
  if (uri === "manuscript-ir://schema/semantic-logic-0.1.0") {
    return {
      contents: [
        {
          uri,
          mimeType: "application/schema+json",
          text: JSON.stringify(semanticSchema010, null, 2),
        },
      ],
    };
  }
  if (uri === "manuscript-ir://rules/catalog") {
    return {
      contents: [
        {
          uri,
          mimeType: "application/json",
          text: JSON.stringify(RULE_CATALOG, null, 2),
        },
      ],
    };
  }
  if (uri === "manuscript-ir://guide/workflow") {
    return {
      contents: [
        {
          uri,
          mimeType: "text/markdown",
          text: AGENT_WORKFLOW_GUIDE,
        },
      ],
    };
  }
  throw new Error(`Unknown resource URI: ${uri}`);
}

function getPrompt(name: string, args: Record<string, unknown> = {}) {
  if (name === "review_manuscript") {
    const filePath = String(args.file_path ?? "<path/to/manuscript.md>");
    const profile = String(args.profile ?? "balanced");
    return {
      description:
        "Two-layer manuscript logic and structure review using manuscript-ir-linter.",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text:
              `Review "${filePath}" using the manuscript-ir-linter MCP server:\n` +
              `1. Call lint_manuscript with file_path="${filePath}" and profile="${profile}".\n` +
              `2. Summarize deterministic structure errors (layer="structure", severity="error") first, then structure warnings (banned aliases, unfulfilled promises, scope jumps, abstract streaks).\n` +
              `3. Group prose logic prompts (layer="prose") by node/paragraph, distinguishing high-confidence evidence/causal gaps from low-confidence wording hints.\n` +
              `4. Propose minimal, concrete revision suggestions for human approval without silently rewriting the draft.`,
          },
        },
      ],
    };
  }
  if (name === "plan_safe_edit") {
    const filePath = String(args.file_path ?? "<path/to/manuscript.json>");
    const targetId = String(args.target_id ?? "<node-or-concept-id>");
    return {
      description:
        "Impact-first revision checklist before editing a concept or section.",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text:
              `Before editing "${targetId}" in "${filePath}":\n` +
              `1. Call analyze_impact with file_path="${filePath}" and target_id="${targetId}".\n` +
              `2. Call lint_manuscript with file_path="${filePath}" to see any existing structural errors around "${targetId}".\n` +
              `3. Produce an ordered review checklist of all downstream nodes that must be verified or updated after changing "${targetId}".`,
          },
        },
      ],
    };
  }
  if (name === "adapt_to_exemplar") {
    const exPath = String(args.exemplar_file_path ?? "<exemplar.tex>");
    const tgPath = String(args.target_file_path ?? "<target.tex>");
    const sec = args.section_filter ? `, section_filter="${String(args.section_filter)}"` : "";
    return {
      description:
        "Extract exemplar logic blueprint and produce a faithful revision plan for a target draft.",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text:
              `Adapt "${tgPath}" to match the structural and pedagogical logic of exemplar "${exPath}":\n` +
              `1. Call compare_to_blueprint with exemplar_file_path="${exPath}", target_file_path="${tgPath}"${sec}.\n` +
              `2. Review the move_matrix (matched/partial/missing) and prioritized P0/P1/P2 actions.\n` +
              `3. Preserve all real APIs, parameters, and domain facts of "${tgPath}"; mark unverified CLI flags or numeric outputs as explicit TODOs rather than fabricating them.\n` +
              `4. Propose a concrete section-by-section revision plan and revised text for human approval.`,
          },
        },
      ],
    };
  }
  if (name === "deep_semantic_audit") {
    const filePath = String(args.file_path ?? "<path/to/manuscript.md>");
    const sec = args.section_filter ? `, section_filter="${String(args.section_filter)}"` : "";
    const out = args.output_json_path
      ? ` and save it to output_json_path="${String(args.output_json_path)}"`
      : "";
    return {
      description:
        "Perform deep LLM semantic logic analysis and emit a validated DeepLogicAudit JSON for offline MIL visualization.",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text:
              `Run a deep semantic logic audit on "${filePath}":\n` +
              `1. Call prepare_deep_logic_packet with target_file_path="${filePath}"${sec}.\n` +
              `2. Read every numbered unit (T1..Tm) carefully and judge its true semantic role (motivation | mechanism | procedure | evidence | interpretation | comparison | caveat), marking implicit=true whenever there is no surface connective.\n` +
              `3. Add supports edges (argument graph) and surface deep semantic_gaps that regex cannot catch (unstated_assumption, scope_shift, unsupported_leap, false_equivalence, missing_counterargument, structural_disconnect).\n` +
              `4. Copy the packet binding unchanged into the audit. Call save_deep_logic_audit to strictly validate your JSON${out} so the user can drop it directly into https://limen.codes/mil/ for interactive offline visualization.`,
          },
        },
      ],
    };
  }
  if (name === "deep_adapt_to_exemplar") {
    const exPath = String(args.exemplar_file_path ?? "<exemplar.tex>");
    const tgPath = String(args.target_file_path ?? "<target.tex>");
    const sec = args.section_filter ? `, section_filter="${String(args.section_filter)}"` : "";
    const out = args.output_json_path
      ? ` and save to output_json_path="${String(args.output_json_path)}"`
      : "";
    return {
      description:
        "Deep semantic exemplar-to-target logic extraction, gap diagnosis, and grounded paragraph rewriting.",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text:
              `Perform deep semantic logic adaptation of "${tgPath}" against exemplar "${exPath}":\n` +
              `1. Call prepare_deep_logic_packet with exemplar_file_path="${exPath}", target_file_path="${tgPath}"${sec}.\n` +
              `2. Annotate key exemplar units (E*) and target units (T*) with true semantic 7-role labels, implicit flags, supports edges, and per-unit weakness notes.\n` +
              `3. Identify deep semantic_gaps, map the exemplar's rhetorical progression in adaptation_arc, and draft grounded paragraph_rewrites (NEVER fabricate CLI flags, APIs, or numbers — list anything unverified under factual_checks_needed).\n` +
              `4. Copy the packet binding unchanged into the audit. Call save_deep_logic_audit to validate your JSON${out} so the user can open it offline in https://limen.codes/mil/.`,
          },
        },
      ],
    };
  }
  throw new Error(`Unknown prompt: ${name}`);
}

export async function handleJsonRpcMessage(
  msg: JsonRpcRequest,
): Promise<JsonRpcResponse | null> {
  // Notifications have no id and must not produce a response
  if (msg.id === undefined) {
    return null;
  }
  const id = msg.id ?? null;

  try {
    if (msg.method === "initialize") {
      const requestedVersion =
        typeof msg.params?.protocolVersion === "string"
          ? msg.params.protocolVersion
          : DEFAULT_PROTOCOL_VERSION;
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requestedVersion)
        ? requestedVersion
        : DEFAULT_PROTOCOL_VERSION;
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
            prompts: { listChanged: false },
          },
          serverInfo: {
            name: SERVER_NAME,
            version: SERVER_VERSION,
          },
          instructions:
            "Use writing_harness for agent writing plans, blind reader packets and revision checks. Use lint_manuscript to audit structure + prose arguments, compile_markdown_to_ir to build IR from Markdown, analyze_impact before editing core sections/concepts, and export_audit_report to produce standalone HTML reports.",
        },
      };
    }

    if (msg.method === "ping") {
      return { jsonrpc: "2.0", id, result: {} };
    }

    if (msg.method === "tools/list") {
      return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } };
    }

    if (msg.method === "tools/call") {
      const toolName = String(msg.params?.name ?? "");
      const toolArgs =
        msg.params?.arguments && typeof msg.params.arguments === "object"
          ? (msg.params.arguments as Record<string, unknown>)
          : {};
      const result = await callTool(toolName, toolArgs);
      return { jsonrpc: "2.0", id, result };
    }

    if (msg.method === "resources/list") {
      return { jsonrpc: "2.0", id, result: { resources: MCP_RESOURCES } };
    }

    if (msg.method === "resources/read") {
      const uri = String(msg.params?.uri ?? "");
      return { jsonrpc: "2.0", id, result: readResource(uri) };
    }

    if (msg.method === "prompts/list") {
      return { jsonrpc: "2.0", id, result: { prompts: MCP_PROMPTS } };
    }

    if (msg.method === "prompts/get") {
      const promptName = String(msg.params?.name ?? "");
      const promptArgs =
        msg.params?.arguments && typeof msg.params.arguments === "object"
          ? (msg.params.arguments as Record<string, unknown>)
          : {};
      return { jsonrpc: "2.0", id, result: getPrompt(promptName, promptArgs) };
    }

    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${msg.method}` },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32602, message },
    };
  }
}

export function startMcpServer(): void {
  process.stdin.setEncoding("utf8");
  let buffer = "";

  const writeResponse = (response: JsonRpcResponse) => {
    process.stdout.write(`${JSON.stringify(response)}\n`);
  };

  const processLine = async (rawLine: string) => {
    const line = rawLine.trim();
    if (!line) return;
    let parsed: JsonRpcRequest;
    try {
      parsed = JSON.parse(line) as JsonRpcRequest;
    } catch {
      writeResponse({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error: invalid JSON" },
      });
      return;
    }
    const response = await handleJsonRpcMessage(parsed);
    if (response) writeResponse(response);
  };

  // Serialize message handling to preserve strict JSON-RPC ordering
  let chain = Promise.resolve();
  process.stdin.on("data", (chunk: string) => {
    buffer += chunk;
    let newlineIndex = buffer.indexOf("\n");
    while (newlineIndex !== -1) {
      const line = buffer.slice(0, newlineIndex);
      buffer = buffer.slice(newlineIndex + 1);
      chain = chain.then(() => processLine(line));
      newlineIndex = buffer.indexOf("\n");
    }
  });

  process.stdin.on("end", () => {
    if (buffer.trim()) {
      const trailing = buffer;
      buffer = "";
      chain = chain.then(() => processLine(trailing));
    }
  });
}

// Only start stdio transport when executed directly as an entrypoint
const isDirectRun =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  typeof process.argv[1] === "string" &&
  /(?:mcp\.ts|manuscript-ir-linter-mcp\.mjs)$/.test(process.argv[1]);

if (isDirectRun) {
  startMcpServer();
}
