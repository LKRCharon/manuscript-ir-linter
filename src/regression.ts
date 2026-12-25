import { revisionSignals } from "./revision-signals";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { analyzeInput, type UnifiedAnalysisBundle } from "./index";

export const REGRESSION_SCHEMA_VERSION = "0.1.0" as const;
export type RegressionStatus = "introduced" | "persistent" | "resolved" | "unknown";
export interface RegressionDiagnostic {
  code: "CITATION_REMOVED" | "SUBSET_COUNT_CHANGED" | "SUBSET_EXCEEDS_TOTAL" | "QUALIFIER_REMOVED" | "CLAIM_POLARITY_CHANGED" | "NUMERIC_CLAIM_MISMATCH" | "DEFINITION_REMOVED" | "BROKEN_EVIDENCE_LINK" | "COMMITMENT_REMOVED" | "SCOPE_REMOVED";
  severity: "error" | "warning";
  status: RegressionStatus;
  message: string;
  before?: string;
  after?: string;
  locations: string[];
  reason: string;
}
export interface RegressionSnapshot {
  schema_version: typeof REGRESSION_SCHEMA_VERSION;
  created_at: string;
  source: { path: string; sha256: string; content: string };
  input_kind: string;
  diagnostics: RegressionDiagnostic[];
}
export interface RegressionReport {
  schema_version: typeof REGRESSION_SCHEMA_VERSION;
  mode: "snapshot" | "check" | "diff";
  base: { path: string; sha256: string } | null;
  head: { path: string; sha256: string };
  only_new: boolean;
  diagnostics: RegressionDiagnostic[];
  summary: { introduced: number; persistent: number; resolved: number; unknown: number };
}

function sha256(text: string) { return createHash("sha256").update(text).digest("hex"); }
function locations(bundle: UnifiedAnalysisBundle, needle: string): string[] {
  const out: string[] = [];
  for (const n of bundle.result.nodes) {
    if (n.node.text?.includes(needle)) out.push(n.id);
  }
  return out.length ? out : ["document"];
}
function numbers(text: string) {
  const out: Array<{ raw: string; value: number; unit: string; index: number }> = [];
  const re = /(?<![\w])([+-]?\d+(?:\.\d+)?)(\s*(?:%|百分点|percentage points|percent|ms|s|秒|分钟|hours?|GB|MB))?/gi;
  for (const m of text.matchAll(re)) out.push({ raw: m[0], value: Number(m[1]), unit: (m[2] ?? "").trim().toLowerCase(), index: m.index ?? 0 });
  return out;
}
function numericDiagnostics(beforeBundle: UnifiedAnalysisBundle, afterBundle: UnifiedAnalysisBundle): RegressionDiagnostic[] {
  // A unit shared across the manuscript does not establish that the metric
  // repeats. Require an originally repeated value that still occurs after
  // editing, a changed counterpart, and shared wording near that value.
  const result: RegressionDiagnostic[] = [];
  function mentions(bundle: UnifiedAnalysisBundle) {
    const list: {value:number; unit:string; id:string; text:string; label:string}[] = [];
    for (const {id,node} of bundle.result.nodes) {
      if (!node.text || node.block_kind === "code") continue;
      for (const m of numbers(node.text)) {
        const prefix = node.text.slice(0,m.index).trim().toLowerCase()
          .replace(/(?:\bis|\bwas|为|达到|:|：)\s*$/, "").trim();
        const label = prefix.match(/[a-z]{3,}$|[\u4e00-\u9fff]{2,5}$/)?.[0];
        if (label) list.push({value:m.value, unit:m.unit, id, text:node.text, label});
      }
    }
    return list;
  }
  const b = mentions(beforeBundle), a = mentions(afterBundle);
  const groups = new Map<string, typeof a>();
  for (const x of b) {
    const key = x.label + "|" + x.unit;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(x);
  }
  for (const group of groups.values()) {
    if (group.length < 2 || new Set(group.map(x=>x.value)).size !== 1) continue;
    const x = group[0];
    const now = a.filter(y=>x.unit===y.unit && x.label===y.label);
    if (now.length !== group.length || !now.some(y=>y.value===x.value)) continue;
    for (const y of now.filter(y=>y.value!==x.value))
      result.push({code:"NUMERIC_CLAIM_MISMATCH",severity:"error",status:"introduced",
        message:"Repeated numeric claims now disagree for " + x.label,
        before: String(x.value)+x.unit, after: String(y.value)+y.unit,
        locations: [...new Set(now.map(n=>n.id))],
        reason:"Check metric, split, unit and population before editing the repeated value."});
  }
  return result;
}

function structuralDiagnostics(before: string, after: string, beforeBundle: UnifiedAnalysisBundle, afterBundle: UnifiedAnalysisBundle): RegressionDiagnostic[] {
  const result: RegressionDiagnostic[] = [];
  const beforeConcepts = new Map(beforeBundle.ir.concepts.map(c => [c.id, c]));
  for (const c of beforeBundle.ir.concepts) {
    const now = afterBundle.ir.concepts.find(x => x.id === c.id);
    if (!now && before.includes(c.term)) result.push({ code: "DEFINITION_REMOVED", severity: "error", status: "introduced", message: `Definition removed for concept “${c.term}” while references remain.`, before: c.term, locations: locations(afterBundle, c.term), reason: "The base IR defined this concept and the head no longer defines it." });
  }
  for (const c of beforeBundle.ir.concepts) {
    if (c.depends_on?.some(id => !afterBundle.ir.concepts.some(x => x.id === id))) result.push({ code: "BROKEN_EVIDENCE_LINK", severity: "error", status: "introduced", message: `Concept “${c.term}” keeps a dependency that was removed.`, locations: [c.id], reason: "A declared dependency target is absent from the head IR." });
  }
  const promises = [...before.matchAll(/<!--\s*ir:promise\s+([\s\S]*?)-->/gi)].map(m => m[1].trim());
  for (const p of promises) if (!after.includes(p)) result.push({ code: "COMMITMENT_REMOVED", severity: "warning", status: "introduced", message: `A declared commitment was removed: ${p}`, before: p, locations: ["document"], reason: "An explicit ir:promise directive is absent from the head." });
  const scopes = [...before.matchAll(/<!--\s*ir:scope\s+([\s\S]*?)-->/gi)].map(m => m[1].trim());
  for (const s of scopes) if (!after.includes(s)) result.push({ code: "SCOPE_REMOVED", severity: "warning", status: "introduced", message: `A declared scope condition was removed: ${s}`, before: s, locations: ["document"], reason: "An explicit ir:scope directive is absent from the head." });
  void beforeConcepts;
  return result;
}
export function compareRegression(before: string, after: string, options: { beforePath?: string; afterPath?: string } = {}): RegressionReport {
  const base = analyzeInput(before, { mode: "auto", proseProfile: "off" });
  const head = analyzeInput(after, { mode: "auto", proseProfile: "off" });
  const diagnostics = [...revisionSignals(base,head), ...numericDiagnostics(base, head), ...structuralDiagnostics(before, after, base, head)];
  const summary = { introduced: diagnostics.length, persistent: 0, resolved: 0, unknown: 0 };
  return { schema_version: REGRESSION_SCHEMA_VERSION, mode: "diff", base: { path: options.beforePath ?? "base", sha256: sha256(before) }, head: { path: options.afterPath ?? "head", sha256: sha256(after) }, only_new: true, diagnostics, summary };
}
export async function saveSnapshot(path: string, sourcePath: string, content: string) {
  const bundle = analyzeInput(content, { mode: "auto", proseProfile: "off" });
  const snap: RegressionSnapshot = { schema_version: REGRESSION_SCHEMA_VERSION, created_at: new Date().toISOString(), source: { path: resolve(sourcePath), sha256: sha256(content), content }, input_kind: bundle.inputKind, diagnostics: [] };
  await mkdir(dirname(path), { recursive: true }); await writeFile(path, JSON.stringify(snap, null, 2) + "\n", "utf8"); return snap;
}
export async function loadSnapshot(path: string): Promise<RegressionSnapshot> { return JSON.parse(await readFile(path, "utf8")) as RegressionSnapshot; }
export async function checkSnapshot(snapshotPath: string, sourcePath: string, content: string, onlyNew = true) {
  const snap = await loadSnapshot(snapshotPath); const report = compareRegression(snap.source.content, content, { beforePath: snap.source.path, afterPath: sourcePath }); report.mode = "check"; report.only_new = onlyNew; return onlyNew ? { ...report, diagnostics: report.diagnostics.filter(d => d.status === "introduced") } : report;
}
export function formatRegression(report: RegressionReport, format: "text" | "json" | "markdown" = "text") {
  if (format === "json") return JSON.stringify(report, null, 2);
  const title = report.mode === "check" ? "Manuscript Regression Check" : "Manuscript Regression Report";
  const lines = [`${title}`, `${report.diagnostics.length} new diagnostic(s) · base ${report.base?.sha256.slice(0, 12) ?? "—"} · head ${report.head.sha256.slice(0, 12)}`, ""];
  if (!report.diagnostics.length) return lines.concat("No new regressions detected.").join("\n");
  for (const d of report.diagnostics) lines.push(`${d.severity.toUpperCase()}  ${d.code}\n  ${d.message}${d.before ? "\n  Before: " + d.before : ""}${d.after ? "\n  After: " + d.after : ""}\n  Why: ${d.reason}\n  Location: ${d.locations.join(", ")}`);
  return format === "markdown" ? lines.map(x => x).join("\n") : lines.join("\n");
}
