import { checksFor } from "./engine";
import { sourceStatus } from "./binding";
import {
  analyzeInput,
  classifyParagraphSentences,
  compareToBlueprint,
  computeDeepLogicStats,
  computeDiscourseDistribution,
  computeLogicChainMetrics,
  countByLayer,
  countBySeverity,
  createAuditReport,
  createDeepAuditReportHtml,
  createUnifiedReport,
  DISCOURSE_ORDER,
  DISCOURSE_SPECS,
  findImpact,
  hasBridgeSignal,
  hasClaimSignal,
  hasEvidenceSignal,
  isDeepLogicAuditObject,
  MOVE_SPECS,
  PROFILE_OPTIONS,
  SEMANTIC_GAP_LABELS,
  validateDeepLogicAudit,
  type AdaptationReport,
  type AlignmentStatus,
  type AnnotatedBlock,
  type ColoredSentence,
  type DeepLogicAudit,
  type DensityType,
  type DiscourseDistribution,
  type DiscourseRole,
  type FindingLayer,
  type LogicChainMetrics,
  type LogicNode,
  type MoveKind,
  type NodeRecord,
  type ProseProfile,
  type TextSpan,
} from "./index";
import { ADAPT_SAMPLE_ZH } from "./adapt-sample";
import { DEEP_AUDIT_SAMPLE_ZH } from "./deep-sample";
import { BUILTIN_EXAMPLES, type BuiltinExample } from "./examples";
import {
  localizeFinding,
  localizeImpactReason,
  ruleTitle,
  severityLabel,
  type Lang,
} from "./i18n";

type Tab =
  | "diagnostics"
  | "argument"
  | "adapt"
  | "concepts"
  | "density"
  | "impact"
  | "guide";
type SevFilter = "all" | "error" | "warning" | "info";
type LayerFilter = "all" | FindingLayer;

const I18N: Record<Lang, Record<string, string>> = {
  zh: {
    pageTitle: "MIL — 文稿结构与逻辑校样台",
    pasteDraft: "粘贴我的文稿",
    open: "导入文件",
    exportBtn: "导出",
    exportHtml: "HTML 审稿报告",
    exportJson: "JSON 诊断报告",
    exportIr: "Manuscript IR JSON",
    insertTemplate: "插入 Markdown 模板",
    clear: "清空",
    close: "收起",
    run: "立即检查",
    editorPlaceholder: "直接粘贴 Markdown 论文、技术方案或 Manuscript IR JSON...",
    railTitle: "目录",
    offline: "本地离线",
    tab_diagnostics: "诊断",
    tab_argument: "校样",
    tab_adapt: "范本适配",
    tab_concepts: "概念",
    tab_density: "密度",
    tab_impact: "影响",
    tab_guide: "怎么用 · AI",
    adaptExemplarLabel: "① 范本（提取它的逻辑）",
    adaptTargetLabel: "② 当前稿（对照范本去改）",
    adaptLoadFile: "导入 .tex/.md",
    adaptSectionPlaceholder: "LaTeX 节过滤（如 实践与应用）",
    adaptRun: "提取逻辑并对比",
    adaptCopyPrompt: "复制给 AI 的改稿提示词",
    adaptScoreLabel: "逻辑对齐度",
    adaptMatched: "已对齐",
    adaptPartial: "待补强",
    adaptMissing: "缺失",
    adaptNA: "不适用",
    adaptCondLabel: "条件模块（勾选不计缺失）：",
    adaptNoFrontend: "无前端演示",
    adaptNoBatch: "无批量评测",
    adaptNoCalib: "无阈值校准",
    adaptOrderInversions: "顺序倒置",
    adaptOrderAlertTitle: "检测到章节逻辑顺序倒置（建议按范本顺序调整）",
    adaptMarkNA: "设为不适用",
    adaptRestoreReq: "恢复必选",
    adaptMatrixTitle: "范本逻辑环节对照表",
    adaptPlanTitle: "优先级改稿清单",
    adaptPromptTitle: "给 AI 的结构化改稿提示词",
    adaptColMove: "逻辑环节",
    adaptColStatus: "状态",
    adaptColEx: "范本位置",
    adaptColTg: "当前稿位置",
    adaptColGap: "适配诊断",
    adaptColorTitle: "双栏逻辑着色对照",
    adaptEditInputs: "编辑 / 替换原文",
    adaptHideInputs: "收起原文编辑",
    adaptMissingInTarget: "当前稿缺失",
    adaptPartialInTarget: "当前稿偏弱",
    adaptResetFocus: "显示全部",
    adaptGrpFrame: "框架导览",
    adaptGrpExec: "安装与代码",
    adaptGrpEvidence: "输出与评测",
    adaptGrpDemo: "演示与案例",
    adaptGrpCaveat: "边界提醒",
    adaptUnlabeled: "普通叙述",
    proofModeErrors: "错误批注",
    proofModeLogic: "逻辑着色",
    sentTagsToggle: "句级标签",
    dnaExemplar: "范本",
    dnaTarget: "当前稿",
    dnaDoc: "逻辑分布",
    kpiCodeChain: "代码→结果",
    kpiEvidChain: "例证→解读",
    kpiGrounding: "实证落地",
    units: "句",
    codeProcTag: "步骤 · 代码",
    codeOutTag: "例证 · 输出",
    figureTag: "例证 · 图示",
    clickRoleHint: "点击色条、图例或任意句子联动聚焦",
    adaptModeLocal: "本地快检",
    adaptModeDeep: "AI 深度逻辑",
    importDeepJson: "导入 AI 逻辑 JSON",
    exportDeepHtml: "导出深度 HTML",
    deepScoreLabel: "AI 语义逻辑分",
    deepGapsCount: "深度漏洞",
    deepImplicitCount: "隐式角色",
    deepEdgesCount: "推理支持边",
    deepWeakCount: "单句弱点",
    deepGapsTitle: "深度语义漏洞（正则无法检出）",
    deepUnitsTitle: "AI 句级深度语义着色",
    deepArcTitle: "范本逻辑弧线对照",
    deepRewritesTitle: "逐段改写建议（含待核验事实）",
    deepImplicit: "隐式",
    deepSupports: "支持",
    deepFactsNeeded: "待核验事实（AI 未编造）",
    deepBefore: "当前稿原文",
    deepAfter: "建议改写",
    deepStage: "逻辑阶段",
    deepExPattern: "范本写法",
    deepTgStatus: "当前状态",
    deepRewriteDir: "改写指引",
    deepAligned: "已对齐",
    deepShallow: "深度偏弱",
    deepToastLoaded: "已载入 AI 深度逻辑 JSON",
    deepToastInvalid: "AI 深度逻辑 JSON 格式校验失败",
    deepHtmlExported: "已导出 deep-logic-report.html",
    deepOfflineNote: "纯静态离线渲染 · 由本地 MCP / Skill 生成并校验的深度语义审稿结果，零浏览器 API Key",
    errors: "错误",
    warnings: "警告",
    info: "提示",
    score: "论证信号",
    all: "全部",
    structure: "结构",
    prose: "论证",
    onlySelected: "仅当前节点",
    noFindings: "当前条件下没有需要复核的问题。",
    noProse:
      "当前文稿没有正文段落，或已切换为「仅结构 IR」。点击右上角「粘贴我的文稿」放入 Markdown，或切换示例。",
    claim: "观点",
    evidence: "依据",
    bridge: "桥接",
    mixed: "混合",
    neutral: "正文",
    paragraphs: "段",
    claims: "观点",
    evidences: "依据",
    bridges: "桥接",
    cited: "引用",
    colTerm: "规范术语",
    colDefined: "首次定义",
    colPrereq: "前置依赖",
    colRefs: "引用位置",
    noConcepts:
      "当前文稿未声明概念。可在 IR JSON 或 Markdown 中使用 <!-- ir:concept ... --> 定义。",
    avoid: "禁用别名",
    avoidHit: "已命中",
    undefined: "未定义",
    none: "—",
    noSections: "未找到章节节点。",
    impactCount: "个下游节点建议复核",
    noImpact: "未检测到下游受影响节点。",
    scope: "作用域",
    related: "关联",
    sampleHintPrefix: "当前为内置示例 · ",
    sampleHintAction: "粘贴自己的文稿",
    sampleHintOr: " 或直接拖入 .md / .json 文件，也可以看 ",
    sampleHintGuide: "3 步使用说明",
    nodeKindPrefixNode: "节点",
    nodeKindPrefixConcept: "概念",
    copy: "复制",
    copied: "已复制",
    toastHtml: "已下载 audit-report.html",
    toastJson: "已导出 audit-report.json",
    toastIr: "已导出 manuscript-ir.json",
    toastDone: "已完成本地检查",
    toastEmpty: "请先粘贴 Markdown 或导入文件",
  },
  en: {
    pageTitle: "MIL — Manuscript IR & Logic Proofreader",
    pasteDraft: "Paste Draft",
    open: "Open File",
    exportBtn: "Export",
    exportHtml: "HTML Audit Report",
    exportJson: "JSON Audit Report",
    exportIr: "Manuscript IR JSON",
    insertTemplate: "Insert Markdown Template",
    clear: "Clear",
    close: "Close",
    run: "Check",
    editorPlaceholder:
      "Paste a Markdown draft, technical RFC, or Manuscript IR JSON...",
    railTitle: "Outline",
    offline: "Offline",
    tab_diagnostics: "Diagnostics",
    tab_argument: "Proof",
    tab_adapt: "Adapt",
    tab_concepts: "Concepts",
    tab_density: "Density",
    tab_impact: "Impact",
    tab_guide: "Guide · AI",
    adaptExemplarLabel: "1. Exemplar (extract logic)",
    adaptTargetLabel: "2. Target Draft (adapt to exemplar)",
    adaptLoadFile: "Load .tex/.md",
    adaptSectionPlaceholder: "LaTeX \\section filter (optional)",
    adaptRun: "Extract & Compare",
    adaptCopyPrompt: "Copy AI Revision Prompt",
    adaptScoreLabel: "Alignment",
    adaptMatched: "Matched",
    adaptPartial: "Partial",
    adaptMissing: "Missing",
    adaptNA: "N/A",
    adaptCondLabel: "Conditional modules (omit penalty):",
    adaptNoFrontend: "No Web Frontend",
    adaptNoBatch: "No Batch Eval",
    adaptNoCalib: "No Calibration",
    adaptOrderInversions: "Order Inverted",
    adaptOrderAlertTitle: "Structural Order Inversion Detected",
    adaptMarkNA: "Mark N/A",
    adaptRestoreReq: "Require",
    adaptMatrixTitle: "Logic Move Alignment Matrix",
    adaptPlanTitle: "Prioritized Revision Plan",
    adaptPromptTitle: "Structured AI Revision Prompt",
    adaptColMove: "Logical Move",
    adaptColStatus: "Status",
    adaptColEx: "Exemplar",
    adaptColTg: "Target",
    adaptColGap: "Gap",
    adaptColorTitle: "Side-by-Side Logic Highlighting",
    adaptEditInputs: "Edit / Replace Texts",
    adaptHideInputs: "Hide Raw Editors",
    adaptMissingInTarget: "Missing in target",
    adaptPartialInTarget: "Weaker in target",
    adaptResetFocus: "Show all",
    adaptGrpFrame: "Framing",
    adaptGrpExec: "Setup & Code",
    adaptGrpEvidence: "Output & Eval",
    adaptGrpDemo: "Demo & Cases",
    adaptGrpCaveat: "Caveats",
    adaptUnlabeled: "Prose",
    proofModeErrors: "Proof Marks",
    proofModeLogic: "Logic Coloring",
    sentTagsToggle: "Sentence Tags",
    dnaExemplar: "Exemplar",
    dnaTarget: "Target",
    dnaDoc: "Discourse",
    kpiCodeChain: "Code→Output",
    kpiEvidChain: "Evid→Interp",
    kpiGrounding: "Grounding",
    units: "units",
    codeProcTag: "Step · Code",
    codeOutTag: "Evidence · Output",
    figureTag: "Evidence · Figure",
    clickRoleHint: "Click any role, bar, or sentence to spotlight",
    adaptModeLocal: "Local Fast Check",
    adaptModeDeep: "AI Deep Logic",
    importDeepJson: "Import AI Logic JSON",
    exportDeepHtml: "Export Deep HTML",
    deepScoreLabel: "AI Logic Score",
    deepGapsCount: "Deep Gaps",
    deepImplicitCount: "Implicit Roles",
    deepEdgesCount: "Support Edges",
    deepWeakCount: "Unit Notes",
    deepGapsTitle: "Deep Semantic Gaps (Beyond Regex Heuristics)",
    deepUnitsTitle: "AI Sentence-Level Semantic Coloring",
    deepArcTitle: "Exemplar Rhetorical Arc Alignment",
    deepRewritesTitle: "Grounded Paragraph Rewrites",
    deepImplicit: "Implicit",
    deepSupports: "supports",
    deepFactsNeeded: "Facts to verify (never fabricated)",
    deepBefore: "Current Draft",
    deepAfter: "Suggested Rewrite",
    deepStage: "Stage",
    deepExPattern: "Exemplar Pattern",
    deepTgStatus: "Status",
    deepRewriteDir: "Rewrite Guidance",
    deepAligned: "Aligned",
    deepShallow: "Shallow",
    deepToastLoaded: "Loaded AI Deep Logic JSON",
    deepToastInvalid: "Invalid DeepLogicAudit JSON",
    deepHtmlExported: "Downloaded deep-logic-report.html",
    deepOfflineNote: "100% static offline renderer — visualizes validated DeepLogicAudit JSON produced by your MCP / Skill agent with zero browser API keys",
    errors: "errors",
    warnings: "warnings",
    info: "info",
    score: "argument signals",
    all: "All",
    structure: "Structure",
    prose: "Prose",
    onlySelected: "Selected node",
    noFindings: "No findings match this filter.",
    noProse:
      'No prose text on nodes (or profile is "Structure IR only"). Click "Paste Draft" to paste Markdown or pick another sample.',
    claim: "Claim",
    evidence: "Evidence",
    bridge: "Bridge",
    mixed: "Mixed",
    neutral: "Text",
    paragraphs: "paragraphs",
    claims: "claims",
    evidences: "evidence",
    bridges: "bridges",
    cited: "cited",
    colTerm: "Canonical Term",
    colDefined: "Defined At",
    colPrereq: "Prerequisites",
    colRefs: "Referenced In",
    noConcepts:
      "No concepts declared. Add concepts in IR JSON or with <!-- ir:concept ... --> in Markdown.",
    avoid: "Avoid",
    avoidHit: "detected",
    undefined: "Undefined",
    none: "—",
    noSections: "No sections found.",
    impactCount: "downstream nodes to review",
    noImpact: "No downstream dependencies found.",
    scope: "Scope",
    related: "Related",
    sampleHintPrefix: "Viewing built-in sample · ",
    sampleHintAction: "Paste your own draft",
    sampleHintOr: " or drop any .md / .json file here, or read the ",
    sampleHintGuide: "3-step guide",
    nodeKindPrefixNode: "Node",
    nodeKindPrefixConcept: "Concept",
    copy: "Copy",
    copied: "Copied",
    toastHtml: "Downloaded audit-report.html",
    toastJson: "Downloaded audit-report.json",
    toastIr: "Downloaded manuscript-ir.json",
    toastDone: "Local analysis updated",
    toastEmpty: "Paste Markdown or open a file first",
  },
};

const MD_STARTER: Record<Lang, string> = {
  zh: `# 我的章节草稿

## 1. 问题与背景
<!-- ir:scope 基线假设 -->
<!-- ir:promise id=p-eval text="在实验节给出消融对照数据" -->

我们建议引入新的检测机制，因为它可以显著提升鲁棒性。
<!-- ir:use core-metric -->

## 2. 核心方法
<!-- ir:scope 改进方案 -->
<!-- ir:transition 在明确问题边界后，本节给出具体构造。 -->
<!-- ir:concept id=core-metric term="核心检测指标" banned="旧分数" -->

旧分数在改写攻击下容易失效。在 500 条样本的对比实验中，核心检测指标将误报率从 4.2% 降至 0.8%。
<!-- ir:fulfill p-eval -->
`,
  en: `# My Chapter Draft

## 1. Problem & Context
<!-- ir:scope Baseline assumptions -->
<!-- ir:promise id=p-eval text="Provide ablation numbers in the evaluation section" -->

We propose a new detection rule because it significantly improves robustness.
<!-- ir:use core-metric -->

## 2. Core Method
<!-- ir:scope Proposed scheme -->
<!-- ir:transition Having bounded the threat model, we now define the mechanism. -->
<!-- ir:concept id=core-metric term="Core detection metric" banned="legacy score" -->

The legacy score degrades under paraphrasing. Across a 500-prompt benchmark, the core detection metric lowered false positives from 4.2% to 0.8%.
<!-- ir:fulfill p-eval -->
`,
};

const DENSITY_ORDER: DensityType[] = [
  "abstract",
  "derivation",
  "example",
  "summary",
  "transition",
];

const DENSITY_LABELS: Record<Lang, Record<DensityType, string>> = {
  zh: {
    abstract: "抽象",
    derivation: "推导",
    example: "案例",
    summary: "总结",
    transition: "过渡",
  },
  en: {
    abstract: "Abstract",
    derivation: "Derivation",
    example: "Example",
    summary: "Summary",
    transition: "Transition",
  },
};

const el = <T extends HTMLElement>(id: string): T => {
  const x = document.getElementById(id);
  if (!x) throw Error("Missing #" + id);
  return x as T;
};

const esc = (x: unknown) =>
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

function getExamplePayload(ex: BuiltinExample, lang: Lang): {
  raw: string;
  fileName: string;
} {
  if (ex.kind === "ir") {
    const ir = lang === "zh" ? ex.irZh ?? ex.irEn : ex.irEn ?? ex.irZh;
    return {
      raw: JSON.stringify(ir, null, 2),
      fileName: lang === "zh" ? ex.fileNameZh : ex.fileNameEn,
    };
  }
  return {
    raw: (lang === "zh" ? ex.markdownZh ?? ex.markdownEn : ex.markdownEn ?? ex.markdownZh) ?? "",
    fileName: lang === "zh" ? ex.fileNameZh : ex.fileNameEn,
  };
}

function readSavedLang(): Lang {
  try {
    const v = localStorage.getItem("mil-lang");
    if (v === "en" || v === "zh") return v;
  } catch {
    // ignore storage errors
  }
  return "zh";
}

const initialLang = readSavedLang();
const initialExample = BUILTIN_EXAMPLES[0];
const initialPayload = getExamplePayload(initialExample, initialLang);
const initialBundle = analyzeInput(initialPayload.raw, {
  proseProfile: initialExample.defaultProfile,
});

const state = {
  lang: initialLang,
  activeExampleId: initialExample.id as string | null,
  rawSource: initialPayload.raw,
  inputKind: initialBundle.inputKind as "ir" | "markdown" | "latex",
  ir: initialBundle.ir,
  result: initialBundle.result,
  fileName: initialPayload.fileName,
  profile: initialExample.defaultProfile as ProseProfile,
  selected: initialBundle.ir.document.id,
  tab: "diagnostics" as Tab,
  sevFilter: "all" as SevFilter,
  layerFilter: "all" as LayerFilter,
  onlySelectedNode: false,
  impactTarget: "",
  editorOpen: false,
  exportOpen: false,
  adaptExemplar: ADAPT_SAMPLE_ZH.exemplarText,
  adaptExemplarName: ADAPT_SAMPLE_ZH.exemplarName,
  adaptTarget: ADAPT_SAMPLE_ZH.targetText,
  adaptTargetName: ADAPT_SAMPLE_ZH.targetName,
  adaptSectionFilter: "实践与应用",
  adaptOptionalMoves: [] as MoveKind[],
  adaptInputsOpen: false,
  adaptMode: "local" as "local" | "deep",
  adaptFocusMove: null as MoveKind | null,
  adaptFocusRole: null as DiscourseRole | null,
  deepAudit: DEEP_AUDIT_SAMPLE_ZH as DeepLogicAudit,
  deepAuditSource: "内置 MCP 示例 (TrustLLM Ch.6 → Ch.7)",
  deepFocusRole: null as DiscourseRole | null,
  proofMode: "errors" as "errors" | "logic",
  proofFocusRole: null as DiscourseRole | null,
  showSentTags: true,
  adaptReport: compareToBlueprint(
    ADAPT_SAMPLE_ZH.exemplarText,
    ADAPT_SAMPLE_ZH.targetText,
    {
      exemplarTitle: ADAPT_SAMPLE_ZH.exemplarName,
      targetTitle: ADAPT_SAMPLE_ZH.targetName,
      sectionFilter: "实践与应用",
    },
  ) as AdaptationReport,
};

function t(key: string): string {
  return I18N[state.lang][key] ?? key;
}

let toastTimer = 0;
function toast(s: string) {
  const x = el<HTMLDivElement>("toast");
  x.textContent = s;
  x.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => x.classList.remove("show"), 2000);
}

function nodeTitle(n?: NodeRecord): string {
  return n ? n.node.title || n.id : "—";
}

function proofMarkup(
  text: string,
  spans: Array<{ span: TextSpan; severity: string }>,
): string {
  if (!spans.length) return esc(text);
  const ranges = spans
    .slice()
    .sort((a, b) => a.span.start - b.span.start || b.span.end - a.span.end);
  let cursor = 0;
  let out = "";
  for (const { span, severity } of ranges) {
    if (span.start < cursor || span.start >= text.length) continue;
    if (span.start > cursor) out += esc(text.slice(cursor, span.start));
    out += `<mark class="proof-mark sev-${esc(severity)}">${esc(text.slice(span.start, span.end))}</mark>`;
    cursor = Math.min(text.length, span.end);
  }
  if (cursor < text.length) out += esc(text.slice(cursor));
  return out;
}

function populateSelects() {
  const exSel = el<HTMLSelectElement>("example-select");
  const selectedId = state.activeExampleId ?? "";
  const customOpt = !state.activeExampleId
    ? `<option value="" selected>${esc(state.fileName)}</option>`
    : "";
  exSel.innerHTML =
    customOpt +
    BUILTIN_EXAMPLES.map(
      (ex) =>
        `<option value="${esc(ex.id)}" ${ex.id === selectedId ? "selected" : ""}>${esc(
          state.lang === "zh" ? ex.labelZh : ex.labelEn,
        )}</option>`,
    ).join("");

  const profSel = el<HTMLSelectElement>("profile-select");
  profSel.innerHTML = PROFILE_OPTIONS.map(
    (p) =>
      `<option value="${esc(p.id)}" ${p.id === state.profile ? "selected" : ""}>${esc(
        state.lang === "zh" ? p.label : p.labelEn,
      )}</option>`,
  ).join("");
}

function updateChrome() {
  document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
  document.title = t("pageTitle");
  el("toggle-editor").textContent = t("pasteDraft");
  el("open-file").textContent = t("open");
  el("export-trigger").textContent = t("exportBtn");
  el("export-report").textContent = t("exportHtml");
  el("export-json").textContent = t("exportJson");
  el("export-ir").textContent = t("exportIr");
  el("editor-template").textContent = t("insertTemplate");
  el("editor-clear").textContent = t("clear");
  el("editor-close").textContent = t("close");
  el("editor-run").innerHTML = `${esc(t("run"))} <kbd>⌘↵</kbd>`;
  el<HTMLTextAreaElement>("source-editor").placeholder = t("editorPlaceholder");
  el("rail-title").textContent = t("railTitle");
  el("offline-dot").innerHTML = `<i></i>${esc(t("offline"))}`;
  el("lang-toggle").textContent = state.lang === "zh" ? "EN" : "中";
  el("editor-kind-badge").textContent = state.inputKind.toUpperCase();
  el("editor-file-label").textContent = state.fileName;
  document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((node) => {
    const key = node.dataset.i18n;
    if (key) node.textContent = t(key);
  });
  populateSelects();
}

function renderTreeNode(n: LogicNode): string {
  if (!n || typeof n !== "object" || typeof n.id !== "string") return "";
  const r = state.result.nodeById.get(n.id);
  if (!r) return "";
  const f = state.result.findings.filter((x) => x.node_id === r.id);
  const errors = f.filter((x) => x.severity === "error").length;
  const warnings = f.filter((x) => x.severity === "warning").length;
  const dotCls = errors ? "error" : warnings ? "warning" : "info";
  const dotHtml = f.length
    ? `<span class="node-dot ${dotCls}">${f.length}</span>`
    : "";
  return (
    `<li><button class="tree-node kind-${esc(n.kind)}${state.selected === r.id ? " selected" : ""}" data-node="${esc(r.id)}" aria-current="${state.selected === r.id}">` +
    `<span class=tree-title>${esc(n.title || n.id)}</span>${dotHtml}</button>` +
    (Array.isArray(n.children) && n.children.length
      ? `<ul class=tree-list>${n.children.map(renderTreeNode).join("")}</ul>`
      : "") +
    `</li>`
  );
}

function renderMasthead() {
  const c = countBySeverity(state.result.findings);
  const signals = checksFor(state.result).argument_signals;
  el("document-title").textContent = state.ir.document.title || "Untitled";
  el("node-count").textContent = String(state.result.nodes.length);
  el("file-name").textContent = state.fileName;
  el("finding-count").textContent = state.result.findings.length
    ? String(state.result.findings.length)
    : "";
  el("prose-badge").textContent = state.result.prose?.issues.length
    ? String(state.result.prose.issues.length)
    : "";
  el("concept-count").textContent = state.result.concepts.length
    ? String(state.result.concepts.length)
    : "";

  el("summary").innerHTML =
    `<button class="stat-pill is-error" data-jump-sev="error" type="button"><strong>${c.error}</strong><span>${esc(t("errors"))}</span></button>` +
    `<button class="stat-pill is-warning" data-jump-sev="warning" type="button"><strong>${c.warning}</strong><span>${esc(t("warnings"))}</span></button>` +
    `<button class="stat-pill is-info" data-jump-sev="info" type="button"><strong>${c.info}</strong><span>${esc(t("info"))}</span></button>` +
    (signals
      ? `<span class="stat-pill"><strong>${signals.claims}</strong><span>${esc(t("claims"))}</span></span>` +
        `<span class="stat-pill"><strong>${signals.evidence}</strong><span>${esc(t("evidences"))}</span></span>`
      : `<small>${esc(t("score"))} UNKNOWN</small>`);

  const status = checksFor(state.result).structure;
  el("checks").textContent = state.lang === "zh"
    ? `结构检查 ${status} · 证据一致性与语义审查未验证`
    : `Structure ${status} · Evidence consistency and semantic review not evaluated`;
  const hintEl = el("sample-hint");
  if (state.activeExampleId && state.tab !== "guide") {
    hintEl.innerHTML =
      `<span>${esc(t("sampleHintPrefix"))}` +
      `<button class=inline-link data-action="open-editor" type="button">${esc(t("sampleHintAction"))}</button>` +
      `${esc(t("sampleHintOr"))}` +
      `<button class=inline-link data-action="open-guide" type="button">${esc(t("sampleHintGuide"))}</button></span>`;
  } else {
    hintEl.innerHTML = "";
  }
}

function renderExcerpt() {
  const box = el("inspector");
  const rec = state.result.nodeById.get(state.selected);
  if (
    !rec ||
    rec.node.kind === "book" ||
    state.tab === "argument" ||
    state.tab === "adapt" ||
    state.tab === "guide"
  ) {
    box.innerHTML = "";
    return;
  }
  const n = rec.node;
  const meta: string[] = [];
  if (n.density_type) meta.push(DENSITY_LABELS[state.lang][n.density_type]);
  if (n.scope) meta.push(`${t("scope")}：${n.scope}`);
  if (n.mission) meta.push(n.mission);

  const nodeFindings = state.result.findings.filter((f) => f.node_id === rec.id);
  const spans = nodeFindings.flatMap((f) =>
    (f.spans ?? []).map((span) => ({ span, severity: f.severity })),
  );

  box.innerHTML =
    `<div class=excerpt-head>` +
    `<div><span class=excerpt-title>${esc(n.title || n.id)}</span><span class=excerpt-id>@${esc(n.id)}</span></div>` +
    `</div>` +
    (meta.length
      ? `<div class=excerpt-tags>${meta.map((m) => `<span>${esc(m)}</span>`).join("")}</div>`
      : "") +
    (n.text
      ? `<div class=excerpt-prose>${proofMarkup(n.text, spans)}</div>`
      : "");
}

function nodeLink(id: string): string {
  const n = state.result.nodeById.get(id);
  return n
    ? `<button class=inline-link data-node="${esc(id)}" type="button">${esc(nodeTitle(n))}</button>`
    : `<span class=muted-label>${esc(id)}</span>`;
}

function diagnosticsView(): string {
  const layers = countByLayer(state.result.findings);
  const list = state.result.findings.filter(
    (x) =>
      (state.sevFilter === "all" || x.severity === state.sevFilter) &&
      (state.layerFilter === "all" || x.layer === state.layerFilter) &&
      (!state.onlySelectedNode || x.node_id === state.selected),
  );
  const sevOptions: [SevFilter, string][] = [
    ["all", t("all")],
    ["error", t("errors")],
    ["warning", t("warnings")],
    ["info", t("info")],
  ];
  const layerOptions: [LayerFilter, string][] = [
    ["all", t("all")],
    ["structure", `${t("structure")} ${layers.structure}`],
    ["prose", `${t("prose")} ${layers.prose}`],
  ];

  const rows = list
    .map((x) => {
      const loc = localizeFinding(x, state.result, state.lang);
      const rel = x.related_ids
        .map((id) => (state.result.nodeById.has(id) ? nodeLink(id) : ""))
        .filter(Boolean)
        .join("、");
      const n = x.node_id ? state.result.nodeById.get(x.node_id) : undefined;
      const hits =
        x.spans && x.spans.length > 0
          ? `<div class=finding-hits>${x.spans
              .map((s) => `<span class=hit-token>${esc(s.text)}</span>`)
              .join("")}</div>`
          : "";
      const sug = loc.suggestion
        ? `<div class=finding-sug>${esc(loc.suggestion)}</div>`
        : "";
      const conf =
        x.confidence !== undefined
          ? `<span class=conf-num>${Math.round(x.confidence * 100)}%</span>`
          : "";
      return (
        `<li class=finding-row>` +
        `<div class=finding-gutter>` +
        `<span class="sev-label sev-${esc(x.severity)}">${esc(severityLabel(x.severity, state.lang))}</span>` +
        `<span class=layer-meta>${esc(x.layer === "structure" ? t("structure") : t("prose"))}</span>` +
        `</div>` +
        `<div>` +
        `<div class=finding-code-row><span class=finding-title>${esc(loc.title)}</span><span class=rule-code>${esc(x.code)}</span>${conf}</div>` +
        `<div class=finding-msg>${esc(loc.message)}</div>` +
        hits +
        sug +
        (rel ? `<div class=finding-rel>${esc(t("related"))}：${rel}</div>` : "") +
        `</div>` +
        (n
          ? `<button class=loc-link data-node="${esc(n.id)}" type="button">${esc(nodeTitle(n))} ↗</button>`
          : "") +
        `</li>`
      );
    })
    .join("");

  return (
    `<div class=filter-strip>` +
    `<div class=filter-group>${sevOptions
      .map(
        ([f, label]) =>
          `<button class=chip data-sev="${f}" aria-pressed="${state.sevFilter === f}" type="button">${esc(label)}</button>`,
      )
      .join("")}</div>` +
    `<div class=filter-group>${layerOptions
      .map(
        ([f, label]) =>
          `<button class=chip data-layer="${f}" aria-pressed="${state.layerFilter === f}" type="button">${esc(label)}</button>`,
      )
      .join("")}` +
    `<button class=chip data-only-node="toggle" aria-pressed="${state.onlySelectedNode}" type="button">${esc(t("onlySelected"))}</button>` +
    `</div></div>` +
    (rows
      ? `<ul class=finding-list>${rows}</ul>`
      : `<div class=empty-note>${esc(t("noFindings"))}</div>`)
  );
}

function roleFullLabel(role: DiscourseRole): string {
  return state.lang === "zh"
    ? DISCOURSE_SPECS[role].labelZh
    : DISCOURSE_SPECS[role].labelEn;
}

function roleShortLabel(role: DiscourseRole): string {
  return state.lang === "zh"
    ? DISCOURSE_SPECS[role].shortZh
    : DISCOURSE_SPECS[role].shortEn;
}

function renderSentenceSpans(
  sentences: ColoredSentence[],
  focusRole: DiscourseRole | null,
  showTags: boolean,
  scope: "adapt" | "proof",
): string {
  const attr = scope === "adapt" ? "data-focus-role" : "data-proof-role";
  return sentences
    .map((s) => {
      const cls = focusRole
        ? s.role === focusRole
          ? " is-spotlit"
          : " is-dimmed"
        : "";
      const tag = showTags
        ? `<em class=sent-tag>${esc(roleShortLabel(s.role))}</em>`
        : "";
      return `<span class="sent-role sr-${s.role}${cls}" ${attr}="${s.role}" title="${esc(roleFullLabel(s.role))} · ${esc(s.source)} · ${esc(s.reason)}">${tag}${esc(s.text)}</span>`;
    })
    .join(" ");
}

function renderDiscourseDna(
  rows: Array<{ label: string; dist: DiscourseDistribution }>,
  focusRole: DiscourseRole | null,
  scope: "adapt" | "proof",
  chains: { primary: LogicChainMetrics; ref?: LogicChainMetrics },
): string {
  const attr = scope === "adapt" ? "data-focus-role" : "data-proof-role";
  const barHtml = rows
    .map((row) => {
      const segs = DISCOURSE_ORDER.map((role) => {
        const pct = row.dist.ratios[role] * 100;
        if (pct <= 0) return "";
        const dim = focusRole && focusRole !== role ? " is-dimmed" : "";
        const title = `${roleFullLabel(role)} · ${Math.round(pct)}% (${row.dist.counts[role]} ${t("units")})`;
        return `<button class="dna-seg r-${role}${dim}" style="flex:${row.dist.counts[role]} 0 0" ${attr}="${role}" title="${esc(title)}" type="button"></button>`;
      }).join("");
      return (
        `<div class=dna-row>` +
        `<span class=dna-label>${esc(row.label)}</span>` +
        `<div class=dna-track>${segs}</div>` +
        `<span class=dna-count>${row.dist.total_units}${esc(t("units"))}</span>` +
        `</div>`
      );
    })
    .join("");

  const kpi = (label: string, val: number | null, refVal?: number | null) => {
    const valStr = val === null ? "—" : `${Math.round(val * 100)}%`;
    let cls = "";
    if (val === null) {
      cls = refVal !== undefined && refVal !== null ? " is-gap" : "";
    } else if (refVal !== undefined && refVal !== null) {
      const diff = val - refVal;
      cls = diff >= -0.08 ? " is-good" : diff >= -0.22 ? " is-warn" : " is-gap";
    } else {
      cls = val >= 0.7 ? " is-good" : val >= 0.45 ? " is-warn" : " is-gap";
    }
    const refHtml =
      refVal !== undefined && refVal !== null
        ? `<small>vs ${Math.round(refVal * 100)}%</small>`
        : "";
    return `<div><span class=chain-kpi-label>${esc(label)}</span><span class="chain-kpi-val${cls}">${valStr}${refHtml}</span></div>`;
  };

  return (
    `<div class=dna-panel>` +
    `<div class=dna-bars>${barHtml}</div>` +
    `<div class=chain-kpis>` +
    kpi(t("kpiCodeChain"), chains.primary.code_to_evidence_rate, chains.ref?.code_to_evidence_rate) +
    kpi(t("kpiEvidChain"), chains.primary.evidence_to_interpretation_rate, chains.ref?.evidence_to_interpretation_rate) +
    kpi(t("kpiGrounding"), chains.primary.grounding_ratio, chains.ref?.grounding_ratio) +
    `</div>` +
    `</div>`
  );
}

function argumentView(): string {
  const prose = state.result.prose;
  if (!prose) {
    return `<div class=empty-note>${esc(t("noProse"))}</div>`;
  }
  const m = prose.metrics;
  const profLabel =
    PROFILE_OPTIONS.find((p) => p.id === prose.profile)?.[
      state.lang === "zh" ? "label" : "labelEn"
    ] ?? prose.profile;

  const modeSwitch =
    `<div class=mode-switch>` +
    `<button data-proof-mode="errors" aria-pressed="${state.proofMode === "errors"}" type="button">${esc(t("proofModeErrors"))}</button>` +
    `<button data-proof-mode="logic" aria-pressed="${state.proofMode === "logic"}" type="button">${esc(t("proofModeLogic"))}</button>` +
    `</div>`;

  const headerHtml =
    `<div class=arg-header>` +
    `<div class=arg-metrics>` +
    `<span><strong>${m.paragraphs}</strong>${esc(t("paragraphs"))}</span>` +
    `<span><strong>${m.claims}</strong>${esc(t("claims"))}</span>` +
    `<span><strong>${m.evidence}</strong>${esc(t("evidences"))}</span>` +
    `<span><strong>${m.bridges}</strong>${esc(t("bridges"))}</span>` +
    `<span><strong>${m.cited}</strong>${esc(t("cited"))}</span>` +
    `</div>` +
    `<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">` +
    modeSwitch +
    `<span class=muted-label>${esc(profLabel)}</span>` +
    `</div>` +
    `</div>`;

  if (state.proofMode === "logic") {
    const classifiedBlocks = prose.blocks.map((block) => {
      const kind: "paragraph" | "code" | "figure" =
        block.kind === "code" ? "code" : "paragraph";
      const cls = classifyParagraphSentences(block.text, kind, false);
      return {
        block,
        kind,
        primary_role: cls.primaryRole,
        secondary_role: cls.secondaryRole,
        sentences: cls.sentences,
      };
    });
    const dist = computeDiscourseDistribution(classifiedBlocks);
    const chains = computeLogicChainMetrics(classifiedBlocks);

    const legendHtml =
      `<div class=color-legend>` +
      `<div class=color-legend-items>` +
      DISCOURSE_ORDER.map(
        (role) =>
          `<button class=legend-chip data-proof-role="${role}" aria-pressed="${state.proofFocusRole === role}" title="${esc(state.lang === "zh" ? DISCOURSE_SPECS[role].descZh : DISCOURSE_SPECS[role].descEn)}" type="button">` +
          `<i class="legend-dot role-dot-${role}"></i>${esc(roleShortLabel(role))}` +
          `<span class=legend-count>${dist.counts[role]}</span>` +
          `</button>`,
      ).join("") +
      `</div>` +
      `<div class=color-legend-controls>` +
      `<button class=chip data-action="toggle-sent-tags" aria-pressed="${state.showSentTags}" type="button">${esc(t("sentTagsToggle"))}</button>` +
      (state.proofFocusRole
        ? `<button class=action-btn data-action="reset-proof-focus" type="button">${esc(t("adaptResetFocus"))}</button>`
        : `<span class=muted-label style="font-size:11.5px">${esc(t("clickRoleHint"))}</span>`) +
      `</div></div>`;

    const galleyHtml = classifiedBlocks
      .map((item) => {
        const hasFocus = Boolean(state.proofFocusRole);
        const matches =
          !hasFocus || item.sentences.some((s) => s.role === state.proofFocusRole);
        return (
          `<article class="galley-block${hasFocus && !matches ? " is-dimmed" : ""}" style="${hasFocus && !matches ? "opacity:0.24" : ""}">` +
          `<div class=galley-margin>` +
          `<span class=galley-idx>P${String(item.block.index + 1).padStart(2, "0")}</span>` +
          `<button class="role-pill dr-${item.primary_role}" data-proof-role="${item.primary_role}" type="button">${esc(roleShortLabel(item.primary_role))}</button>` +
          (item.block.nodeId
            ? `<button class=loc-link data-node="${esc(item.block.nodeId)}" type="button">${esc(nodeTitle(state.result.nodeById.get(item.block.nodeId)))}</button>`
            : "") +
          `</div>` +
          `<div class=galley-prose>${renderSentenceSpans(item.sentences, state.proofFocusRole, state.showSentTags, "proof")}</div>` +
          `</article>`
        );
      })
      .join("");

    return (
      headerHtml +
      renderDiscourseDna(
        [{ label: t("dnaDoc"), dist }],
        state.proofFocusRole,
        "proof",
        { primary: chains },
      ) +
      legendHtml +
      `<div class=galley>${galleyHtml}</div>`
    );
  }

  const firstClaim = prose.paragraphs.find((b) => hasClaimSignal(b.text));
  const firstEvidence = prose.paragraphs.find((b) => hasEvidenceSignal(b.text));
  const firstBridge = prose.paragraphs.find((b) => hasBridgeSignal(b.text));

  const step = (
    cls: string,
    label: string,
    block: (typeof prose.paragraphs)[number] | undefined,
  ) =>
    `<button class="chain-step ${cls}" ${block?.nodeId ? `data-node="${esc(block.nodeId)}"` : ""} type="button">` +
    `<span class=chain-kicker><i></i>${esc(label)}</span>` +
    `<span class=chain-quote>${esc(block ? (block.sentences[0] ?? block.text).slice(0, 68) : "—")}</span>` +
    `</button>`;

  const blocksHtml = prose.blocks
    .map((block) => {
      const nodeFindings = block.nodeId
        ? state.result.findings.filter((f) => f.node_id === block.nodeId)
        : [];
      const spans = [
        ...block.issues.flatMap((issue) =>
          issue.spans.map((span) => ({ span, severity: issue.severity })),
        ),
        ...nodeFindings
          .filter((f) => f.layer === "structure" && f.spans?.length)
          .flatMap((f) =>
            (f.spans ?? []).map((span) => ({ span, severity: f.severity })),
          ),
      ];
      const notes = nodeFindings
        .map((f) => `<span>· ${esc(ruleTitle(f.code, state.lang))}</span>`)
        .join("");

      return (
        `<article class=galley-block>` +
        `<div class=galley-margin>` +
        `<span class=galley-idx>P${String(block.index + 1).padStart(2, "0")}</span>` +
        `<span class="role-tag role-${esc(block.role)}">${esc(t(block.role))}</span>` +
        (block.nodeId
          ? `<button class=loc-link data-node="${esc(block.nodeId)}" type="button">${esc(nodeTitle(state.result.nodeById.get(block.nodeId)))}</button>`
          : "") +
        `</div>` +
        `<div>` +
        `<div class=galley-prose>${proofMarkup(block.text, spans)}</div>` +
        (notes ? `<div class=galley-notes>${notes}</div>` : "") +
        `</div>` +
        `</article>`
      );
    })
    .join("");

  return (
    headerHtml +
    `<div class=arg-chain>` +
    step("chain-claim", t("claim"), firstClaim) +
    step("chain-evidence", t("evidence"), firstEvidence) +
    step("chain-bridge", t("bridge"), firstBridge) +
    `</div>` +
    `<div class=galley>${blocksHtml}</div>`
  );
}

function conceptsView(): string {
  const violatedIds = new Set(
    state.result.findings
      .filter((f) => f.code === "BANNED_ALIAS_USED")
      .flatMap((f) => f.related_ids),
  );
  const data = [...state.result.concepts].sort(
    (a, b) =>
      (state.result.nodeById.get(a.defined_at || "")?.order ?? 999999) -
      (state.result.nodeById.get(b.defined_at || "")?.order ?? 999999),
  );
  if (!data.length) {
    return `<div class=empty-note>${esc(t("noConcepts"))}</div>`;
  }
  const rows = data
    .map((c) => {
      const aliases = Array.isArray(c.banned_aliases) ? c.banned_aliases : [];
      const deps = Array.isArray(c.depends_on) ? c.depends_on : [];
      const uses = state.result.conceptUses.get(c.id) ?? [];
      const hit = violatedIds.has(c.id);
      const bannedHtml = aliases.length
        ? `<div class="banned-note${hit ? " is-hit" : ""}">${esc(t("avoid"))}：${esc(aliases.join("、"))}${hit ? `（${esc(t("avoidHit"))}）` : ""}</div>`
        : "";
      const depHtml =
        deps
          .map((id) => esc(state.result.conceptById.get(id)?.term || id))
          .join(" · ") || `<span class=muted-label>${esc(t("none"))}</span>`;
      const usesHtml = uses.length
        ? `<div class=inline-list>${uses.map(nodeLink).join("")}</div>`
        : `<span class=muted-label>${esc(t("none"))}</span>`;
      return (
        `<tr>` +
        `<td><div class=term-name>${esc(c.term || c.id)}</div><div class=term-id>${esc(c.id)}</div>${bannedHtml}</td>` +
        `<td>${c.defined_at ? nodeLink(c.defined_at) : `<span class=muted-label>${esc(t("undefined"))}</span>`}</td>` +
        `<td>${depHtml}</td>` +
        `<td>${usesHtml}</td>` +
        `</tr>`
      );
    })
    .join("");
  return (
    `<table class=ed-table><thead><tr>` +
    `<th>${esc(t("colTerm"))}</th><th>${esc(t("colDefined"))}</th><th>${esc(t("colPrereq"))}</th><th>${esc(t("colRefs"))}</th>` +
    `</tr></thead><tbody>${rows}</tbody></table>`
  );
}

function isDescendant(n: NodeRecord, parent: NodeRecord): boolean {
  let id = n.parentId;
  while (id) {
    if (id === parent.id) return true;
    id = state.result.nodeById.get(id)?.parentId ?? null;
  }
  return false;
}

function densityView(): string {
  const labels = DENSITY_LABELS[state.lang];
  const sections = state.result.nodes.filter((x) => x.node.kind === "section");
  if (!sections.length) {
    return `<div class=empty-note>${esc(t("noSections"))}</div>`;
  }
  const legend = DENSITY_ORDER.map(
    (d) =>
      `<span class=legend-item><i class="swatch d-${d}"></i>${esc(labels[d])}</span>`,
  ).join("");
  const rows = sections
    .map((s) => {
      const ps = state.result.nodes.filter(
        (p) =>
          p.node.kind === "paragraph" &&
          p.order > s.order &&
          p.order <= s.end &&
          isDescendant(p, s),
      );
      const segs = ps
        .map((p) => {
          const d = p.node.density_type;
          const cls = d && DENSITY_ORDER.includes(d) ? "d-" + d : "d-none";
          const alert = state.result.findings.some(
            (x) => x.node_id === p.id && x.code === "ABSTRACT_STREAK",
          );
          return `<button class="rhythm-seg ${cls}${alert ? " is-alert" : ""}" data-node="${esc(p.id)}" type="button" title="${esc((p.node.title || p.id) + " · " + (d ? labels[d] : "—"))}"></button>`;
        })
        .join("");
      return (
        `<div class=density-section>` +
        `<div><div class=density-sec-title>${esc(s.node.title || s.id)}</div><span class=density-sec-count>${ps.length} ${esc(t("paragraphs"))}</span></div>` +
        `<div class=rhythm-bar>${segs || `<span class=muted-label>—</span>`}</div>` +
        `</div>`
      );
    })
    .join("");
  return `<div class=density-legend>${legend}</div>${rows}`;
}

function impactView(): string {
  const options: [string, string][] = [
    ...state.result.nodes.map(
      (n) =>
        [
          "node:" + n.id,
          `${t("nodeKindPrefixNode")} · ${n.node.title || n.id}`,
        ] as [string, string],
    ),
    ...state.result.concepts.map(
      (c) =>
        [
          "concept:" + c.id,
          `${t("nodeKindPrefixConcept")} · ${c.term || c.id}`,
        ] as [string, string],
    ),
  ];
  const preferred = state.result.nodeById.has(state.selected)
    ? "node:" + state.selected
    : options[0]?.[0] || "";
  const target = state.impactTarget || preferred;
  const [kind, ...tail] = target.split(":");
  const id = tail.join(":");
  const items = id
    ? findImpact(state.result, id, kind === "concept" ? "concept" : "node")
    : [];
  const rows = items
    .map(
      (x, i) =>
        `<div class=impact-row>` +
        `<span class=impact-num>${String(i + 1).padStart(2, "0")}</span>` +
        `<div>${nodeLink(x.node_id)}</div>` +
        `<div class=impact-reasons>${x.reasons.map((r) => esc(localizeImpactReason(r, state.lang))).join(" · ")}</div>` +
        `</div>`,
    )
    .join("");
  return (
    `<div class=impact-bar>` +
    `<select id=impact-target class=impact-select>${options
      .map(
        ([v, l]) =>
          `<option value="${esc(v)}" ${v === target ? "selected" : ""}>${esc(l)}</option>`,
      )
      .join("")}</select>` +
    `<span class=muted-label>${items.length} ${esc(t("impactCount"))}</span>` +
    `</div>` +
    (rows || `<div class=empty-note>${esc(t("noImpact"))}</div>`)
  );
}

function renderColoredColumn(
  blocks: AnnotatedBlock[],
  statusByMove: Map<MoveKind, AlignmentStatus>,
  isExemplar: boolean,
): string {
  let lastSection = "";
  const parts: string[] = [];
  for (const b of blocks) {
    if (b.section_title !== lastSection) {
      lastSection = b.section_title;
      parts.push(`<div class=logic-sec-divider>${esc(b.section_title)}</div>`);
    }

    // Check cross-highlight spotlight (either by move OR by 7-role discourse)
    const hasFilter = Boolean(state.adaptFocusMove || state.adaptFocusRole);
    const matchesFilter = state.adaptFocusMove
      ? b.moves.includes(state.adaptFocusMove)
      : state.adaptFocusRole
        ? b.sentences.some((s) => s.role === state.adaptFocusRole) ||
          b.primary_role === state.adaptFocusRole
        : false;
    const focusCls = hasFilter
      ? matchesFilter
        ? " is-spotlit"
        : " is-dimmed"
      : "";

    // Clean, non-cluttered header: dominant discourse role + at most 1 primary structural move
    const roleChip =
      b.kind === "code"
        ? `<button class="role-pill dr-${b.primary_role}" data-focus-role="${b.primary_role}" type="button">${esc(b.primary_role === "evidence" ? t("codeOutTag") : t("codeProcTag"))}</button>`
        : b.kind === "figure"
          ? `<button class="role-pill dr-evidence" data-focus-role="evidence" type="button">${esc(t("figureTag"))}</button>`
          : `<button class="role-pill dr-${b.primary_role}" data-focus-role="${b.primary_role}" type="button">${esc(roleFullLabel(b.primary_role))}</button>`;

    const primaryMoveChip = b.primary_move
      ? `<button class="move-pill grp-${MOVE_SPECS[b.primary_move].group}" data-focus-move="${b.primary_move}" type="button">${esc(state.lang === "zh" ? MOVE_SPECS[b.primary_move].labelZh : MOVE_SPECS[b.primary_move].labelEn)}</button>`
      : "";

    // For exemplar column, show whether this block's primary move is missing/partial in target
    let gapFlag = "";
    if (isExemplar && b.moves.length > 0) {
      const hasMissing = b.moves.some((m) => statusByMove.get(m) === "missing");
      const hasPartial = b.moves.some((m) => statusByMove.get(m) === "partial");
      if (hasMissing) {
        gapFlag = `<span class="gap-flag is-missing">${esc(t("adaptMissingInTarget"))}</span>`;
      } else if (hasPartial) {
        gapFlag = `<span class="gap-flag is-partial">${esc(t("adaptPartialInTarget"))}</span>`;
      }
    }

    let bodyHtml: string;
    if (b.kind === "paragraph") {
      bodyHtml = renderSentenceSpans(
        b.sentences,
        state.adaptFocusRole,
        state.showSentTags,
        "adapt",
      );
    } else {
      const preview =
        b.kind === "code" && b.text.length > 260
          ? b.text.slice(0, 260) + "\n…"
          : b.text;
      bodyHtml = esc(preview);
    }

    parts.push(
      `<article class="logic-block dr-${b.primary_role}${b.kind === "code" ? " is-code" : b.kind === "figure" ? " is-figure" : ""}${focusCls}">` +
        `<div class=logic-block-tags>${roleChip}${primaryMoveChip}${gapFlag}</div>` +
        `<div class=logic-block-text>${bodyHtml}</div>` +
        `</article>`,
    );
  }
  return parts.join("") || `<div class=empty-note>${esc(t("noFindings"))}</div>`;
}

function renderDeepAuditColumn(
  audit: DeepLogicAudit,
  doc: "exemplar" | "target",
): string {
  const units = audit.discourse_units.filter((u) => u.doc === doc);
  let lastSec = "";
  const parts: string[] = [];
  for (const u of units) {
    if (u.section !== lastSec) {
      lastSec = u.section;
      parts.push(`<div class=logic-sec-divider>${esc(u.section)}</div>`);
    }
    const hasFilter = Boolean(state.deepFocusRole);
    const matches = !hasFilter || u.role === state.deepFocusRole;
    const focusCls = hasFilter
      ? matches
        ? " is-spotlit"
        : " is-dimmed"
      : "";
    parts.push(
      `<article class="logic-block dr-${u.role}${focusCls}">` +
        `<div class=deep-unit-meta>` +
        `<span class=deep-unit-id>${esc(u.id)}</span>` +
        `<button class="role-pill dr-${u.role}" data-deep-role="${u.role}" type="button">${esc(roleFullLabel(u.role))}</button>` +
        (u.implicit
          ? `<span class=deep-implicit-tag>${esc(t("deepImplicit"))}</span>`
          : "") +
        (u.supports?.length
          ? `<span class=deep-edge-tag>→ ${esc(t("deepSupports"))} ${esc(u.supports.join(", "))}</span>`
          : "") +
        `</div>` +
        `<div class=logic-block-text><span class="sent-role sr-${u.role}" data-deep-role="${u.role}">${esc(u.text)}</span></div>` +
        (u.weakness
          ? `<div class=deep-weakness>⚠ ${esc(u.weakness)}</div>`
          : "") +
        `</article>`,
    );
  }
  return parts.join("") || `<div class=empty-note>${esc(t("noFindings"))}</div>`;
}

function editorSource() {
  const text = el<HTMLTextAreaElement>("source-editor").value;
  return text === state.rawSource.replace(/\r\n?/g, "\n") ? state.rawSource : text;
}

function renderDeepAuditView(modeSwitchHtml: string): string {
  const a = state.deepAudit;
  const stats = computeDeepLogicStats(a);
  const rows: Array<{ label: string; dist: DiscourseDistribution }> = [];
  if (stats.exemplar_distribution) {
    rows.push({ label: t("dnaExemplar"), dist: stats.exemplar_distribution });
  }
  rows.push({
    label: stats.exemplar_distribution ? t("dnaTarget") : t("dnaDoc"),
    dist: stats.target_distribution,
  });

  const barHtml = rows
    .map((row) => {
      const segs = DISCOURSE_ORDER.map((role) => {
        const pct = row.dist.ratios[role] * 100;
        if (pct <= 0) return "";
        const dim =
          state.deepFocusRole && state.deepFocusRole !== role
            ? " is-dimmed"
            : "";
        const title = `${roleFullLabel(role)} · ${Math.round(pct)}% (${row.dist.counts[role]} ${t("units")})`;
        return `<button class="dna-seg r-${role}${dim}" style="flex:${row.dist.counts[role]} 0 0" data-deep-role="${role}" title="${esc(title)}" type="button"></button>`;
      }).join("");
      return (
        `<div class=dna-row>` +
        `<span class=dna-label>${esc(row.label)}</span>` +
        `<div class=dna-track>${segs}</div>` +
        `<span class=dna-count>${row.dist.total_units}${esc(t("units"))}</span>` +
        `</div>`
      );
    })
    .join("");

  const legendHtml =
    `<div class=color-legend>` +
    `<div class=color-legend-items>` +
    DISCOURSE_ORDER.filter(role => role !== "unknown").map((role) => {
      const exCnt = stats.exemplar_distribution?.counts[role];
      const tgCnt = stats.target_distribution.counts[role];
      const countText = exCnt !== undefined ? `${exCnt}/${tgCnt}` : `${tgCnt}`;
      return (
        `<button class=legend-chip data-deep-role="${role}" aria-pressed="${state.deepFocusRole === role}" type="button">` +
        `<i class="legend-dot role-dot-${role}"></i>${esc(roleShortLabel(role))}` +
        `<span class=legend-count>${countText}</span>` +
        `</button>`
      );
    }).join("") +
    `</div>` +
    `<div class=color-legend-controls>` +
    (state.deepFocusRole
      ? `<button class=action-btn data-action="reset-deep-focus" type="button">${esc(t("adaptResetFocus"))}</button>`
      : `<span class=muted-label style="font-size:11.5px">${esc(t("clickRoleHint"))}</span>`) +
    `</div></div>`;

  const gapsHtml = a.semantic_gaps
    .map((g) => {
      const catLabel =
        state.lang === "zh"
          ? SEMANTIC_GAP_LABELS[g.category].zh
          : SEMANTIC_GAP_LABELS[g.category].en;
      return (
        `<li class=deep-gap-item>` +
        `<div><span class="sev-label sev-${g.severity}">${esc(severityLabel(g.severity, state.lang))}</span><br/><span class=deep-gap-cat>${esc(catLabel)}</span></div>` +
        `<div>` +
        `<div class=finding-code-row><span class=finding-title>${esc(g.title)}</span>${g.location ? `<span class=rule-code>${esc(g.location)}</span>` : ""}</div>` +
        (g.quote ? `<div class=deep-gap-quote>${esc(g.quote)}</div>` : "") +
        `<div class=finding-msg>${esc(g.explanation)}</div>` +
        `<div class=finding-sug>${esc(g.fix_suggestion)}</div>` +
        `</div></li>`
      );
    })
    .join("");

  const hasEx = a.discourse_units.some((u) => u.doc === "exemplar");
  const columnsHtml = hasEx
    ? `<div class=color-columns>` +
      `<div><div class=color-col-head><span class=color-col-title>${esc(a.exemplar_title || t("dnaExemplar"))}</span><span class=muted-label>${stats.exemplar_distribution?.total_units ?? 0}${esc(t("units"))}</span></div>` +
      `<div class=color-col-scroll>${renderDeepAuditColumn(a, "exemplar")}</div></div>` +
      `<div><div class=color-col-head><span class=color-col-title>${esc(a.document_title)}</span><span class=muted-label>${stats.target_distribution.total_units}${esc(t("units"))}</span></div>` +
      `<div class=color-col-scroll>${renderDeepAuditColumn(a, "target")}</div></div>` +
      `</div>`
    : `<div class=color-col-scroll style="margin-top:12px">${renderDeepAuditColumn(a, "target")}</div>`;

  const arcHtml = a.adaptation_arc?.length
    ? `<h3 class=adapt-subhead>${esc(t("deepArcTitle"))}</h3>` +
      `<table class=ed-table><thead><tr>` +
      `<th>${esc(t("deepStage"))}</th><th>${esc(t("deepExPattern"))}</th><th>${esc(t("deepTgStatus"))}</th><th>${esc(t("deepRewriteDir"))}</th>` +
      `</tr></thead><tbody>` +
      a.adaptation_arc
        .map((row) => {
          const stCls =
            row.target_status === "aligned"
              ? "st-matched"
              : row.target_status === "shallow"
                ? "st-partial"
                : "st-missing";
          const stLbl =
            row.target_status === "aligned"
              ? t("deepAligned")
              : row.target_status === "shallow"
                ? t("deepShallow")
                : t("adaptMissing");
          return (
            `<tr>` +
            `<td><strong>${esc(row.stage)}</strong></td>` +
            `<td>${esc(row.exemplar_pattern)}</td>` +
            `<td><span class="status-tag ${stCls}">${esc(stLbl)}</span></td>` +
            `<td>${esc(row.rewrite_instruction)}</td>` +
            `</tr>`
          );
        })
        .join("") +
      `</tbody></table>`
    : "";

  const rewritesHtml = a.paragraph_rewrites?.length
    ? `<h3 class=adapt-subhead>${esc(t("deepRewritesTitle"))}</h3>` +
      a.paragraph_rewrites
        .map(
          (rw) =>
            `<div class=rewrite-card>` +
            `<div class=action-title>${esc(rw.target_section)}</div>` +
            `<div class=action-detail>${esc(rw.diagnosis)}</div>` +
            `<div class=rewrite-grid>` +
            (rw.draft_before
              ? `<div class=rewrite-box><span class=rewrite-box-kicker>${esc(t("deepBefore"))}</span>${esc(rw.draft_before)}</div>`
              : "") +
            `<div class="rewrite-box is-after"><span class=rewrite-box-kicker>${esc(t("deepAfter"))}</span>${esc(rw.suggested_after)}</div>` +
            `</div>` +
            (rw.factual_checks_needed?.length
              ? `<div class=rewrite-checks><strong>${esc(t("deepFactsNeeded"))}：</strong>${rw.factual_checks_needed.map(esc).join("；")}</div>`
              : "") +
            `</div>`,
        )
        .join("")
    : "";

  return (
    `<div class=adapt-toolbar style="padding-top:0">` +
    `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">` +
    modeSwitchHtml +
    `<button class="action-btn primary" data-action="load-deep-json" type="button">${esc(t("importDeepJson"))}</button>` +
    `<button class=action-btn data-action="export-deep-html" type="button">${esc(t("exportDeepHtml"))}</button>` +
    `</div>` +
    `<span class=muted-label style="font-size:11.5px">${esc(state.deepAuditSource)}</span>` +
    `</div>` +
    `<div class=deep-banner>` +
    `<div class=deep-banner-meta><span>${esc(a.generated_by || "MCP / Skill Deep Semantic Audit")}</span><span>${esc(t("deepOfflineNote"))}</span></div>` +
    `<strong>${a.mode === "adapt" ? "范本与目标 / Adapt" : "主编辑器 / Editor"} · ${sourceStatus(a, a.mode === "adapt" ? state.adaptTarget : editorSource(), state.adaptExemplar)}</strong><br>` +
    `${esc(a.summary)}` +
    `</div>` +
    `<div class=adapt-score-strip>` +
    `<div class=adapt-big-score>${a.overall_logic_score}<small> / 100 · ${esc(t("deepScoreLabel"))}</small></div>` +
    `<div class=adapt-telemetry>` +
    `<span>${esc(t("deepGapsCount"))} <strong>${a.semantic_gaps.length}</strong></span>` +
    `<span>${esc(t("deepImplicitCount"))} <strong>${stats.implicit_units}</strong></span>` +
    `<span>${esc(t("deepEdgesCount"))} <strong>${stats.support_edges}</strong></span>` +
    `<span>${esc(t("deepWeakCount"))} <strong>${stats.weakness_annotations}</strong></span>` +
    `</div></div>` +
    `<div class=dna-panel style="grid-template-columns:1fr"><div class=dna-bars>${barHtml}</div></div>` +
    legendHtml +
    `<h3 class=adapt-subhead>${esc(t("deepGapsTitle"))}</h3>` +
    `<ul class=deep-gap-list>${gapsHtml || `<div class=empty-note>${esc(t("noFindings"))}</div>`}</ul>` +
    `<h3 class=adapt-subhead>${esc(t("deepUnitsTitle"))}</h3>` +
    columnsHtml +
    arcHtml +
    rewritesHtml
  );
}

function adaptView(): string {
  const modeSwitchHtml =
    `<div class=mode-switch>` +
    `<button data-adapt-mode="local" aria-pressed="${state.adaptMode === "local"}" type="button">${esc(t("adaptModeLocal"))}</button>` +
    `<button data-adapt-mode="deep" aria-pressed="${state.adaptMode === "deep"}" type="button">${esc(t("adaptModeDeep"))}</button>` +
    `</div>`;

  if (state.adaptMode === "deep") {
    return renderDeepAuditView(modeSwitchHtml);
  }

  const r = state.adaptReport;
  const exT = r.exemplar.telemetry;
  const tgT = r.target.telemetry;
  const statusByMove = new Map(r.move_matrix.map((row) => [row.kind, row.status]));
  const statusText = (s: AlignmentStatus) =>
    s === "matched"
      ? t("adaptMatched")
      : s === "partial"
        ? t("adaptPartial")
        : s === "not_applicable"
          ? t("adaptNA")
          : t("adaptMissing");

  const condPresets: Array<[MoveKind, string]> = [
    ["interactive_demo", t("adaptNoFrontend")],
    ["batch_benchmark", t("adaptNoBatch")],
    ["calibration", t("adaptNoCalib")],
  ];
  const conditionsHtml =
    `<div class=adapt-conditions>` +
    `<span>${esc(t("adaptCondLabel"))}</span>` +
    condPresets
      .map(
        ([kind, label]) =>
          `<button class=chip data-toggle-optional="${kind}" aria-pressed="${state.adaptOptionalMoves.includes(kind)}" type="button">${esc(label)}</button>`,
      )
      .join("") +
    `</div>`;

  const flowHtml = r.move_matrix
    .map(
      (row, idx) =>
        `${idx > 0 ? `<span class=flow-arrow>→</span>` : ""}` +
        `<button class="flow-node st-${row.status}${row.order_inverted ? " is-inverted" : ""}${state.adaptFocusMove === row.kind ? " is-focused" : ""}" data-focus-move="${row.kind}" title="${esc(row.order_inverted ? t("adaptOrderInversions") : statusText(row.status))}" type="button">${row.order_inverted ? "⇄ " : ""}${esc(state.lang === "zh" ? row.label_zh : row.label_en)}</button>`,
    )
    .join("");

  const orderAlertHtml = r.order_inversions.length
    ? `<div class=order-alert>` +
      `<div class=order-alert-title>⇄ ${esc(t("adaptOrderAlertTitle"))} (${r.order_inversions.length})</div>` +
      `<ul>${r.order_inversions
        .map(
          (inv) =>
            `<li><strong>[${inv.severity}]</strong> ${esc(state.lang === "zh" ? inv.detail_zh : inv.detail_en)}</li>`,
        )
        .join("")}</ul>` +
      `</div>`
    : "";

  const dnaHtml = renderDiscourseDna(
    [
      { label: t("dnaExemplar"), dist: r.exemplar.discourse },
      { label: t("dnaTarget"), dist: r.target.discourse },
    ],
    state.adaptFocusRole,
    "adapt",
    { primary: r.target.chains, ref: r.exemplar.chains },
  );

  const legendHtml =
    `<div class=color-legend>` +
    `<div class=color-legend-items>` +
    DISCOURSE_ORDER.map(
      (role) =>
        `<button class=legend-chip data-focus-role="${role}" aria-pressed="${state.adaptFocusRole === role}" title="${esc(state.lang === "zh" ? DISCOURSE_SPECS[role].descZh : DISCOURSE_SPECS[role].descEn)}" type="button">` +
        `<i class="legend-dot role-dot-${role}"></i>${esc(roleShortLabel(role))}` +
        `<span class=legend-count>${r.exemplar.discourse.counts[role]}/${r.target.discourse.counts[role]}</span>` +
        `</button>`,
    ).join("") +
    `</div>` +
    `<div class=color-legend-controls>` +
    `<button class=chip data-action="toggle-sent-tags" aria-pressed="${state.showSentTags}" type="button">${esc(t("sentTagsToggle"))}</button>` +
    (state.adaptFocusMove || state.adaptFocusRole
      ? `<button class=action-btn data-action="reset-adapt-focus" type="button">${esc(t("adaptResetFocus"))}</button>`
      : `<span class=muted-label style="font-size:11.5px">${esc(t("clickRoleHint"))}</span>`) +
    `</div></div>`;

  const matrixRows = r.move_matrix
    .map(
      (row) =>
        `<tr>` +
        `<td><button class="move-pill grp-${MOVE_SPECS[row.kind].group}" data-focus-move="${row.kind}" type="button">${esc(state.lang === "zh" ? row.label_zh : row.label_en)}</button>${row.order_inverted ? `<span class=order-tag>⇄ ${esc(t("adaptOrderInversions"))}</span>` : ""}<div class=term-id>${esc(row.kind)}</div></td>` +
        `<td><span class="status-tag st-${row.status}">${esc(statusText(row.status))}</span>${
          row.status === "missing" || row.status === "not_applicable"
            ? `<br/><button class=mini-toggle data-toggle-optional="${row.kind}" type="button">${esc(row.status === "not_applicable" ? t("adaptRestoreReq") : t("adaptMarkNA"))}</button>`
            : ""
        }</td>` +
        `<td>${esc(row.exemplar_sections.join(" / ") || "—")}</td>` +
        `<td>${esc(row.target_sections.join(" / ") || "—")}</td>` +
        `<td>${esc(state.lang === "zh" ? row.gap_zh : row.gap_en)}</td>` +
        `</tr>`,
    )
    .join("");

  const planRows = r.actions
    .map(
      (a) =>
        `<li>` +
        `<div><span class="prio-badge prio-${a.priority}">${a.priority}</span></div>` +
        `<div><div class=action-title>${esc(state.lang === "zh" ? a.title_zh : a.title_en)}</div>` +
        `<div class=action-detail>${esc(state.lang === "zh" ? a.detail_zh : a.detail_en)}</div></div>` +
        `</li>`,
    )
    .join("");

  const aiPrompt = state.lang === "zh" ? r.ai_prompt_zh : r.ai_prompt_en;

  const inputsDrawer = state.adaptInputsOpen
    ? `<div class=adapt-inputs>` +
      `<div>` +
      `<div class=adapt-pane-head><span class=adapt-pane-label>${esc(t("adaptExemplarLabel"))}</span>` +
      `<button class=action-btn data-action="load-exemplar-file" type="button">${esc(t("adaptLoadFile"))}</button></div>` +
      `<textarea id=adapt-exemplar-input class=adapt-textarea spellcheck="false">${esc(state.adaptExemplar)}</textarea>` +
      `</div>` +
      `<div>` +
      `<div class=adapt-pane-head><span class=adapt-pane-label>${esc(t("adaptTargetLabel"))}</span>` +
      `<button class=action-btn data-action="load-target-file" type="button">${esc(t("adaptLoadFile"))}</button></div>` +
      `<textarea id=adapt-target-input class=adapt-textarea spellcheck="false">${esc(state.adaptTarget)}</textarea>` +
      `</div>` +
      `</div>`
    : "";

  return (
    `<div class=adapt-toolbar style="padding-top:0">` +
    `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">` +
    modeSwitchHtml +
    `<button class="action-btn${state.adaptInputsOpen ? " active" : ""}" data-action="toggle-adapt-inputs" type="button">${esc(state.adaptInputsOpen ? t("adaptHideInputs") : t("adaptEditInputs"))}</button>` +
    `<button class=action-btn data-action="load-exemplar-file" type="button">${esc(t("adaptLoadFile"))} · ①</button>` +
    `<button class=action-btn data-action="load-target-file" type="button">${esc(t("adaptLoadFile"))} · ②</button>` +
    `<input id=adapt-section-filter class=adapt-section-input type="text" value="${esc(state.adaptSectionFilter)}" placeholder="${esc(t("adaptSectionPlaceholder"))}" />` +
    `</div>` +
    `<div style="display:flex;gap:8px;flex-wrap:wrap">` +
    `<button class="action-btn primary" data-action="run-adapt" type="button">${esc(t("adaptRun"))}</button>` +
    `<button class=action-btn data-action="load-deep-json" type="button">${esc(t("importDeepJson"))}</button>` +
    `<button class=action-btn data-copy="adapt-prompt" type="button">${esc(t("adaptCopyPrompt"))}</button>` +
    `</div></div>` +
    conditionsHtml +
    inputsDrawer +
    `<div class=adapt-score-strip>` +
    `<div class=adapt-big-score>${r.alignment_score ?? "N/A"}<small>${r.alignment_score === null ? "" : " / 100"} · ${esc(t("adaptScoreLabel"))}</small></div>` +
    `<div class=adapt-telemetry>` +
    `<span>${esc(t("adaptMatched"))} <strong>${r.coverage.matched}</strong></span>` +
    `<span>${esc(t("adaptPartial"))} <strong>${r.coverage.partial}</strong></span>` +
    `<span>${esc(t("adaptMissing"))} <strong>${r.coverage.missing}</strong></span>` +
    (r.coverage.not_applicable
      ? `<span>${esc(t("adaptNA"))} <strong>${r.coverage.not_applicable}</strong></span>`
      : "") +
    (r.order_inversions.length
      ? `<span style="color:var(--vermilion)">${esc(t("adaptOrderInversions"))} <strong style="color:var(--vermilion)">${r.order_inversions.length}</strong></span>`
      : "") +
    `<span>Code <strong>${tgT.code_blocks}/${exT.code_blocks}</strong></span>` +
    `<span>Output <strong>${tgT.output_blocks}/${exT.output_blocks}</strong></span>` +
    `<span>Fig <strong>${tgT.figures}/${exT.figures}</strong></span>` +
    `<span>Ref <strong>${tgT.cross_refs}/${exT.cross_refs}</strong></span>` +
    `</div></div>` +
    dnaHtml +
    `<div class=flow-strip>${flowHtml}</div>` +
    orderAlertHtml +
    legendHtml +
    `<div class=color-columns>` +
    `<div>` +
    `<div class=color-col-head><span class=color-col-title>${esc(r.exemplar.title)}</span><span class=muted-label>${r.exemplar.blocks.length} ${esc(t("paragraphs"))}</span></div>` +
    `<div class=color-col-scroll>${renderColoredColumn(r.exemplar.blocks, statusByMove, true)}</div>` +
    `</div>` +
    `<div>` +
    `<div class=color-col-head><span class=color-col-title>${esc(r.target.title)}</span><span class=muted-label>${r.target.blocks.length} ${esc(t("paragraphs"))}</span></div>` +
    `<div class=color-col-scroll>${renderColoredColumn(r.target.blocks, statusByMove, false)}</div>` +
    `</div>` +
    `</div>` +
    `<h3 class=adapt-subhead>${esc(t("adaptPlanTitle"))}</h3>` +
    `<ul class=action-plan>${planRows || `<div class=empty-note>${esc(t("noFindings"))}</div>`}</ul>` +
    `<h3 class=adapt-subhead>${esc(t("adaptMatrixTitle"))}</h3>` +
    `<table class=ed-table><thead><tr>` +
    `<th>${esc(t("adaptColMove"))}</th><th>${esc(t("adaptColStatus"))}</th><th>${esc(t("adaptColEx"))}</th><th>${esc(t("adaptColTg"))}</th><th>${esc(t("adaptColGap"))}</th>` +
    `</tr></thead><tbody>${matrixRows}</tbody></table>` +
    `<h3 class=adapt-subhead>${esc(t("adaptPromptTitle"))}</h3>` +
    `<div class=code-block id=adapt-prompt-box><button class=copy-mini data-copy="adapt-prompt" type="button">${esc(t("copy"))}</button>${esc(aiPrompt)}</div>`
  );
}

function guideView(): string {
  const mcpSnippet = `{
  "mcpServers": {
    "manuscript-ir-linter": {
      "command": "node",
      "args": ["/path/to/manuscript-ir-linter/bin/manuscript-ir-linter-mcp.mjs"]
    }
  }
}`;
  const cliSnippet = `# 1. 毫秒级离线检查（Markdown / LaTeX / IR JSON）
node bin/manuscript-ir-linter.mjs --profile technical chapter7.tex

# 2. 范本逻辑提取 & 快速对比
node bin/manuscript-ir-linter.mjs adapt --section 实践与应用 chapter6.tex chapter7.tex

# 3. 深度语义逻辑协议（给 AI 准备编号句包 → 校验 AI 审稿 JSON 并生成离线 HTML）
node bin/manuscript-ir-linter.mjs deep-packet --section 实践与应用 chapter7.tex chapter6.tex > packet.json
node bin/manuscript-ir-linter.mjs validate-deep --html deep-report.html deep-logic-audit.json`;

  if (state.lang === "zh") {
    return `<div class=guide-wrap>
      <div class=guide-steps>
        <div class=guide-step>
          <span class=guide-step-num>01</span>
          <h3>前端：零 Key 毫秒级离线可视化</h3>
          <p>直接把 <code>.md</code> / <code>.tex</code> / <code>.json</code> 拖进页面，纯本地运行结构检查、7 角色句级着色与范本对比；不会上传任何稿件，也无需配置 API Key。</p>
        </div>
        <div class=guide-step>
          <span class=guide-step-num>02</span>
          <h3>MCP / Skill：AI 深度语义逻辑抽取</h3>
          <p>在 Claude / Codex / Cursor / Antigravity 中调用 <code>prepare_deep_logic_packet</code> 与 <code>save_deep_logic_audit</code>，挖掘正则抓不到的隐含前提、隐式跳步、支持边与逐段改写建议。</p>
        </div>
        <div class=guide-step>
          <span class=guide-step-num>03</span>
          <h3>拖回前端：交互式离线审阅</h3>
          <p>把 AI 校验保存的 <code>deep-logic-audit.json</code> 直接拖进本页（或点「范本适配 → AI 深度逻辑 → 导入 AI 逻辑 JSON」），即可离线浏览着色图谱与改写对照。</p>
        </div>
      </div>

      <section class=guide-section>
        <h3>给 AI 用：深度语义 MCP Server（9 Tools · 5 Prompts）+ Agent Skill</h3>
        <p>在 Claude Desktop、Cursor、Codex、Antigravity 中接入 stdio MCP（内置 <code>prepare_deep_logic_packet</code>、<code>save_deep_logic_audit</code>、<code>compare_to_blueprint</code>、<code>lint_manuscript</code>、<code>analyze_impact</code> 等 9 个工具及 <code>deep_semantic_audit</code> / <code>deep_adapt_to_exemplar</code> 提示词）：</p>
        <div class=code-block><button class=copy-mini data-copy="mcp" type="button">${esc(t("copy"))}</button>${esc(mcpSnippet)}</div>
        <p style="margin-top:14px">或在终端 / CI / 无 MCP 的命令行 Agent 中使用零依赖 CLI：</p>
        <div class=code-block><button class=copy-mini data-copy="cli" type="button">${esc(t("copy"))}</button>${esc(cliSnippet)}</div>
      </section>

      <section class=guide-section>
        <h3>日常起草：Markdown + 可选结构指令</h3>
        <p>无需手写 JSON，直接粘贴 Markdown / LaTeX 即可跑论证单测与 7 角色着色；需要跨章节检查术语顺序、禁用别名、承诺与作用域时，按需插入标准 HTML 注释：</p>
        <div class=code-block><button class=copy-mini data-copy="md-dir" type="button">${esc(t("copy"))}</button>${esc(MD_STARTER.zh.trim())}</div>
        <div class=guide-actions>
          <button class="action-btn primary" data-action="try-template" type="button">用这个模板打开编辑器试试</button>
          <button class=action-btn data-action="open-editor" type="button">直接粘贴我自己的文稿</button>
        </div>
      </section>
    </div>`;
  }

  return `<div class=guide-wrap>
    <div class=guide-steps>
      <div class=guide-step>
        <span class=guide-step-num>01</span>
        <h3>Frontend: Pure Static Offline Desk</h3>
        <p>Drop any <code>.md</code>, <code>.tex</code>, or <code>.json</code> file onto the window for instant deterministic linting and 7-role sentence coloring. Zero network calls, zero browser API keys.</p>
      </div>
      <div class=guide-step>
        <span class=guide-step-num>02</span>
        <h3>MCP / Skill: Deep Semantic Reasoning</h3>
        <p>In Claude, Codex, Cursor, or Antigravity, run <code>deep_semantic_audit</code> or <code>deep_adapt_to_exemplar</code> via MCP to uncover unstated assumptions, implicit roles, support edges, and grounded rewrites.</p>
      </div>
      <div class=guide-step>
        <span class=guide-step-num>03</span>
        <h3>Drop JSON Back to Visualize Offline</h3>
        <p>Drag the validated <code>deep-logic-audit.json</code> back onto this page (or open <strong>Adapt → AI Deep Logic</strong>) to inspect AI sentence coloring, deep gaps, and before/after diffs offline.</p>
      </div>
    </div>

    <section class=guide-section>
      <h3>For AI Agents: Deep-Logic MCP Server (9 Tools · 5 Prompts) + Skill</h3>
      <p>Connect the zero-dependency stdio MCP server (<code>prepare_deep_logic_packet</code>, <code>save_deep_logic_audit</code>, <code>compare_to_blueprint</code>, <code>lint_manuscript</code>, <code>analyze_impact</code>, plus <code>deep_semantic_audit</code> & <code>deep_adapt_to_exemplar</code> prompts):</p>
      <div class=code-block><button class=copy-mini data-copy="mcp" type="button">${esc(t("copy"))}</button>${esc(mcpSnippet)}</div>
      <p style="margin-top:14px">Or run the zero-dependency CLI directly:</p>
      <div class=code-block><button class=copy-mini data-copy="cli" type="button">${esc(t("copy"))}</button>${esc(cliSnippet)}</div>
    </section>

    <section class=guide-section>
      <h3>Markdown Drafts vs. Manuscript IR JSON</h3>
      <p>Start with plain <strong>Markdown</strong> or <strong>LaTeX</strong> for instant checks. Add optional HTML comment directives whenever you want cross-section concept, alias, promise, and scope checks:</p>
      <div class=code-block><button class=copy-mini data-copy="md-dir" type="button">${esc(t("copy"))}</button>${esc(MD_STARTER.en.trim())}</div>
      <div class=guide-actions>
        <button class="action-btn primary" data-action="try-template" type="button">Try this template in editor</button>
        <button class=action-btn data-action="open-editor" type="button">Paste my own draft</button>
      </div>
    </section>
  </div>`;
}

function renderView() {
  document
    .querySelectorAll<HTMLButtonElement>(".tab")
    .forEach((x) =>
      x.setAttribute("aria-selected", String(x.dataset.tab === state.tab)),
    );
  renderMasthead();
  renderExcerpt();
  el("view").innerHTML =
    state.tab === "diagnostics"
      ? diagnosticsView()
      : state.tab === "argument"
        ? argumentView()
        : state.tab === "adapt"
          ? adaptView()
          : state.tab === "concepts"
            ? conceptsView()
            : state.tab === "density"
              ? densityView()
              : state.tab === "impact"
                ? impactView()
                : guideView();
}

function render() {
  updateChrome();
  el("tree").innerHTML =
    `<ul class=tree-list>${renderTreeNode(state.ir.document)}</ul>`;
  renderView();
}

function selectNode(id: string) {
  if (!state.result.nodeById.has(id)) return;
  state.selected = id;
  state.impactTarget = "node:" + id;
  if (state.tab === "guide") state.tab = "diagnostics";
  render();
}

function tryLoadDeepAudit(raw: string, sourceLabel: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) return false;
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!isDeepLogicAuditObject(parsed)) return false;
    const res = validateDeepLogicAudit(parsed);
    if (!res.valid || !res.audit) {
      toast(`${t("deepToastInvalid")}: ${res.errors[0] ?? ""}`);
      return true;
    }
    syncAdaptInputs();
    state.deepAudit = res.audit;
    state.deepAuditSource = sourceLabel;
    state.deepFocusRole = null;
    state.adaptMode = "deep";
    state.tab = "adapt";
    renderView();
    toast(t("deepToastLoaded"));
    return true;
  } catch {
    return false;
  }
}

function applySource(
  raw: string,
  fileName: string,
  profile = state.profile,
  exampleId: string | null = null,
) {
  if (!raw.trim()) {
    toast(t("toastEmpty"));
    return;
  }
  if (tryLoadDeepAudit(raw, fileName)) {
    return;
  }
  const bundle = analyzeInput(raw, {
    proseProfile: profile,
    title: fileName.replace(/\.[^.]+$/, ""),
  });
  if (!bundle.result.nodes.length) {
    toast(bundle.result.findings[0]?.message || "Invalid input.");
    return;
  }
  state.activeExampleId = exampleId;
  state.rawSource = raw;
  state.inputKind = bundle.inputKind;
  state.ir = bundle.ir;
  state.result = bundle.result;
  state.fileName = fileName;
  state.profile = profile;
  state.selected = bundle.result.nodes[0].id;
  state.sevFilter = "all";
  state.layerFilter = "all";
  state.onlySelectedNode = false;
  state.impactTarget = "";
  el<HTMLTextAreaElement>("source-editor").value = raw;
  render();
}

function loadExample(ex: BuiltinExample) {
  const { raw, fileName } = getExamplePayload(ex, state.lang);
  applySource(raw, fileName, ex.defaultProfile, ex.id);
}

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setEditorOpen(open: boolean) {
  state.editorOpen = open;
  el("editor-drawer").hidden = !open;
  el("toggle-editor").classList.toggle("active", open);
  if (open) {
    const editor = el<HTMLTextAreaElement>("source-editor");
    editor.value = state.rawSource;
    editor.focus();
  }
}

function setExportOpen(open: boolean) {
  state.exportOpen = open;
  el("export-popover").hidden = !open;
  el("export-trigger").setAttribute("aria-expanded", String(open));
}

function openWithStarterTemplate() {
  setEditorOpen(true);
  const editor = el<HTMLTextAreaElement>("source-editor");
  editor.value = MD_STARTER[state.lang].trim();
  applySource(editor.value, "my-draft.md", "balanced", null);
  state.tab = "diagnostics";
  renderView();
  editor.focus();
  toast(t("toastDone"));
}

// Theme toggle (shared with limen.codes)
el("theme-toggle").addEventListener("click", () => {
  const next =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem("site-theme", next);
  } catch {
    // ignore storage errors
  }
});

// Language toggle (pure zh / pure en + paired example switching)
el("lang-toggle").addEventListener("click", () => {
  state.lang = state.lang === "zh" ? "en" : "zh";
  try {
    localStorage.setItem("mil-lang", state.lang);
  } catch {
    // ignore
  }
  if (state.activeExampleId) {
    const ex = BUILTIN_EXAMPLES.find((item) => item.id === state.activeExampleId);
    if (ex) {
      const { raw, fileName } = getExamplePayload(ex, state.lang);
      applySource(raw, fileName, state.profile, ex.id);
      return;
    }
  }
  render();
});

el("open-file").addEventListener("click", () =>
  el<HTMLInputElement>("file-input").click(),
);
el("toggle-editor").addEventListener("click", () =>
  setEditorOpen(!state.editorOpen),
);
el("editor-close").addEventListener("click", () => setEditorOpen(false));
el("editor-template").addEventListener("click", openWithStarterTemplate);
el("export-trigger").addEventListener("click", (e) => {
  e.stopPropagation();
  setExportOpen(!state.exportOpen);
});
el<HTMLSelectElement>("example-select").addEventListener("change", (e) => {
  const id = (e.currentTarget as HTMLSelectElement).value;
  const ex = BUILTIN_EXAMPLES.find((item) => item.id === id);
  if (ex) loadExample(ex);
});
el<HTMLSelectElement>("profile-select").addEventListener("change", (e) => {
  const prof = (e.currentTarget as HTMLSelectElement).value as ProseProfile;
  applySource(state.rawSource, state.fileName, prof, state.activeExampleId);
});
el("editor-run").addEventListener("click", () => {
  applySource(
    el<HTMLTextAreaElement>("source-editor").value,
    state.activeExampleId ? "my-draft.md" : state.fileName,
    state.profile,
    null,
  );
  if (state.tab === "guide") state.tab = "diagnostics";
  renderView();
  toast(t("toastDone"));
});
el("editor-clear").addEventListener("click", () => {
  const editor = el<HTMLTextAreaElement>("source-editor");
  editor.value = "";
  editor.focus();
});
el<HTMLTextAreaElement>("source-editor").addEventListener("input", () => {
  if (state.adaptMode === "deep" && state.tab === "adapt") renderView();
});
el<HTMLTextAreaElement>("source-editor").addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
    e.preventDefault();
    applySource(
      el<HTMLTextAreaElement>("source-editor").value,
      state.activeExampleId ? "my-draft.md" : state.fileName,
      state.profile,
      null,
    );
    if (state.tab === "guide") state.tab = "diagnostics";
    renderView();
    toast(t("toastDone"));
  }
});
el("export-report").addEventListener("click", () => {
  setExportOpen(false);
  download(
    "audit-report.html",
    createAuditReport(state.ir, state.result, state.fileName),
    "text/html;charset=utf-8",
  );
  toast(t("toastHtml"));
});
el("export-json").addEventListener("click", () => {
  setExportOpen(false);
  download(
    "audit-report.json",
    JSON.stringify(
      createUnifiedReport(state.ir, state.result, state.fileName),
      null,
      2,
    ),
    "application/json;charset=utf-8",
  );
  toast(t("toastJson"));
});
el("export-ir").addEventListener("click", () => {
  setExportOpen(false);
  download(
    "manuscript-ir.json",
    JSON.stringify(state.ir, null, 2),
    "application/json;charset=utf-8",
  );
  toast(t("toastIr"));
});
function syncAdaptInputs() {
  const exEl = document.getElementById(
    "adapt-exemplar-input",
  ) as HTMLTextAreaElement | null;
  const tgEl = document.getElementById(
    "adapt-target-input",
  ) as HTMLTextAreaElement | null;
  const secEl = document.getElementById(
    "adapt-section-filter",
  ) as HTMLInputElement | null;
  if (exEl && exEl.value !== state.adaptExemplar.replace(/\r\n?/g, "\n")) state.adaptExemplar = exEl.value;
  if (tgEl && tgEl.value !== state.adaptTarget.replace(/\r\n?/g, "\n")) state.adaptTarget = tgEl.value;
  if (secEl) state.adaptSectionFilter = secEl.value.trim();
}
function runAdaptCompare() {
  syncAdaptInputs();
  state.adaptReport = compareToBlueprint(
    state.adaptExemplar,
    state.adaptTarget,
    {
      exemplarTitle: state.adaptExemplarName,
      targetTitle: state.adaptTargetName,
      sectionFilter: state.adaptSectionFilter || undefined,
      proseProfile: state.profile,
      optionalMoves: state.adaptOptionalMoves,
    },
  );
  renderView();
  toast(t("toastDone"));
}

el<HTMLInputElement>("adapt-exemplar-file").addEventListener(
  "change",
  async (e) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    state.adaptExemplar = await file.text();
    state.adaptExemplarName = file.name;
    runAdaptCompare();
    input.value = "";
  },
);
el<HTMLInputElement>("adapt-target-file").addEventListener(
  "change",
  async (e) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    state.adaptTarget = await file.text();
    state.adaptTargetName = file.name;
    runAdaptCompare();
    input.value = "";
  },
);
el<HTMLInputElement>("deep-audit-file").addEventListener(
  "change",
  async (e) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const text = await file.text();
    if (!tryLoadDeepAudit(text, file.name)) {
      toast(t("deepToastInvalid"));
    }
    input.value = "";
  },
);

el<HTMLInputElement>("file-input").addEventListener("change", async (e) => {
  const input = e.currentTarget as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    applySource(await file.text(), file.name, state.profile, null);
    if (state.tab === "guide") state.tab = "diagnostics";
    renderView();
    toast(t("toastDone"));
  } catch (err) {
    toast(err instanceof Error ? err.message : "Invalid file");
  }
  input.value = "";
});

window.addEventListener("dragover", (e) => {
  e.preventDefault();
  document.body.classList.add("drag-over");
});
window.addEventListener("dragleave", (e) => {
  if (e.relatedTarget === null) document.body.classList.remove("drag-over");
});
window.addEventListener("drop", async (e) => {
  e.preventDefault();
  document.body.classList.remove("drag-over");
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  try {
    applySource(await file.text(), file.name, state.profile, null);
    if (state.tab === "guide") state.tab = "diagnostics";
    renderView();
    toast(t("toastDone"));
  } catch (err) {
    toast(err instanceof Error ? err.message : "Invalid file");
  }
});

document.querySelectorAll<HTMLButtonElement>(".tab").forEach((b) =>
  b.addEventListener("click", () => {
    state.tab = b.dataset.tab as Tab;
    renderView();
  }),
);
el("view").addEventListener("change", (e) => {
  if ((e.target as HTMLElement).id === "impact-target") {
    state.impactTarget = (e.target as HTMLSelectElement).value;
    renderView();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.exportOpen) setExportOpen(false);
});
document.addEventListener("click", async (e) => {
  const target = e.target;
  if (!(target instanceof HTMLElement)) return;
  if (state.exportOpen && !target.closest("#export-menu")) {
    setExportOpen(false);
  }
  const copyBtn = target.closest<HTMLButtonElement>("[data-copy]");
  if (copyBtn?.dataset.copy) {
    let text = "";
    if (copyBtn.dataset.copy === "adapt-prompt") {
      text =
        state.lang === "zh"
          ? state.adaptReport.ai_prompt_zh
          : state.adaptReport.ai_prompt_en;
    } else {
      const pre = copyBtn.parentElement;
      text = pre
        ? (pre.textContent?.replace(copyBtn.textContent ?? "", "").trim() ?? "")
        : "";
    }
    try {
      await navigator.clipboard.writeText(text);
      toast(t("copied"));
    } catch {
      // ignore clipboard errors
    }
    return;
  }
  const actionBtn = target.closest<HTMLElement>("[data-action]");
  if (actionBtn?.dataset.action === "open-editor") {
    setEditorOpen(true);
    return;
  }
  if (actionBtn?.dataset.action === "open-guide") {
    state.tab = "guide";
    renderView();
    return;
  }
  if (actionBtn?.dataset.action === "try-template") {
    openWithStarterTemplate();
    return;
  }
  if (actionBtn?.dataset.action === "run-adapt") {
    runAdaptCompare();
    return;
  }
  if (actionBtn?.dataset.action === "load-exemplar-file") {
    el<HTMLInputElement>("adapt-exemplar-file").click();
    return;
  }
  if (actionBtn?.dataset.action === "load-target-file") {
    el<HTMLInputElement>("adapt-target-file").click();
    return;
  }
  if (actionBtn?.dataset.action === "load-deep-json") {
    el<HTMLInputElement>("deep-audit-file").click();
    return;
  }
  if (actionBtn?.dataset.action === "export-deep-html") {
    download(
      "deep-logic-report.html",
      createDeepAuditReportHtml(state.deepAudit, state.deepAudit.mode === "adapt" ? state.adaptTarget : editorSource(), state.adaptExemplar),
      "text/html;charset=utf-8",
    );
    toast(t("deepHtmlExported"));
    return;
  }
  if (actionBtn?.dataset.action === "reset-deep-focus") {
    state.deepFocusRole = null;
    renderView();
    return;
  }
  const adaptModeBtn = target.closest<HTMLElement>("[data-adapt-mode]");
  if (adaptModeBtn?.dataset.adaptMode) {
    syncAdaptInputs();
    state.adaptMode = adaptModeBtn.dataset.adaptMode as "local" | "deep";
    renderView();
    return;
  }
  const deepRoleBtn = target.closest<HTMLElement>("[data-deep-role]");
  if (deepRoleBtn?.dataset.deepRole) {
    const r = deepRoleBtn.dataset.deepRole as DiscourseRole;
    state.deepFocusRole = state.deepFocusRole === r ? null : r;
    renderView();
    return;
  }
  const optMoveBtn = target.closest<HTMLElement>("[data-toggle-optional]");
  if (optMoveBtn?.dataset.toggleOptional) {
    const m = optMoveBtn.dataset.toggleOptional as MoveKind;
    if (state.adaptOptionalMoves.includes(m)) {
      state.adaptOptionalMoves = state.adaptOptionalMoves.filter((x) => x !== m);
    } else {
      state.adaptOptionalMoves = [...state.adaptOptionalMoves, m];
    }
    runAdaptCompare();
    return;
  }
  if (actionBtn?.dataset.action === "toggle-adapt-inputs") {
    state.adaptInputsOpen = !state.adaptInputsOpen;
    renderView();
    return;
  }
  if (actionBtn?.dataset.action === "reset-adapt-focus") {
    state.adaptFocusMove = null;
    state.adaptFocusRole = null;
    renderView();
    return;
  }
  if (actionBtn?.dataset.action === "reset-proof-focus") {
    state.proofFocusRole = null;
    renderView();
    return;
  }
  if (actionBtn?.dataset.action === "toggle-sent-tags") {
    state.showSentTags = !state.showSentTags;
    renderView();
    return;
  }
  const proofModeBtn = target.closest<HTMLElement>("[data-proof-mode]");
  if (proofModeBtn?.dataset.proofMode) {
    state.proofMode = proofModeBtn.dataset.proofMode as "errors" | "logic";
    renderView();
    return;
  }
  const proofRoleBtn = target.closest<HTMLElement>("[data-proof-role]");
  if (proofRoleBtn?.dataset.proofRole) {
    const r = proofRoleBtn.dataset.proofRole as DiscourseRole;
    state.proofFocusRole = state.proofFocusRole === r ? null : r;
    renderView();
    return;
  }
  const focusMoveBtn = target.closest<HTMLElement>("[data-focus-move]");
  if (focusMoveBtn?.dataset.focusMove) {
    const m = focusMoveBtn.dataset.focusMove as MoveKind;
    state.adaptFocusRole = null;
    state.adaptFocusMove = state.adaptFocusMove === m ? null : m;
    renderView();
    return;
  }
  const focusRoleBtn = target.closest<HTMLElement>("[data-focus-role]");
  if (focusRoleBtn?.dataset.focusRole) {
    const r = focusRoleBtn.dataset.focusRole as DiscourseRole;
    state.adaptFocusMove = null;
    state.adaptFocusRole = state.adaptFocusRole === r ? null : r;
    renderView();
    return;
  }
  const jumpSev = target.closest<HTMLElement>("[data-jump-sev]");
  if (jumpSev?.dataset.jumpSev) {
    state.tab = "diagnostics";
    state.sevFilter = jumpSev.dataset.jumpSev as SevFilter;
    state.onlySelectedNode = false;
    renderView();
    return;
  }
  const n = target.closest<HTMLElement>("[data-node]");
  if (n?.dataset.node) {
    selectNode(n.dataset.node);
    return;
  }
  const sev = target.closest<HTMLButtonElement>("[data-sev]");
  if (sev?.dataset.sev) {
    state.sevFilter = sev.dataset.sev as SevFilter;
    renderView();
    return;
  }
  const layer = target.closest<HTMLButtonElement>("[data-layer]");
  if (layer?.dataset.layer) {
    state.layerFilter = layer.dataset.layer as LayerFilter;
    renderView();
    return;
  }
  const onlyNode = target.closest<HTMLButtonElement>("[data-only-node]");
  if (onlyNode) {
    state.onlySelectedNode = !state.onlySelectedNode;
    renderView();
  }
});

el<HTMLTextAreaElement>("source-editor").value = state.rawSource;
render();
