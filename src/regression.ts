import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { analyzeInput, type UnifiedAnalysisBundle } from "./index";

export const REGRESSION_SCHEMA_VERSION = "0.1.0" as const;
export type RegressionStatus = "introduced" | "persistent" | "resolved" | "unknown";
export interface RegressionDiagnostic {
  code: "NUMERIC_CLAIM_MISMATCH" | "DEFINITION_REMOVED" | "BROKEN_EVIDENCE_LINK" | "COMMITMENT_REMOVED" | "SCOPE_REMOVED";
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
function numericDiagnostics(before: string, after: string, beforeBundle: UnifiedAnalysisBundle, afterBundle: UnifiedAnalysisBundle): RegressionDiagnostic[] {
  const b = numbers(before), a = numbers(after), result: RegressionDiagnostic[] = [];
  const group = (text: string, x: { index: number }) => text.slice(Math.max(0, x.index - 55), x.index + 55).replace(/\d+(?:\.\d+)?/g, "#").replace(/\s+/g, " ").trim();
  const beforeGroups = new Map<string, number[]>(), afterGroups = new Map<string, number[]>();
  for (const x of b) { const key = `${x.unit}|${group(before, x)}`; beforeGroups.set(key, [...(beforeGroups.get(key) ?? []), x.value]); }
  for (const x of a) { const key = `${x.unit}|${group(after, x)}`; afterGroups.set(key, [...(afterGroups.get(key) ?? []), x.value]); }
  for (const [key, oldValues] of beforeGroups) {
    const newValues = afterGroups.get(key); if (!newValues || oldValues.length < 2) continue;
    const oldSet = new Set(oldValues.map(String)), newSet = new Set(newValues.map(String));
    if ([...oldSet].some(v => !newSet.has(v)) && [...newSet].some(v => !oldSet.has(v))) {
      result.push({ code: "NUMERIC_CLAIM_MISMATCH", severity: "error", status: "introduced", message: `A numeric claim changed while a repeated claim still carries the previous value.`, before: oldValues.join(", "), after: newValues.join(", "), locations: ["repeated-claim"], reason: `Repeated claim context ${key.slice(0, 90)} has inconsistent values across the manuscript.` });
    }
  }
  // A conservative fallback catches repeated units whose surrounding prose differs (e.g. abstract vs table).
  const byUnit = (xs: typeof b) => xs.reduce((m, x) => m.set(x.unit, [...(m.get(x.unit) ?? []), x.value]), new Map<string, number[]>());
  const bo = byUnit(b), an = byUnit(a);
  for (const [unit, oldValues] of bo) {
    const newValues = an.get(unit) ?? []; if (oldValues.length < 2 || newValues.length !== oldValues.length) continue;
    const oldSet = new Set(oldValues.map(String)), newSet = new Set(newValues.map(String));
    if ([...oldSet].some(v => !newSet.has(v)) || [...newSet].some(v => !oldSet.has(v)))
      result.push({ code: "NUMERIC_CLAIM_MISMATCH", severity: "error", status: "introduced", message: `Repeated ${unit || "numeric"} claims disagree after this change.`, before: oldValues.join(", "), after: newValues.join(", "), locations: ["repeated-claim"], reason: "At least one repeated numeric value changed while another value remained unchanged. Review the linked claims." });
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
  const diagnostics = [...numericDiagnostics(before, after, base, head), ...structuralDiagnostics(before, after, base, head)];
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
  const lines = [`${title}`, `${report.diagnostics.length} new error(s) · base ${report.base?.sha256.slice(0, 12) ?? "—"} · head ${report.head.sha256.slice(0, 12)}`, ""];
  if (!report.diagnostics.length) return lines.concat("No new regressions detected.").join("\n");
  for (const d of report.diagnostics) lines.push(`${d.severity.toUpperCase()}  ${d.code}\n  ${d.message}\n  Why: ${d.reason}\n  Location: ${d.locations.join(", ")}`);
  return format === "markdown" ? lines.map(x => x).join("\n") : lines.join("\n");
}
