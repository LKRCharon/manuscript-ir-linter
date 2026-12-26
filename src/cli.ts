#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { version } from "../package.json";
import { sourceStatus } from "./binding";
import { checksFor } from "./engine";
import process from "node:process";
import {
  analyzeInput,
  compareToBlueprint,
  countByLayer,
  countBySeverity,
  createAuditReport,
  createDeepAuditReportHtml,
  createUnifiedReport,
  extractLogicBlueprint,
  filterFindings,
  findImpact,
  MOVE_SPECS,
  prepareDeepAuditPacket,
  PROFILE_OPTIONS,
  RULE_CATALOG,
  validateDeepLogicAudit,
  type AdaptationReport,
  type Finding,
  type InputMode,
  type LayerFilterOption,
  type LogicBlueprint,
  type MoveKind,
  type ProseProfile,
  type Severity,
} from "./index";
import { startMcpServer } from "./mcp";
import { runWriting, writingFields } from "./writing";
import { checkSnapshot, compareRegression, formatRegression, saveSnapshot } from "./regression";
import { readFile as readFileRaw } from "node:fs/promises";

const USAGE = `manuscript-ir-linter CLI (v${version})

Unified offline logic & structure linter + exemplar blueprint adapter + deep semantic MCP/CLI protocol.

Usage:
  manuscript-ir-linter [lint] [options] [file|-]
  manuscript-ir-linter blueprint [options] <exemplar-file>
  manuscript-ir-linter adapt [options] <exemplar-file> <target-file>
  manuscript-ir-linter deep-packet [options] <target-file> [exemplar-file]
  manuscript-ir-linter validate-deep [--html <out.html>] <deep-audit.json> [target-file] [exemplar-file]
  manuscript-ir-linter write --help
  manuscript-ir-linter mcp
  manuscript-ir-linter rules [--json | --format markdown] [--layer structure|prose|all]

Commands:
  lint                            Analyze IR JSON, Markdown, or LaTeX (default)
  blueprint                       Extract structural & pedagogical logic blueprint from an exemplar
  adapt                           Compare a target draft against an exemplar blueprint and emit a revision plan
  deep-packet                     Emit numbered-sentence semantic scaffold JSON for AI deep logic analysis
  validate-deep                   Validate an AI-produced DeepLogicAudit JSON (and optionally render HTML)
  write                           Plan, review, and check a draft with an agent (JSON)
  mcp                             Start the stdio MCP server for AI clients
  rules                           Print the catalog of structure & prose rules

Options:
  --mode <auto|ir|markdown|latex> Input parsing mode (default: auto)
  --section <title>               For LaTeX files, extract only the matching \\section{...} (e.g. 实践与应用)
  --optional <moves>              Comma-separated optional MoveKinds to mark N/A if absent (e.g. interactive_demo,calibration)
  --no-frontend                   Shorthand for --optional interactive_demo (for toolkits without a web UI)
  --profile <balanced|logic|technical|academic|off>
                                  Prose argument check profile (default: balanced)
  --layer <all|structure|prose>   Filter findings by layer (default: all)
  --min-severity <info|warning|error>
                                  Minimum severity to output (default: info)
  --format <text|json|markdown>   Output format (default: text)
  --json                          Shorthand for --format json
  --summary-only                  Omit individual findings in text/markdown output
  --emit-ir                       Compile Markdown/LaTeX to Manuscript IR JSON and print it
  --html <path>                   Write standalone offline HTML audit report
  --impact <id>                   Compute downstream change impact for a node or concept id
  --fail-on <error|warning|none>  Exit with code 1 when findings reach level (default: none)
  --only-new                      Show only regressions introduced since the base\n  --base <file> --head <file>     Compare two manuscript versions\n  --version, -V                   Print package version
  --help, -h                      Show this help

With no file argument, reads stdin when stdin is piped. Never mutates input files.`;

type FailOn = "error" | "warning" | "none";
type OutputFormat = "text" | "json" | "markdown";
type Subcommand =
  | "lint"
  | "blueprint"
  | "adapt"
  | "deep-packet"
  | "validate-deep"
  | "mcp"
  | "rules"
  | "snapshot"
  | "check"
  | "diff";

interface CliOptions {
  command: Subcommand;
  mode: InputMode;
  sectionFilter: string | undefined;
  optionalMoves: MoveKind[];
  profile: ProseProfile;
  layer: LayerFilterOption;
  minSeverity: Severity;
  format: OutputFormat;
  summaryOnly: boolean;
  emitIr: boolean;
  htmlOut: string | null;
  impactId: string | null;
  failOn: FailOn;
  positional: string[];
  onlyNew: boolean;
  basePath: string | null;
  headPath: string | null;
}

function fail(message: string, code = 2): never {
  process.stderr.write(`${message}\n\n${USAGE}\n`);
  process.exit(code);
}

function parseArgs(rawArgs: string[]): CliOptions {
  let command: Subcommand = "lint";
  const args = [...rawArgs];
  if (
    args[0] === "mcp" ||
    args[0] === "rules" ||
    args[0] === "lint" ||
    args[0] === "blueprint" ||
    args[0] === "adapt" ||
    args[0] === "deep-packet" ||
    args[0] === "validate-deep" ||
    args[0] === "snapshot" || args[0] === "check" || args[0] === "diff"
  ) {
    command = args.shift() as Subcommand;
  }

  let mode: InputMode = "auto";
  let sectionFilter: string | undefined;
  const optionalMoves: MoveKind[] = [];
  let profile: ProseProfile = "balanced";
  let layer: LayerFilterOption = "all";
  let minSeverity: Severity = "info";
  let format: OutputFormat = "text";
  let summaryOnly = false;
  let emitIr = false;
  let htmlOut: string | null = null;
  let impactId: string | null = null;
  let failOn: FailOn = "none";
  const positional: string[] = [];
  let onlyNew = false;
  let basePath: string | null = null;
  let headPath: string | null = null;

  const takeValue = (flag: string, i: number): [string, number] => {
    const val = args[i + 1];
    if (!val) fail(`${flag} requires a value.`);
    return [val, i + 1];
  };

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--only-new") { onlyNew = true;
    } else if (arg === "--base") { const [val, next] = takeValue(arg, i); i = next; basePath = val;
    } else if (arg === "--head") { const [val, next] = takeValue(arg, i); i = next; headPath = val;
    } else if (arg === "--help" || arg === "-h") {
      process.stdout.write(`${USAGE}\n`);
      process.exit(0);
    } else if (arg === "--json") {
      format = "json";
    } else if (arg === "--summary-only") {
      summaryOnly = true;
    } else if (arg === "--emit-ir") {
      emitIr = true;
    } else if (arg === "--section" || arg === "-s") {
      const [val, next] = takeValue(arg, i);
      i = next;
      sectionFilter = val;
    } else if (arg.startsWith("--section=")) {
      sectionFilter = arg.slice("--section=".length);
    } else if (arg === "--no-frontend") {
      optionalMoves.push("interactive_demo");
    } else if (arg === "--optional") {
      const [val, next] = takeValue(arg, i);
      i = next;
      for (const item of val.split(",").map((s) => s.trim()).filter(Boolean)) {
        if (!(item in MOVE_SPECS)) {
          fail(`Unknown move in --optional: "${item}". Valid moves: ${Object.keys(MOVE_SPECS).join(", ")}`);
        }
        optionalMoves.push(item as MoveKind);
      }
    } else if (arg.startsWith("--optional=")) {
      const val = arg.slice("--optional=".length);
      for (const item of val.split(",").map((s) => s.trim()).filter(Boolean)) {
        if (!(item in MOVE_SPECS)) {
          fail(`Unknown move in --optional: "${item}". Valid moves: ${Object.keys(MOVE_SPECS).join(", ")}`);
        }
        optionalMoves.push(item as MoveKind);
      }
    } else if (arg === "--format" || arg === "-f") {
      const [val, next] = takeValue(arg, i);
      i = next;
      if (val !== "text" && val !== "json" && val !== "markdown")
        fail(`Unknown --format: ${val}. Expected text, json, or markdown.`);
      format = val;
    } else if (arg.startsWith("--format=")) {
      const val = arg.slice("--format=".length);
      if (val !== "text" && val !== "json" && val !== "markdown")
        fail(`Unknown --format: ${val}. Expected text, json, or markdown.`);
      format = val;
    } else if (arg === "--mode" || arg === "-m") {
      const [val, next] = takeValue(arg, i);
      i = next;
      if (
        val !== "auto" &&
        val !== "ir" &&
        val !== "markdown" &&
        val !== "latex"
      )
        fail(`Unknown --mode: ${val}. Expected auto, ir, markdown, or latex.`);
      mode = val;
    } else if (arg.startsWith("--mode=")) {
      const val = arg.slice("--mode=".length);
      if (
        val !== "auto" &&
        val !== "ir" &&
        val !== "markdown" &&
        val !== "latex"
      )
        fail(`Unknown --mode: ${val}. Expected auto, ir, markdown, or latex.`);
      mode = val;
    } else if (arg === "--profile" || arg === "-p") {
      const [val, next] = takeValue(arg, i);
      i = next;
      if (!PROFILE_OPTIONS.some((p) => p.id === val))
        fail(
          `Unknown --profile: ${val}. Expected: ${PROFILE_OPTIONS.map((p) => p.id).join(", ")}`,
        );
      profile = val as ProseProfile;
    } else if (arg.startsWith("--profile=")) {
      const val = arg.slice("--profile=".length);
      if (!PROFILE_OPTIONS.some((p) => p.id === val))
        fail(
          `Unknown --profile: ${val}. Expected: ${PROFILE_OPTIONS.map((p) => p.id).join(", ")}`,
        );
      profile = val as ProseProfile;
    } else if (arg === "--layer") {
      const [val, next] = takeValue(arg, i);
      i = next;
      if (val !== "all" && val !== "structure" && val !== "prose")
        fail(`Unknown --layer: ${val}. Expected all, structure, or prose.`);
      layer = val;
    } else if (arg.startsWith("--layer=")) {
      const val = arg.slice("--layer=".length);
      if (val !== "all" && val !== "structure" && val !== "prose")
        fail(`Unknown --layer: ${val}. Expected all, structure, or prose.`);
      layer = val;
    } else if (arg === "--min-severity") {
      const [val, next] = takeValue(arg, i);
      i = next;
      if (val !== "info" && val !== "warning" && val !== "error")
        fail(`Unknown --min-severity: ${val}. Expected info, warning, or error.`);
      minSeverity = val;
    } else if (arg.startsWith("--min-severity=")) {
      const val = arg.slice("--min-severity=".length);
      if (val !== "info" && val !== "warning" && val !== "error")
        fail(`Unknown --min-severity: ${val}. Expected info, warning, or error.`);
      minSeverity = val;
    } else if (arg === "--html") {
      const [val, next] = takeValue(arg, i);
      i = next;
      htmlOut = val;
    } else if (arg.startsWith("--html=")) {
      htmlOut = arg.slice("--html=".length);
      if (!htmlOut) fail("--html requires an output path.");
    } else if (arg === "--impact") {
      const [val, next] = takeValue(arg, i);
      i = next;
      impactId = val;
    } else if (arg.startsWith("--impact=")) {
      impactId = arg.slice("--impact=".length);
      if (!impactId) fail("--impact requires a node or concept id.");
    } else if (arg === "--fail-on") {
      const [val, next] = takeValue(arg, i);
      i = next;
      if (val !== "error" && val !== "warning" && val !== "none")
        fail(`Unknown --fail-on: ${val}. Expected error, warning, or none.`);
      failOn = val;
    } else if (arg.startsWith("--fail-on=")) {
      const val = arg.slice("--fail-on=".length);
      if (val !== "error" && val !== "warning" && val !== "none")
        fail(`Unknown --fail-on: ${val}. Expected error, warning, or none.`);
      failOn = val;
    } else if (arg !== "-" && arg.startsWith("-")) {
      fail(`Unrecognized option: ${arg}`);
    } else {
      positional.push(arg);
    }
  }

  return {
    command,
    mode,
    sectionFilter,
    optionalMoves: [...new Set(optionalMoves)],
    profile,
    layer,
    minSeverity,
    format,
    summaryOnly,
    emitIr,
    htmlOut,
    impactId,
    failOn,
    positional,
    onlyNew, basePath, headPath,
  };
}

async function readStdin(): Promise<string> {
  let value = "";
  for await (const chunk of process.stdin.setEncoding("utf8")) {
    value += chunk;
  }
  return value;
}

function extHintFor(path: string): InputMode {
  if (path.endsWith(".json")) return "ir";
  if (path.endsWith(".tex")) return "latex";
  if (/\.(?:md|markdown|txt)$/i.test(path)) return "markdown";
  return "auto";
}

async function readSource(
  source: string | undefined,
): Promise<{ text: string; label: string; extHint: InputMode }> {
  if (source && source !== "-") {
    const text = await readFile(source, "utf8");
    return { text, label: source, extHint: extHintFor(source) };
  }
  if (process.stdin.isTTY) {
    fail("No input provided. Pass a file path or pipe content via stdin.");
  }
  return { text: await readStdin(), label: "stdin", extHint: "auto" };
}

function formatBlueprint(bp: LogicBlueprint, format: OutputFormat): string {
  if (format === "json") return JSON.stringify(bp, null, 2);
  const t = bp.telemetry;
  if (format === "markdown") {
    const lines = [
      `## Logic Blueprint · ${bp.title}`,
      "",
      `- **Telemetry**: ${t.subsections} subsections · ${t.paragraphs} prose paragraphs · ${t.code_blocks} code blocks (${t.output_blocks} output samples) · ${t.figures} figures · ${t.cross_refs} cross-refs · example ratio ${Math.round(t.example_ratio * 100)}%`,
      `- **Move Flow**: ${bp.move_sequence.map((m) => MOVE_SPECS[m].labelZh).join(" → ")}`,
      "",
      "| # | Move | Backing | Sections |",
      "| --- | --- | --- | --- |",
      ...bp.moves.map((m) => {
        const backing = [
          m.backed_by_code ? "code" : "",
          m.backed_by_figure ? "figure" : "",
          m.backed_by_ref ? "ref" : "",
          m.backed_by_numbers ? "numbers" : "",
        ]
          .filter(Boolean)
          .join(", ");
        return `| ${m.order} | ${MOVE_SPECS[m.kind].labelZh} (\`${m.kind}\`) | ${backing || "prose"} | ${m.sections.join(" / ")} |`;
      }),
    ];
    return lines.join("\n");
  }
  const lines = [
    `Logic Blueprint · ${bp.title} (${bp.source_kind})`,
    `Subsections: ${t.subsections} · Paragraphs: ${t.paragraphs} · Code: ${t.code_blocks} (Outputs: ${t.output_blocks}) · Figures: ${t.figures} · Refs: ${t.cross_refs}`,
    `Flow: ${bp.move_sequence.map((m) => MOVE_SPECS[m].labelZh).join(" -> ")}`,
    "",
    "Extracted Moves:",
    ...bp.moves.map(
      (m) =>
        `  ${String(m.order).padStart(2, "0")}. ${MOVE_SPECS[m.kind].labelZh} [${m.kind}] (${m.sections.join(" / ")})`,
    ),
  ];
  return lines.join("\n");
}

function formatAdaptation(
  report: AdaptationReport,
  format: OutputFormat,
): string {
  if (format === "json") return JSON.stringify(report, null, 2);
  const ex = report.exemplar.telemetry;
  const tg = report.target.telemetry;
  if (format === "markdown") {
    const lines = [
      `## Logic Adaptation Report (${report.alignment_score === null ? "N/A" : report.alignment_score + "/100"})`,
      "",
      `- **Exemplar**: ${report.exemplar.title} (${ex.subsections} subsections · ${ex.code_blocks} code · ${ex.output_blocks} outputs · ${ex.figures} figures · ${ex.cross_refs} refs)`,
      `- **Target**: ${report.target.title} (${tg.subsections} subsections · ${tg.code_blocks} code · ${tg.output_blocks} outputs · ${tg.figures} figures · ${tg.cross_refs} refs)`,
      `- **Coverage**: ${report.coverage.matched} matched · ${report.coverage.partial} partial · ${report.coverage.missing} missing${report.coverage.not_applicable ? ` · ${report.coverage.not_applicable} N/A` : ""}${report.order_inversions.length ? ` · **${report.order_inversions.length} order inversion(s)**` : ""}`,
      "",
      "| Move | Status | Exemplar | Target | Gap |",
      "| --- | --- | --- | --- | --- |",
      ...report.move_matrix.map(
        (row) =>
          `| ${row.label_zh}${row.order_inverted ? " (顺序倒置)" : ""} | **${row.status}** | ${row.exemplar_sections.join(" / ")} | ${row.target_sections.join(" / ") || "—"} | ${row.gap_zh} |`,
      ),
      "",
      "### Prioritized Revision Plan",
      ...report.actions.map(
        (a, i) => `${i + 1}. **[${a.priority}] ${a.title_zh}** — ${a.detail_zh}`,
      ),
    ];
    return lines.join("\n");
  }
  const lines = [
    `Logic Adaptation · Alignment Score: ${report.alignment_score === null ? "N/A" : report.alignment_score + "/100"}`,
    `Exemplar: ${report.exemplar.title} (code=${ex.code_blocks}, outputs=${ex.output_blocks}, figures=${ex.figures}, refs=${ex.cross_refs})`,
    `Target:   ${report.target.title} (code=${tg.code_blocks}, outputs=${tg.output_blocks}, figures=${tg.figures}, refs=${tg.cross_refs})`,
    `Moves:    ${report.coverage.matched} matched · ${report.coverage.partial} partial · ${report.coverage.missing} missing${report.coverage.not_applicable ? ` · ${report.coverage.not_applicable} N/A` : ""}${report.order_inversions.length ? ` · ${report.order_inversions.length} order inversion(s)` : ""}`,
    "",
    "Prioritized Revision Plan:",
    ...report.actions.map(
      (a, i) => `  ${i + 1}. [${a.priority}] ${a.title_zh}\n     ${a.detail_zh}`,
    ),
  ];
  return lines.join("\n");
}

function formatRules(layer: LayerFilterOption, format: OutputFormat): string {
  const rules = RULE_CATALOG.filter(
    (r) => layer === "all" || r.layer === layer,
  );
  if (format === "json") {
    return JSON.stringify({ count: rules.length, rules }, null, 2);
  }
  if (format === "markdown") {
    const lines = [
      "| Code | Layer | Severity | Profiles | Description |",
      "| --- | --- | --- | --- | --- |",
      ...rules.map(
        (r) =>
          `| \`${r.code}\` | ${r.layer} | ${r.severity} | ${r.profiles.join(", ")} | ${r.titleZh} / ${r.descriptionEn} |`,
      ),
    ];
    return lines.join("\n");
  }
  return rules
    .map(
      (r) =>
        `[${r.severity.toUpperCase()} · ${r.layer}] ${r.code} — ${r.titleZh} (${r.titleEn})\n  ${r.descriptionEn}`,
    )
    .join("\n");
}

function sortFindings(findings: Finding[]): Finding[] {
  const rank = { error: 0, warning: 1, info: 2 };
  return [...findings].sort((a, b) => rank[a.severity] - rank[b.severity]);
}

function formatMarkdown(
  source: string,
  inputKind: "ir" | "markdown" | "latex",
  profile: ProseProfile,
  result: ReturnType<typeof analyzeInput>["result"],
  filtered: Finding[],
  summaryOnly: boolean,
): string {
  const sev = countBySeverity(result.findings);
  const layers = countByLayer(result.findings);
  const lines = [
    `## Manuscript IR Linter Report · \`${source}\``,
    "",
    `- **Input**: ${inputKind.toUpperCase()} · **Profile**: \`${profile}\``,
    `- **Counts**: ${result.nodes.length} nodes · ${result.concepts.length} concepts · **${sev.error} errors** · **${sev.warning} warnings** · ${sev.info} info`,
    `- **Layers**: Structure=${layers.structure} · Prose=${layers.prose}${result.prose ? ` · Claim signals=${result.prose.metrics.claims} · Evidence signals=${result.prose.metrics.evidence}` : " · Argument signals: UNKNOWN"}`,
  ];
  lines.push(`Structure checks: ${checksFor(result).structure} · Evidence consistency: UNKNOWN · Semantic review: UNKNOWN`);
  if (summaryOnly) return lines.join("\n");
  if (filtered.length === 0) {
    lines.push("", "_No findings matched the current filters._");
    return lines.join("\n");
  }
  lines.push(
    "",
    "| Severity | Layer | Code | Node | Message | Suggestion |",
    "| --- | --- | --- | --- | --- | --- |",
  );
  for (const f of sortFindings(filtered)) {
    const escCell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
    lines.push(
      `| ${f.severity} | ${f.layer} | \`${f.code}\` | \`${f.node_id ?? "document"}\` | ${escCell(f.message)} | ${escCell(f.suggestion ?? "—")} |`,
    );
  }
  return lines.join("\n");
}

function formatHuman(
  source: string,
  inputKind: "ir" | "markdown" | "latex",
  profile: ProseProfile,
  result: ReturnType<typeof analyzeInput>["result"],
  filtered: Finding[],
  summaryOnly: boolean,
): string {
  const sev = countBySeverity(result.findings);
  const layer = countByLayer(result.findings);
  const lines: string[] = [
    `manuscript-ir-linter v${version} · ${source} (${inputKind.toUpperCase()} · profile=${profile})`,
    `Nodes: ${result.nodes.length} · Concepts: ${result.concepts.length} · Errors: ${sev.error} · Warnings: ${sev.warning} · Info: ${sev.info}`,
    `Layers: Structure=${layer.structure} · Prose=${layer.prose}${result.prose ? ` · Claim signals=${result.prose.metrics.claims} · Evidence signals=${result.prose.metrics.evidence}` : " · Argument signals: UNKNOWN"}`,
  ];
  if (result.prose) {
    const m = result.prose.metrics;
    lines.push(
      `Argument: ${m.paragraphs} paragraphs · ${m.claims} claims · ${m.evidence} evidence · ${m.bridges} bridges · ${m.cited} cited`,
    );
  }
  lines.push(`Structure checks: ${checksFor(result).structure} · Evidence consistency: UNKNOWN · Semantic review: UNKNOWN`);
  if (summaryOnly) return lines.join("\n");
  if (filtered.length === 0) {
    lines.push("", "No findings detected. Human review is still recommended.");
    return lines.join("\n");
  }
  lines.push("", "Findings:");
  for (const f of sortFindings(filtered)) {
    const loc = f.node_id ? `@${f.node_id}` : "@document";
    const conf =
      f.confidence !== undefined ? ` ${Math.round(f.confidence * 100)}%` : "";
    lines.push(
      `  [${f.severity.toUpperCase()} · ${f.layer}${conf}] ${f.code} (${loc})`,
    );
    lines.push(`    ${f.message}`);
    if (f.spans && f.spans.length > 0) {
      lines.push(`    Hits: ${f.spans.map((s) => s.text).join(" · ")}`);
    }
    if (f.suggestion) {
      lines.push(`    Suggestion: ${f.suggestion}`);
    }
  }
  return lines.join("\n");
}

const WRITE_USAGE = `manuscript-ir-linter write
  write styles
  write study <exemplar.md>                          Prepare private notes
  write distill <exemplar.md> <notes.json>           Emit a reusable brief
  write survey <corpus.json>
  write synthesize <corpus.json> <mapping.json>
  write propose <brief.json>
  write compare <brief.json> <stories.json>
  write feedback <brief.json> [history.json]
  write learn <brief.json> <feedback.json>
  write init [style]                                  Default style is open
  write plan <brief.json>
  write reader <opening.md>                           Only the excerpt for the reader
  write review <brief.json> <draft.md> [base.md]
  write check <brief.json> <draft.md> <answers.json> [base.md]

All actions return JSON on stdout. Files are read locally and never modified.
Fill the init brief before planning. Fill the review template before checking.
Give a blind reader only the reader output. Remove identifying details first.`;

async function writingCommand([action, ...args]: string[]) {
  if ((action === "--help" || action === "-h") && !args.length) {
    console.log(WRITE_USAGE);
    return;
  }
  const fields: Record<string, string[]> = writingFields;
  // Validate arity before touching any input, especially for blind reader packets.
  const keys = Object.hasOwn(fields, action) && fields[action];
  if (!keys || args.length > keys.length || args.some(arg => !arg || arg.startsWith("-")) ||
      keys.slice(args.length).some(key => key !== "style" && key !== "base" && key !== "history")) {
    throw new Error(WRITE_USAGE);
  }
  const input: Record<string, unknown> = { action };
  for (const [i, value] of args.entries()) {
    const key = keys[i];
    if (key === "style") {
      input.style = value;
      continue;
    }
    const text = await readFile(value, "utf8");
    if (!["exemplar", "draft", "base"].includes(key)) {
      try { input[key] = JSON.parse(text); }
      catch { throw new Error(`Invalid ${key} JSON`); }
    } else input[key] = text;
  }
  console.log(JSON.stringify(runWriting(input), null, 2));
}

async function main() {
  if (process.argv[2] === "write") return writingCommand(process.argv.slice(3));
  if (["--version", "-V"].includes(process.argv[2])) { console.log(version); return; }
  const options = parseArgs(process.argv.slice(2));

  if (options.command === "snapshot") {
    if (options.positional.length !== 1) fail("snapshot expects <source-file>.");
    const src = await readSource(options.positional[0]);
    const snap = await saveSnapshot(".mil/snapshot.json", options.positional[0], src.text);
    process.stdout.write(`Snapshot saved to .mil/snapshot.json\nSHA-256: ${snap.source.sha256}\n`);
    return;
  }

  if (options.command === "check") {
    if (options.positional.length !== 1) fail("check expects <source-file>.");
    const src = await readSource(options.positional[0]);
    const report = await checkSnapshot(".mil/snapshot.json", options.positional[0], src.text, options.onlyNew);
    process.stdout.write(formatRegression(report, options.format === "json" ? "json" : options.format) + "\n");
    if (report.diagnostics.some(d => d.severity === "error")) process.exitCode = 1;
    return;
  }

  if (options.command === "diff") {
    const base = options.basePath ?? options.positional[0]; const head = options.headPath ?? options.positional[1];
    if (!base || !head) fail("diff expects --base <file> --head <file> or two file arguments.");
    const b = await readSource(base); const h = await readSource(head);
    const report = compareRegression(b.text, h.text, { beforePath: base, afterPath: head });
    process.stdout.write(formatRegression(report, options.format === "json" ? "json" : options.format) + "\n");
    if (report.diagnostics.some(d => d.severity === "error")) process.exitCode = 1;
    return;
  }

  if (options.command === "mcp") {
    startMcpServer();
    return;
  }

  if (options.command === "rules") {
    process.stdout.write(`${formatRules(options.layer, options.format)}\n`);
    return;
  }

  if (options.command === "blueprint") {
    const src = await readSource(options.positional[0]);
    const bp = extractLogicBlueprint(src.text, {
      title: src.label !== "stdin" ? src.label.replace(/^.*\//, "") : undefined,
      sectionFilter: options.sectionFilter,
    });
    process.stdout.write(`${formatBlueprint(bp, options.format)}\n`);
    return;
  }

  if (options.command === "adapt") {
    if (options.positional.length < 2) {
      fail("adapt requires two arguments: <exemplar-file> <target-file>");
    }
    const exSrc = await readSource(options.positional[0]);
    const tgSrc = await readSource(options.positional[1]);
    const report = compareToBlueprint(exSrc.text, tgSrc.text, {
      exemplarTitle: exSrc.label.replace(/^.*\//, ""),
      targetTitle: tgSrc.label.replace(/^.*\//, ""),
      sectionFilter: options.sectionFilter,
      proseProfile: options.profile,
      optionalMoves: options.optionalMoves,
    });
    process.stdout.write(`${formatAdaptation(report, options.format)}\n`);
    return;
  }

  if (options.command === "deep-packet") {
    if (options.positional.length < 1 || options.positional.length > 2) {
      fail("deep-packet expects <target-file> [exemplar-file].");
    }
    const tg = await readSource(options.positional[0]);
    const ex = options.positional[1]
      ? await readSource(options.positional[1])
      : null;
    const packet = prepareDeepAuditPacket({
      targetContent: tg.text,
      targetTitle:
        tg.label !== "stdin" ? tg.label.replace(/^.*\//, "") : undefined,
      exemplarContent: ex?.text,
      exemplarTitle:
        ex && ex.label !== "stdin" ? ex.label.replace(/^.*\//, "") : undefined,
      sectionFilter: options.sectionFilter,
      proseProfile: options.profile,
      optionalMoves: options.optionalMoves,
    });
    process.stdout.write(`${JSON.stringify(packet, null, 2)}\n`);
    return;
  }

  if (options.command === "validate-deep") {
    const src = await readSource(options.positional[0]);
    if (options.positional.length > 3) throw new Error("Expected audit, target and optional exemplar");
    const target = options.positional[1] ? (await readSource(options.positional[1])).text : undefined;
    const exemplar = options.positional[2] ? (await readSource(options.positional[2])).text : undefined;
    const res = validateDeepLogicAudit(src.text);
    if (!res.valid || !res.audit || !res.stats) {
      process.stderr.write(
        `Invalid DeepLogicAudit JSON:\n- ${res.errors.join("\n- ")}\n`,
      );
      process.exitCode = 1;
      return;
    }
    if (options.htmlOut) {
      await writeFile(
        options.htmlOut,
        createDeepAuditReportHtml(res.audit, target, exemplar),
        "utf8",
      );
      process.stderr.write(
        `Wrote deep logic HTML report to ${options.htmlOut}\n`,
      );
    }
    process.stdout.write(
      `${JSON.stringify({ valid: true, source_status: sourceStatus(res.audit, target, exemplar), mode: res.audit.mode, overall_logic_score: res.audit.overall_logic_score, stats: res.stats }, null, 2)}\n`,
    );
    return;
  }

  if (options.positional.length > 1) {
    fail(`Only one input file is supported for lint; got: ${options.positional.join(", ")}`);
  }

  const input = await readSource(options.positional[0]);
  const effectiveMode: InputMode =
    options.mode === "auto" ? input.extHint : options.mode;

  const { ir, result, inputKind } = analyzeInput(input.text, {
    mode: effectiveMode,
    proseProfile: options.profile,
    sectionFilter: options.sectionFilter,
    title:
      input.label !== "stdin"
        ? input.label.replace(/^.*\//, "").replace(/\.[^.]+$/, "")
        : undefined,
  });

  if (options.emitIr) {
    process.stdout.write(`${JSON.stringify(ir, null, 2)}\n`);
    return;
  }

  if (options.htmlOut) {
    const html = createAuditReport(ir, result, input.label);
    await writeFile(options.htmlOut, html, "utf8");
    process.stderr.write(
      `Wrote standalone HTML audit report to ${options.htmlOut}\n`,
    );
  }

  if (options.impactId) {
    const items = findImpact(result, options.impactId);
    if (options.format === "json") {
      process.stdout.write(
        `${JSON.stringify({ target: options.impactId, count: items.length, impacted: items }, null, 2)}\n`,
      );
    } else if (items.length === 0) {
      process.stdout.write(
        `No downstream nodes impacted by "${options.impactId}".\n`,
      );
    } else {
      process.stdout.write(
        `Downstream impact for "${options.impactId}" (${items.length} nodes):\n`,
      );
      for (const item of items) {
        process.stdout.write(
          `  - ${item.node_id}: ${item.reasons.join("; ")}\n`,
        );
      }
    }
    return;
  }

  const filtered = filterFindings(result.findings, {
    layer: options.layer,
    minSeverity: options.minSeverity,
  });

  if (options.format === "json") {
    const report = createUnifiedReport(ir, result, input.label);
    const out =
      options.layer === "all" && options.minSeverity === "info"
        ? report
        : {
            ...report,
            filter: {
              layer: options.layer,
              min_severity: options.minSeverity,
            },
            findings: filtered,
          };
    process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
  } else if (options.format === "markdown") {
    process.stdout.write(
      `${formatMarkdown(input.label, inputKind, options.profile, result, filtered, options.summaryOnly)}\n`,
    );
  } else {
    process.stdout.write(
      `${formatHuman(input.label, inputKind, options.profile, result, filtered, options.summaryOnly)}\n`,
    );
  }

  const sev = countBySeverity(result.findings);
  if (
    (options.failOn === "error" && sev.error > 0) ||
    (options.failOn === "warning" && (sev.error > 0 || sev.warning > 0))
  ) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  const detail = process.argv[2] === "write" ? JSON.stringify({ error: message }) : `Error: ${message}`;
  process.stderr.write(detail + "\n");
  process.exitCode = 1;
});
