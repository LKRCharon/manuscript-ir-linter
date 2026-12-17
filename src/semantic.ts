import {
  compareToBlueprint,
  extractLogicBlueprint,
  type AdaptationReport,
  type LogicBlueprint,
  type MoveKind,
} from "./blueprint";
import {
  DISCOURSE_ORDER,
  DISCOURSE_SPECS,
  type DiscourseDistribution,
  type DiscourseRole,
} from "./discourse";
import type { ProseProfile } from "./prose";

export const SEMANTIC_AUDIT_SCHEMA_VERSION = "0.1.0" as const;

export type SemanticGapCategory =
  | "unstated_assumption"
  | "scope_shift"
  | "unsupported_leap"
  | "false_equivalence"
  | "missing_counterargument"
  | "exemplar_depth_gap"
  | "structural_disconnect";

export const SEMANTIC_GAP_LABELS: Record<
  SemanticGapCategory,
  { zh: string; en: string }
> = {
  unstated_assumption: { zh: "隐含前提", en: "Unstated Assumption" },
  scope_shift: { zh: "作用域漂移", en: "Scope Shift" },
  unsupported_leap: { zh: "隐式逻辑跳步", en: "Unsupported Leap" },
  false_equivalence: { zh: "不当类比", en: "False Equivalence" },
  missing_counterargument: { zh: "缺少反例/边界", en: "Missing Counterexample" },
  exemplar_depth_gap: { zh: "范本深度断层", en: "Exemplar Depth Gap" },
  structural_disconnect: { zh: "段落衔接断裂", en: "Structural Disconnect" },
};

export interface SemanticDiscourseUnit {
  id: string;
  doc: "target" | "exemplar";
  section: string;
  text: string;
  role: DiscourseRole;
  implicit?: boolean;
  supports?: string[];
  weakness?: string;
}

export interface SemanticGap {
  id: string;
  severity: "error" | "warning" | "info";
  category: SemanticGapCategory;
  title: string;
  location?: string;
  unit_ids?: string[];
  quote?: string;
  explanation: string;
  fix_suggestion: string;
}

export interface AdaptationArcStage {
  stage: string;
  exemplar_pattern: string;
  target_status: "aligned" | "shallow" | "missing";
  rewrite_instruction: string;
}

export interface ParagraphRewriteProposal {
  target_section: string;
  diagnosis: string;
  draft_before?: string;
  suggested_after: string;
  factual_checks_needed?: string[];
}

import { bindSource, isBinding, sourceStatus, type SourceBinding } from "./binding";

export interface DeepLogicAudit {
  binding?: SourceBinding;
  schema_version: "0.1.0";
  kind: "mil_deep_logic_audit";
  mode: "single" | "adapt";
  generated_by?: string;
  document_title: string;
  exemplar_title?: string;
  summary: string;
  overall_logic_score: number;
  discourse_units: SemanticDiscourseUnit[];
  semantic_gaps: SemanticGap[];
  adaptation_arc?: AdaptationArcStage[];
  paragraph_rewrites?: ParagraphRewriteProposal[];
}

export interface DeepLogicStats {
  target_distribution: DiscourseDistribution;
  exemplar_distribution: DiscourseDistribution | null;
  implicit_units: number;
  support_edges: number;
  weakness_annotations: number;
  gap_counts: { error: number; warning: number; info: number };
}

export interface ValidateDeepLogicResult {
  valid: boolean;
  errors: string[];
  audit: DeepLogicAudit | null;
  stats: DeepLogicStats | null;
}

export interface DeepAuditScaffoldUnit {
  id: string;
  doc: "target" | "exemplar";
  section: string;
  block_kind: "paragraph" | "code" | "figure";
  text: string;
  heuristic_role: DiscourseRole;
  heuristic_reason: string;
}

export interface DeepAuditPacket {
  binding: SourceBinding;
  schema_version: "0.1.0";
  mode: "single" | "adapt";
  document_title: string;
  exemplar_title?: string;
  heuristic_baseline: {
    target_discourse: DiscourseDistribution;
    exemplar_discourse?: DiscourseDistribution;
    alignment_score?: number | null;
    optional_moves?: MoveKind[];
    order_inversions?: string[];
    missing_moves?: string[];
    partial_moves?: string[];
  };
  units: DeepAuditScaffoldUnit[];
  instructions_for_agent: string;
}

const VALID_ROLES = new Set<string>(DISCOURSE_ORDER.filter(r => r !== "unknown"));
const VALID_CATEGORIES = new Set<string>(Object.keys(SEMANTIC_GAP_LABELS));
const VALID_SEVERITIES = new Set(["error", "warning", "info"]);
const VALID_ARC_STATUS = new Set(["aligned", "shallow", "missing"]);

export function isDeepLogicAuditObject(raw: unknown): raw is DeepLogicAudit {
  return (
    Boolean(raw) &&
    typeof raw === "object" &&
    (raw as Record<string, unknown>).kind === "mil_deep_logic_audit"
  );
}

export function computeSemanticDistribution(
  units: SemanticDiscourseUnit[],
): DiscourseDistribution {
  const counts: Record<DiscourseRole, number> = {
    motivation: 0,
    mechanism: 0,
    procedure: 0,
    evidence: 0,
    interpretation: 0,
    comparison: 0,
    unknown: 0, caveat: 0,
  };
  for (const u of units) {
    if (VALID_ROLES.has(u.role)) {
      counts[u.role] += 1;
    }
  }
  const total = units.length;
  const ratios = {} as Record<DiscourseRole, number>;
  for (const role of DISCOURSE_ORDER) {
    ratios[role] = total > 0 ? Number((counts[role] / total).toFixed(3)) : 0;
  }
  return { counts, ratios, total_units: total };
}

export function computeDeepLogicStats(audit: DeepLogicAudit): DeepLogicStats {
  const targetUnits = audit.discourse_units.filter((u) => u.doc === "target");
  const exemplarUnits = audit.discourse_units.filter(
    (u) => u.doc === "exemplar",
  );
  const gapCounts = { error: 0, warning: 0, info: 0 };
  for (const g of audit.semantic_gaps) {
    gapCounts[g.severity] += 1;
  }
  return {
    target_distribution: computeSemanticDistribution(targetUnits),
    exemplar_distribution:
      exemplarUnits.length > 0
        ? computeSemanticDistribution(exemplarUnits)
        : null,
    implicit_units: audit.discourse_units.filter((u) => Boolean(u.implicit))
      .length,
    support_edges: audit.discourse_units.reduce(
      (sum, u) => sum + (u.supports?.length ?? 0),
      0,
    ),
    weakness_annotations: audit.discourse_units.filter((u) =>
      Boolean(u.weakness?.trim()),
    ).length,
    gap_counts: gapCounts,
  };
}

export function validateDeepLogicAudit(
  input: unknown,
): ValidateDeepLogicResult {
  let obj: unknown = input;
  if (typeof input === "string") {
    try {
      obj = JSON.parse(input);
    } catch (err) {
      return {
        valid: false,
        errors: [
          `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
        ],
        audit: null,
        stats: null,
      };
    }
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return {
      valid: false,
      errors: ["Root value must be a JSON object."],
      audit: null,
      stats: null,
    };
  }
  const rec = obj as Record<string, unknown>;
  const errors: string[] = [];

  if (rec.binding !== undefined && !isBinding(rec.binding)) errors.push("Invalid source binding");
  if (rec.kind !== "mil_deep_logic_audit") {
    errors.push(`Expected kind="mil_deep_logic_audit", got ${String(rec.kind)}.`);
  }
  if (rec.schema_version !== SEMANTIC_AUDIT_SCHEMA_VERSION) {
    errors.push(
      `Expected schema_version="${SEMANTIC_AUDIT_SCHEMA_VERSION}", got ${String(rec.schema_version)}.`,
    );
  }
  if (typeof rec.document_title !== "string" || !rec.document_title.trim()) {
    errors.push("document_title must be a non-empty string.");
  }
  if (typeof rec.summary !== "string" || !rec.summary.trim()) {
    errors.push("summary must be a non-empty string.");
  }
  const score = Number(rec.overall_logic_score);
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    errors.push("overall_logic_score must be a number between 0 and 100.");
  }

  const units: SemanticDiscourseUnit[] = [];
  if (!Array.isArray(rec.discourse_units) || rec.discourse_units.length === 0) {
    errors.push("discourse_units must be a non-empty array.");
  } else {
    for (let i = 0; i < rec.discourse_units.length; i += 1) {
      const raw = rec.discourse_units[i];
      if (!raw || typeof raw !== "object") {
        errors.push(`discourse_units[${i}] must be an object.`);
        continue;
      }
      const u = raw as Record<string, unknown>;
      const id = typeof u.id === "string" ? u.id.trim() : "";
      const doc = u.doc === "exemplar" ? "exemplar" : u.doc === "target" ? "target" : "";
      const section = typeof u.section === "string" ? u.section.trim() : "";
      const text = typeof u.text === "string" ? u.text.trim() : "";
      const role = typeof u.role === "string" ? u.role.trim() : "";
      if (!id) errors.push(`discourse_units[${i}].id is required.`);
      if (!doc) errors.push(`discourse_units[${i}].doc must be "target" or "exemplar".`);
      if (!text) errors.push(`discourse_units[${i}].text is required.`);
      if (!VALID_ROLES.has(role)) {
        errors.push(
          `discourse_units[${i}].role "${role}" invalid. Must be one of: ${[...VALID_ROLES].join(", ")}.`,
        );
      }
      if (id && doc && text && VALID_ROLES.has(role)) {
        units.push({
          id,
          doc,
          section: section || "Body",
          text,
          role: role as DiscourseRole,
          implicit: Boolean(u.implicit),
          supports: Array.isArray(u.supports)
            ? u.supports.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
            : undefined,
          weakness:
            typeof u.weakness === "string" && u.weakness.trim()
              ? u.weakness.trim()
              : undefined,
        });
      }
    }
  }

  const gaps: SemanticGap[] = [];
  if (!Array.isArray(rec.semantic_gaps)) {
    errors.push("semantic_gaps must be an array.");
  } else {
    for (let i = 0; i < rec.semantic_gaps.length; i += 1) {
      const raw = rec.semantic_gaps[i];
      if (!raw || typeof raw !== "object") {
        errors.push(`semantic_gaps[${i}] must be an object.`);
        continue;
      }
      const g = raw as Record<string, unknown>;
      const id = typeof g.id === "string" && g.id.trim() ? g.id.trim() : `gap-${i + 1}`;
      const severity = typeof g.severity === "string" ? g.severity : "";
      const category = typeof g.category === "string" ? g.category : "";
      const title = typeof g.title === "string" ? g.title.trim() : "";
      const explanation = typeof g.explanation === "string" ? g.explanation.trim() : "";
      const fixSuggestion = typeof g.fix_suggestion === "string" ? g.fix_suggestion.trim() : "";

      if (!VALID_SEVERITIES.has(severity)) {
        errors.push(`semantic_gaps[${i}].severity must be error, warning, or info.`);
      }
      if (!VALID_CATEGORIES.has(category)) {
        errors.push(
          `semantic_gaps[${i}].category "${category}" invalid. Must be one of: ${[...VALID_CATEGORIES].join(", ")}.`,
        );
      }
      if (!title) errors.push(`semantic_gaps[${i}].title is required.`);
      if (!explanation) errors.push(`semantic_gaps[${i}].explanation is required.`);
      if (!fixSuggestion) errors.push(`semantic_gaps[${i}].fix_suggestion is required.`);

      if (
        VALID_SEVERITIES.has(severity) &&
        VALID_CATEGORIES.has(category) &&
        title &&
        explanation &&
        fixSuggestion
      ) {
        gaps.push({
          id,
          severity: severity as "error" | "warning" | "info",
          category: category as SemanticGapCategory,
          title,
          location: typeof g.location === "string" ? g.location.trim() : undefined,
          unit_ids: Array.isArray(g.unit_ids)
            ? g.unit_ids.filter((x): x is string => typeof x === "string")
            : undefined,
          quote: typeof g.quote === "string" ? g.quote.trim() : undefined,
          explanation,
          fix_suggestion: fixSuggestion,
        });
      }
    }
  }

  let arc: AdaptationArcStage[] | undefined;
  if (Array.isArray(rec.adaptation_arc)) {
    arc = [];
    for (let i = 0; i < rec.adaptation_arc.length; i += 1) {
      const a = rec.adaptation_arc[i] as Record<string, unknown>;
      const status = typeof a?.target_status === "string" ? a.target_status : "";
      if (
        a &&
        typeof a.stage === "string" &&
        typeof a.exemplar_pattern === "string" &&
        VALID_ARC_STATUS.has(status) &&
        typeof a.rewrite_instruction === "string"
      ) {
        arc.push({
          stage: a.stage.trim(),
          exemplar_pattern: a.exemplar_pattern.trim(),
          target_status: status as "aligned" | "shallow" | "missing",
          rewrite_instruction: a.rewrite_instruction.trim(),
        });
      } else {
        errors.push(`adaptation_arc[${i}] is malformed.`);
      }
    }
  }

  let rewrites: ParagraphRewriteProposal[] | undefined;
  if (Array.isArray(rec.paragraph_rewrites)) {
    rewrites = [];
    for (let i = 0; i < rec.paragraph_rewrites.length; i += 1) {
      const p = rec.paragraph_rewrites[i] as Record<string, unknown>;
      if (
        p &&
        typeof p.target_section === "string" &&
        typeof p.diagnosis === "string" &&
        typeof p.suggested_after === "string"
      ) {
        rewrites.push({
          target_section: p.target_section.trim(),
          diagnosis: p.diagnosis.trim(),
          draft_before:
            typeof p.draft_before === "string" ? p.draft_before.trim() : undefined,
          suggested_after: p.suggested_after.trim(),
          factual_checks_needed: Array.isArray(p.factual_checks_needed)
            ? p.factual_checks_needed.filter((x): x is string => typeof x === "string")
            : undefined,
        });
      } else {
        errors.push(`paragraph_rewrites[${i}] is malformed.`);
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, audit: null, stats: null };
  }

  const hasExemplar = units.some((u) => u.doc === "exemplar");
  const mode: "single" | "adapt" =
    rec.mode === "adapt" || hasExemplar || Boolean(arc?.length)
      ? "adapt"
      : "single";

  const audit: DeepLogicAudit = {
    binding: rec.binding as SourceBinding | undefined,
    schema_version: SEMANTIC_AUDIT_SCHEMA_VERSION,
    kind: "mil_deep_logic_audit",
    mode,
    generated_by:
      typeof rec.generated_by === "string" && rec.generated_by.trim()
        ? rec.generated_by.trim()
        : undefined,
    document_title: (rec.document_title as string).trim(),
    exemplar_title:
      typeof rec.exemplar_title === "string" && rec.exemplar_title.trim()
        ? rec.exemplar_title.trim()
        : undefined,
    summary: (rec.summary as string).trim(),
    overall_logic_score: Math.round(score),
    discourse_units: units,
    semantic_gaps: gaps,
    adaptation_arc: arc,
    paragraph_rewrites: rewrites,
  };

  return {
    valid: true,
    errors: [],
    audit,
    stats: computeDeepLogicStats(audit),
  };
}

function blueprintToUnits(
  bp: LogicBlueprint,
  doc: "target" | "exemplar",
  prefix: "T" | "E",
): DeepAuditScaffoldUnit[] {
  const out: DeepAuditScaffoldUnit[] = [];
  let seq = 0;
  for (const b of bp.blocks) {
    for (const s of b.sentences) {
      seq += 1;
      out.push({
        id: `${prefix}${seq}`,
        doc,
        section: b.section_title,
        block_kind: b.kind,
        text:
          b.kind === "code" && s.text.length > 360
            ? `${s.text.slice(0, 360)}\n...`
            : s.text,
        heuristic_role: s.role,
        heuristic_reason: s.reason,
      });
    }
  }
  return out;
}

export function prepareDeepAuditPacket(options: {
  targetContent: string;
  targetTitle?: string;
  exemplarContent?: string;
  exemplarTitle?: string;
  sectionFilter?: string;
  proseProfile?: ProseProfile;
  optionalMoves?: MoveKind[];
}): DeepAuditPacket {
  const binding = bindSource(options.targetContent, options.exemplarContent, options.sectionFilter);
  if (options.exemplarContent) {
    const report: AdaptationReport = compareToBlueprint(
      options.exemplarContent,
      options.targetContent,
      {
        exemplarTitle: options.exemplarTitle,
        targetTitle: options.targetTitle,
        sectionFilter: options.sectionFilter,
        proseProfile: options.proseProfile,
        optionalMoves: options.optionalMoves,
      },
    );
    const units = [
      ...blueprintToUnits(report.exemplar, "exemplar", "E"),
      ...blueprintToUnits(report.target, "target", "T"),
    ];
    return {
      schema_version: SEMANTIC_AUDIT_SCHEMA_VERSION,
      mode: "adapt",
      document_title: report.target.title,
      exemplar_title: report.exemplar.title,
      heuristic_baseline: {
        target_discourse: report.target.discourse,
        exemplar_discourse: report.exemplar.discourse,
        alignment_score: report.alignment_score,
        optional_moves: report.optional_moves,
        order_inversions: report.order_inversions.map((inv) => inv.detail_zh),
        missing_moves: report.move_matrix
          .filter((m) => m.status === "missing")
          .map((m) => `${m.kind} (${m.label_zh})`),
        partial_moves: report.move_matrix
          .filter((m) => m.status === "partial")
          .map((m) => `${m.kind} (${m.label_zh})`),
      },
      units,
      binding,
      instructions_for_agent: [
        "Copy the packet binding object unchanged into the audit at top level.",
        "Produce a DeepLogicAudit JSON object matching schema_version='0.1.0', kind='mil_deep_logic_audit', mode='adapt'.",
        "1. Re-evaluate every unit's semantic role among: motivation | mechanism | procedure | evidence | interpretation | comparison | caveat. Mark implicit=true whenever the role is inferred from meaning rather than surface keywords.",
        "2. Add `supports` edges (e.g. an evidence unit supporting a mechanism/motivation unit) and concise `weakness` notes on units with subtle logical flaws.",
        "3. In `semantic_gaps`, surface deep flaws regex cannot catch: unstated_assumption, scope_shift, unsupported_leap, false_equivalence, missing_counterargument, exemplar_depth_gap, structural_disconnect.",
        "4. In `adaptation_arc`, map the exemplar's deep rhetorical progression stage-by-stage against the target draft (aligned | shallow | missing).",
        "5. In `paragraph_rewrites`, provide concrete grounded revisions for the weakest sections. NEVER fabricate CLI flags, APIs, or experimental numbers — list any unverified facts in `factual_checks_needed`.",
        "6. Validate and save the JSON via `save_deep_logic_audit` so the user can drop it into the offline MIL web workbench (https://limen.codes/mil/) or inspect the standalone HTML report.",
      ].join("\n"),
    };
  }

  const bp = extractLogicBlueprint(options.targetContent, {
    title: options.targetTitle,
    sectionFilter: options.sectionFilter,
    proseProfile: options.proseProfile,
  });
  const units = blueprintToUnits(bp, "target", "T");
  return {
    schema_version: SEMANTIC_AUDIT_SCHEMA_VERSION,
    mode: "single",
    document_title: bp.title,
    heuristic_baseline: {
      target_discourse: bp.discourse,
    },
    units,
    binding,
    instructions_for_agent: [
      "Copy the packet binding object unchanged into the audit at top level.",
      "Produce a DeepLogicAudit JSON object matching schema_version='0.1.0', kind='mil_deep_logic_audit', mode='single'.",
      "1. Re-evaluate every unit's semantic role among: motivation | mechanism | procedure | evidence | interpretation | comparison | caveat. Mark implicit=true when inferred semantically without explicit cue words.",
      "2. Add `supports` edges linking evidence/interpretation/procedure units to the claims they justify, and add concise `weakness` annotations on units with subtle logical vulnerabilities.",
      "3. In `semantic_gaps`, focus on deep reasoning defects heuristics miss: unstated_assumption, scope_shift, unsupported_leap, false_equivalence, missing_counterargument, structural_disconnect.",
      "4. Validate and save via `save_deep_logic_audit` so the user can view it offline in the MIL web workbench or standalone HTML report.",
    ].join("\n"),
  };
}

const escHtml = (x: unknown) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c]!,
  );

export function createDeepAuditReportHtml(audit: DeepLogicAudit, target?: string, exemplar?: string): string {
  const stats = computeDeepLogicStats(audit);
  const roleColors: Record<DiscourseRole, string> = {
    motivation: "#2c55c9",
    mechanism: "#586882",
    procedure: "#1c7a7a",
    evidence: "#2f7d4c",
    interpretation: "#7a3b96",
    comparison: "#a56a16",
    unknown: "#777", caveat: "#b9382c",
  };
  const gapsHtml = audit.semantic_gaps
    .map(
      (g) =>
        `<div class="gap gap-${g.severity}">` +
        `<div class="gap-head"><span class="badge">${escHtml(g.severity.toUpperCase())}</span><span class="cat">${escHtml(SEMANTIC_GAP_LABELS[g.category].zh)}</span><strong>${escHtml(g.title)}</strong>${g.location ? `<span class="loc">${escHtml(g.location)}</span>` : ""}</div>` +
        (g.quote ? `<blockquote>${escHtml(g.quote)}</blockquote>` : "") +
        `<p>${escHtml(g.explanation)}</p>` +
        `<p class="fix">→ ${escHtml(g.fix_suggestion)}</p>` +
        `</div>`,
    )
    .join("");

  const renderUnits = (doc: "exemplar" | "target") => {
    const list = audit.discourse_units.filter((u) => u.doc === doc);
    let lastSec = "";
    return list
      .map((u) => {
        const secHead =
          u.section !== lastSec
            ? ((lastSec = u.section), `<h4>${escHtml(u.section)}</h4>`)
            : "";
        const spec = DISCOURSE_SPECS[u.role];
        return (
          secHead +
          `<div class="unit" style="border-left-color:${roleColors[u.role]}">` +
          `<div class="u-meta"><span class="u-id">${escHtml(u.id)}</span><span class="u-role" style="color:${roleColors[u.role]}">${escHtml(spec.labelZh)}</span>` +
          (u.implicit ? `<span class="u-imp">隐式</span>` : "") +
          (u.supports?.length
            ? `<span class="u-edge">→ 支持 ${escHtml(u.supports.join(", "))}</span>`
            : "") +
          `</div>` +
          `<div class="u-text">${escHtml(u.text)}</div>` +
          (u.weakness
            ? `<div class="u-weak">⚠ ${escHtml(u.weakness)}</div>`
            : "") +
          `</div>`
        );
      })
      .join("");
  };

  const rewritesHtml = (audit.paragraph_rewrites ?? [])
    .map(
      (rw) =>
        `<div class="rw">` +
        `<h4>${escHtml(rw.target_section)}</h4>` +
        `<p class="muted">${escHtml(rw.diagnosis)}</p>` +
        (rw.draft_before
          ? `<div class="rw-box"><strong>原文：</strong>${escHtml(rw.draft_before)}</div>`
          : "") +
        `<div class="rw-box is-after"><strong>建议改写：</strong>${escHtml(rw.suggested_after)}</div>` +
        (rw.factual_checks_needed?.length
          ? `<div class="rw-checks"><strong>待核验事实：</strong>${rw.factual_checks_needed.map(escHtml).join("；")}</div>`
          : "") +
        `</div>`,
    )
    .join("");

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>MIL Deep Logic Audit — ${escHtml(audit.document_title)}</title>
<style>
  body { margin:0; padding:36px 24px 64px; background:#f8f6f1; color:#1f2128; font:14.5px/1.68 -apple-system,BlinkMacSystemFont,"PingFang SC",serif; }
  .wrap { max-width:1080px; margin:0 auto; }
  h1 { margin:0 0 8px; font:600 26px/1.25 Georgia,"Songti SC",serif; }
  h2 { margin:30px 0 12px; padding-bottom:6px; border-bottom:1px solid rgba(0,0,0,.14); font:600 17px/1.3 Georgia,"Songti SC",serif; }
  h4 { margin:14px 0 6px; font-size:13.5px; color:#555; }
  .meta { color:#666; font-size:13px; margin-bottom:14px; }
  .summary { padding:14px 16px; border-left:3px solid #2c55c9; background:#fff; margin-bottom:20px; }
  .gap { padding:12px 14px; border-left:3px solid #888; background:#fff; margin-bottom:10px; }
  .gap-error { border-left-color:#b9382c; }
  .gap-warning { border-left-color:#a56a16; }
  .gap-info { border-left-color:#2c55c9; }
  .gap-head { display:flex; gap:8px; align-items:baseline; flex-wrap:wrap; margin-bottom:6px; }
  .badge { font:600 10.5px ui-monospace,monospace; padding:1px 5px; background:rgba(0,0,0,.07); border-radius:2px; }
  .cat { font-size:11.5px; color:#666; }
  .loc { margin-left:auto; font:11px ui-monospace,monospace; color:#777; }
  blockquote { margin:6px 0; padding:6px 10px; background:#f4f1ea; color:#444; font-size:13px; }
  .fix { color:#1c5f3f; font-size:13.5px; }
  .cols { display:grid; grid-template-columns:${audit.mode === "adapt" ? "1fr 1fr" : "1fr"}; gap:20px; }
  .unit { padding:8px 11px; border-left:3px solid #ccc; background:#fff; margin-bottom:7px; }
  .u-meta { display:flex; gap:8px; align-items:center; font-size:11.5px; margin-bottom:4px; flex-wrap:wrap; }
  .u-id { font-family:ui-monospace,monospace; color:#888; }
  .u-role { font-weight:600; }
  .u-imp { background:#efe7f5; color:#7a3b96; padding:0 5px; border-radius:2px; font-size:10.5px; }
  .u-edge { color:#2c55c9; font-family:ui-monospace,monospace; font-size:11px; }
  .u-weak { margin-top:5px; font-size:12.5px; color:#b9382c; }
  .rw { padding:12px 14px; background:#fff; border:1px solid rgba(0,0,0,.1); margin-bottom:12px; }
  .rw-box { margin-top:8px; padding:8px 10px; background:#f6f4ee; font-size:13.5px; white-space:pre-wrap; }
  .rw-box.is-after { background:#eef7f1; }
  .rw-checks { margin-top:8px; font-size:12.5px; color:#a56a16; }
  .muted { color:#666; font-size:13px; margin:4px 0; }
</style>
</head>
<body>
<div class="wrap">
  <h1>${escHtml(audit.document_title)}${audit.exemplar_title ? ` ← ${escHtml(audit.exemplar_title)}` : ""}</h1>
  <div class="meta">原文版本 / Source: <b>${sourceStatus(audit, target, exemplar)}</b> · SHA-256: ${escHtml(audit.binding?.source_sha256 ?? "—")}</div>
  <div class="meta">AI 深度逻辑评分：<strong>${audit.overall_logic_score}/100</strong> · 隐式角色：${stats.implicit_units} · 推理支持边：${stats.support_edges} · 语义缺口：${audit.semantic_gaps.length}${audit.generated_by ? ` · ${escHtml(audit.generated_by)}` : ""}</div>
  <div class="summary">${escHtml(audit.summary)}</div>
  <h2>深度语义漏洞（正则无法检出）</h2>
  ${gapsHtml || "<p class='muted'>无严重语义漏洞。</p>"}
  <h2>句级深度逻辑着色</h2>
  <div class="cols">
    ${audit.mode === "adapt" ? `<div><h3>范本：${escHtml(audit.exemplar_title || "Exemplar")}</h3>${renderUnits("exemplar")}</div>` : ""}
    <div><h3>当前稿：${escHtml(audit.document_title)}</h3>${renderUnits("target")}</div>
  </div>
  ${rewritesHtml ? `<h2>逐段改写建议（含待核验事实）</h2>${rewritesHtml}` : ""}
</div>
</body>
</html>`;
}
