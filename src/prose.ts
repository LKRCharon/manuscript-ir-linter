export type ProseProfile = "balanced" | "logic" | "technical" | "academic" | "off";
export type ActiveProseProfile = Exclude<ProseProfile, "off">;
export type ProseSeverity = "high" | "medium" | "low";
export type ProseIssueKind =
  | "evidence"
  | "causal"
  | "drift"
  | "vague"
  | "pronoun"
  | "duplicate"
  | "paragraph"
  | "number"
  | "reference"
  | "tone";
export type BlockKind = "paragraph" | "heading" | "list" | "quote" | "code";
export type ParagraphRole = "claim" | "evidence" | "bridge" | "mixed" | "neutral";

export interface TextSpan {
  start: number;
  end: number;
  text: string;
}

export interface DocumentBlock {
  index: number;
  nodeId?: string;
  kind: BlockKind;
  text: string;
  start: number;
  end: number;
  lineStart: number;
  lineEnd: number;
  sentences: string[];
  role: ParagraphRole;
  issues: ProseIssue[];
}

export interface ProseIssue {
  id: string;
  blockIndex: number;
  nodeId?: string;
  kind: ProseIssueKind;
  severity: ProseSeverity;
  confidence: number;
  label: string;
  title: string;
  detail: string;
  suggestion: string;
  why: string;
  source: string;
  spans: TextSpan[];
}

export interface ProseMetrics {
  blocks: number;
  paragraphs: number;
  headings: number;
  lists: number;
  claims: number;
  evidence: number;
  bridges: number;
  cited: number;
  words: number;
}

export interface ProseAnalysis {
  version: "0.5";
  profile: ActiveProseProfile;
  score: number | null;
  paragraphs: DocumentBlock[];
  blocks: DocumentBlock[];
  issues: ProseIssue[];
  metrics: ProseMetrics;
}

export interface LogicLintReport {
  tool: "manuscript-ir-linter";
  schemaVersion: "0.3";
  source: string;
  analysis: ProseAnalysis;
}

export const PROSE_REPORT_SCHEMA_VERSION = "0.3" as const;

export interface ProfileOption {
  id: ProseProfile;
  label: string;
  labelEn: string;
  description: string;
  descriptionEn: string;
}

export const PROFILE_OPTIONS: ProfileOption[] = [
  {
    id: "balanced",
    label: "逻辑 + 表达",
    labelEn: "Balanced (Logic + Wording)",
    description: "观点、依据、推理和表达信号",
    descriptionEn: "Claims, evidence, reasoning bridges, and expression signals",
  },
  {
    id: "logic",
    label: "只看逻辑",
    labelEn: "Logic only",
    description: "只保留论证关系和段落结构",
    descriptionEn: "Focus strictly on argument structure and paragraph coherence",
  },
  {
    id: "technical",
    label: "技术文档",
    labelEn: "Technical doc",
    description: "额外关注数字格式、范围单位和可追溯引用",
    descriptionEn: "Adds number formatting, range units, and traceable citation checks",
  },
  {
    id: "academic",
    label: "学术论文",
    labelEn: "Academic",
    description: "区分研究问题、引文与论断，优先核查论据，不评总分",
    descriptionEn: "Review argument and citation signals without grading the paper",
  },
  {
    id: "off",
    label: "仅结构 IR",
    labelEn: "Structure IR only",
    description: "跳过段落启发式文本检查，只运行确定性 IR 结构规则",
    descriptionEn: "Skip heuristic prose checks and run deterministic IR structure rules only",
  },
];

export const ACTIVE_PROFILES: ActiveProseProfile[] = [
  "balanced",
  "logic",
  "technical",
  "academic",
];

const STOP_WORDS = new Set(
  [
    // Chinese
    "我们",
    "你们",
    "他们",
    "这个",
    "那个",
    "以及",
    "但是",
    "因为",
    "所以",
    "如果",
    "可以",
    "需要",
    "进行",
    "实现",
    "通过",
    "对于",
    "其中",
    "相关",
    "一个",
    "一种",
    "已经",
    "将会",
    "目前",
    "项目",
    "系统",
    "用户",
    "产品",
    "方案",
    "这里",
    "这是",
    "由于",
    // English
    "the",
    "and",
    "for",
    "that",
    "with",
    "this",
    "from",
    "are",
    "was",
    "were",
    "have",
    "has",
    "had",
    "not",
    "but",
    "can",
    "will",
    "would",
    "into",
    "about",
    "also",
    "more",
    "than",
    "when",
    "which",
    "their",
    "there",
    "these",
    "those",
    "some",
    "such",
  ],
);

// Chinese patterns (preserved from LogicLint v0.4 for 100% fixture compatibility)
const ZH_CLAIM_WORDS = [
  "能够",
  "可以",
  "应该",
  "需要",
  "计划",
  "值得",
  "证明",
  "说明",
  "表明",
  "有效",
  "可行",
  "解决",
  "提升",
  "改善",
  "保证",
  "意味着",
  "因此",
  "所以",
  "导致",
  "结论",
  "建议",
  "认为",
];

const ZH_EVIDENCE_WORDS = [
  "测试",
  "结果",
  "数据",
  "样本",
  "日志",
  "指标",
  "用户",
  "反馈",
  "实验",
  "对照",
  "记录",
  "覆盖",
  "观察",
  "测量",
  "报告",
  "基线",
  "来源",
  "引用",
];

const ZH_BRIDGE_WORDS = [
  "因为",
  "由于",
  "因此",
  "所以",
  "从而",
  "导致",
  "说明",
  "表明",
  "意味着",
  "换言之",
  "也就是说",
  "基于",
  "根据",
];

const ZH_PRONOUN_WORDS = ["这", "它", "其", "该", "上述", "这一", "这些", "那些"];

const ZH_VAGUE_WORDS = [
  "显著",
  "明显",
  "积极",
  "先进",
  "智能",
  "高效",
  "全面",
  "充分",
  "极大",
  "持续",
  "进一步",
  "赋能",
  "降本增效",
  "比较不错",
  "大规模",
  "体验变好",
  "始终稳定",
  "一键",
  "无缝",
];

const ZH_TONE_PATTERNS = [
  "不是",
  "而是",
  "让我们",
  "值得注意的是",
  "总的来说",
  "归根结底",
  "从某种意义上说",
  "不难看出",
  "无疑",
  "综上所述",
  "在当今",
  "随着\\S{0,12}不断",
];

// English patterns (word-boundary matched to avoid false positives on substrings)
const EN_CLAIM_WORDS = [
  "should",
  "must",
  "proves",
  "demonstrates",
  "shows that",
  "guarantees",
  "ensures",
  "solves",
  "improves",
  "recommends",
  "we recommend",
  "we conclude",
  "we propose",
  "is effective",
  "is feasible",
  "is superior",
  "outperforms",
];

const EN_EVIDENCE_WORDS = [
  "experiment",
  "benchmark",
  "dataset",
  "sample",
  "metric",
  "log",
  "baseline",
  "table",
  "figure",
  "measured",
  "observed",
  "evaluation",
  "ablation",
  "evidence",
  "citation",
  "source",
  "theorem",
  "lemma",
  "proof",
  "equation",
];

const EN_BRIDGE_WORDS = [
  "therefore",
  "thus",
  "hence",
  "consequently",
  "because",
  "since",
  "implies",
  "leads to",
  "as a result",
  "in other words",
  "based on",
];

const EN_VAGUE_WORDS = [
  "significantly",
  "substantially",
  "dramatically",
  "seamlessly",
  "effortlessly",
  "revolutionary",
  "state-of-the-art",
  "cutting-edge",
  "comprehensive",
  "always stable",
  "best-in-class",
  "massively",
];

const EN_TONE_PATTERNS = [
  "it is worth noting",
  "notably",
  "in conclusion",
  "all in all",
  "needless to say",
  "in today's world",
  "at the end of the day",
  "undoubtedly",
];

const EN_LEADING_PRONOUN_RE =
  /^(?:It(?!\s+is\s+(?:worth|important|clear|possible|necessary|evident|notable|common)\b)|This|That|These|Those|They)\s+(?:is|are|was|were|will|would|can|could|should|improves?|solves?|causes?|makes?|ensures?|guarantees?)\b/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

function hasAnyChinese(value: string, words: string[]): boolean {
  return words.some((word) => value.includes(word));
}

function matchEnglishPhrases(value: string, phrases: string[]): TextSpan[] {
  const spans: TextSpan[] = [];
  for (const phrase of phrases) {
    const re = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, "gi");
    for (const m of value.matchAll(re)) {
      const start = m.index ?? 0;
      spans.push({ start, end: start + m[0].length, text: m[0] });
    }
  }
  return spans;
}

function hasAnyEnglish(value: string, phrases: string[]): boolean {
  return phrases.some((phrase) =>
    new RegExp(`\\b${escapeRegExp(phrase)}\\b`, "i").test(value),
  );
}

export function hasClaimSignal(value: string): boolean {
  return (
    hasAnyChinese(value, ZH_CLAIM_WORDS) ||
    /(?:计划|建议|应该|需要)\s*[^。！？!?；;]+/.test(value) ||
    hasAnyEnglish(value, EN_CLAIM_WORDS)
  );
}

export function hasEvidenceSignal(value: string): boolean {
  return (
    hasAnyChinese(value, ZH_EVIDENCE_WORDS) ||
    hasAnyEnglish(value, EN_EVIDENCE_WORDS) ||
    /\d/.test(value)
  );
}

export function hasBridgeSignal(value: string): boolean {
  return (
    hasAnyChinese(value, ZH_BRIDGE_WORDS) ||
    hasAnyEnglish(value, EN_BRIDGE_WORDS)
  );
}

function matchesZh(value: string, words: string[]): TextSpan[] {
  const spans: TextSpan[] = [];
  words.forEach((word) => {
    const expression = word.includes("\\S")
      ? new RegExp(word, "g")
      : new RegExp(escapeRegExp(word), "g");
    for (const match of value.matchAll(expression)) {
      const start = match.index ?? 0;
      spans.push({ start, end: start + match[0].length, text: match[0] });
    }
  });
  return spans;
}

function mergeSpans(spans: TextSpan[]): TextSpan[] {
  return spans.sort((a, b) => a.start - b.start || b.end - a.end);
}

function matchBilingual(
  value: string,
  zhWords: string[],
  enPhrases: string[],
): TextSpan[] {
  return mergeSpans([
    ...matchesZh(value, zhWords),
    ...matchEnglishPhrases(value, enPhrases),
  ]);
}

export function meaningfulTokens(value: string): string[] {
  const tokens: string[] = [];
  const runs =
    value.match(/[\u4e00-\u9fff]{2,}|[A-Za-z]{3,}|\d+(?:\.\d+)?%?/g) ?? [];
  runs.forEach((run) => {
    const token = run.toLowerCase();
    if (/^[\u4e00-\u9fff]+$/.test(token)) {
      for (let index = 0; index < token.length - 1; index += 1) {
        const bigram = token.slice(index, index + 2);
        if (!STOP_WORDS.has(bigram)) tokens.push(bigram);
      }
    } else if (!STOP_WORDS.has(token)) {
      tokens.push(token);
    }
  });
  return tokens;
}

export function splitSentences(value: string): string[] {
  const sentences: string[] = [];
  let start = 0;
  let quoteDepth = 0;
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (character === "「" || character === "“" || character === "『") {
      quoteDepth += 1;
      continue;
    }
    if (character === "」" || character === "”" || character === "』") {
      quoteDepth = Math.max(0, quoteDepth - 1);
      continue;
    }
    if (quoteDepth > 0) continue;

    const prevChar = value[index - 1] ?? "";
    const nextChar = value[index + 1] ?? "";
    const decimalPoint =
      character === "." && /\d/.test(prevChar) && /\d/.test(nextChar);
    const identifierOrUrlDot =
      character === "." && /[A-Za-z0-9_/:~-]/.test(nextChar);
    const abbrevDot =
      character === "." &&
      /(?:e\.g|i\.e|et al|Fig|Sec|Eq|vs|Dr|Prof|Mr|Ms)$/i.test(
        value.slice(Math.max(0, index - 6), index),
      );
    if (
      "。！？!?；;".includes(character) ||
      (character === "." && !decimalPoint && !identifierOrUrlDot && !abbrevDot)
    ) {
      const sentence = value.slice(start, index + 1).trim();
      if (sentence) sentences.push(sentence);
      start = index + 1;
    }
  }
  const remainder = value.slice(start).trim();
  if (remainder) sentences.push(remainder);
  return sentences;
}

function classifyLine(line: string): BlockKind {
  if (/^\s*```/.test(line)) return "code";
  if (/^\s*#{1,6}\s+/.test(line)) return "heading";
  if (/^\s*>/.test(line)) return "quote";
  if (/^\s*(?:[-*+•]\s+|\d+[.)]\s+)/.test(line)) return "list";
  // Chinese abstracts often omit the space after a parenthesized number.
  // Avoid years, bare equation labels and unspaced algebra such as (1)x.
  if (/^\s*(?:\(\d{1,3}\)|（\d{1,3}）)(?=\p{Script=Han}|\s+[\p{L}\p{N}])/u.test(line))
    return "list";
  return "paragraph";
}

export function parseBlocks(value: string): DocumentBlock[] {
  const normalized = value.replace(/\r\n?/g, "\n");
  if (!normalized.trim()) return [];

  const lines = normalized.split("\n");
  const blocks: DocumentBlock[] = [];
  let offset = 0;
  let start = 0;
  let lineStart = 1;
  let pending: string[] = [];
  let pendingKind: BlockKind = "paragraph";
  let inCode = false;

  const flush = (_endOffset: number, endLine: number) => {
    const rawText = pending.join("\n");
    const text = rawText.trim();
    if (!text) {
      pending = [];
      return;
    }
    const leadingTrim = rawText.length - rawText.trimStart().length;
    blocks.push({
      index: blocks.length,
      kind: pendingKind,
      text,
      start: start + leadingTrim,
      end: start + leadingTrim + text.length,
      lineStart,
      lineEnd: endLine,
      sentences: [],
      role: "neutral",
      issues: [],
    });
    pending = [];
  };

  lines.forEach((line, lineIndex) => {
    const blank = line.trim() === "";
    const lineKind = classifyLine(line);
    const nextOffset = offset + line.length;
    if (lineKind === "code" && !inCode) {
      if (pending.length > 0) flush(offset, lineIndex);
      inCode = true;
      start = offset;
      lineStart = lineIndex + 1;
      pendingKind = "code";
      pending.push(line);
    } else if (inCode) {
      pending.push(line);
      if (lineKind === "code" && pending.length > 1) {
        flush(nextOffset, lineIndex + 1);
        inCode = false;
      }
    } else if (blank) {
      flush(offset, lineIndex);
    } else if (pending.length === 0) {
      start = offset;
      lineStart = lineIndex + 1;
      pendingKind = lineKind;
      pending.push(line);
    } else if (
      pendingKind === "heading" || lineKind === "heading" || lineKind === "list"
    ) {
      flush(offset, lineIndex);
      start = offset;
      lineStart = lineIndex + 1;
      pendingKind = lineKind;
      pending.push(line);
    } else {
      pending.push(line);
    }
    offset = nextOffset + 1;
  });
  flush(normalized.length, lines.length);
  return blocks;
}

// Keep evidence and claim counters consistent with the reviewable statements.
function assertionsOnly(sentences: string[]) {
  return sentences.filter(s => !/[?？]["”’」』]*$/.test(s.trim())).join(" ");
}

function roleFor(text: string): ParagraphRole {
  const assertions = assertionsOnly(splitSentences(text));
  const hasClaim = hasClaimSignal(assertions);
  const hasEvidence = hasEvidenceSignal(assertions);
  const hasBridge = hasBridgeSignal(assertions);
  if (hasClaim && hasEvidence) return "mixed";
  if (hasEvidence) return "evidence";
  if (hasBridge) return "bridge";
  if (hasClaim) return "claim";
  return "neutral";
}

function overlap(left: string[], right: string[]): number {
  const a = new Set(left);
  const b = new Set(right);
  if (a.size === 0 || b.size === 0) return 0;
  const common = [...a].filter((token) => b.has(token)).length;
  return common / Math.max(1, Math.min(a.size, b.size));
}

function sourceFor(kind: ProseIssueKind): string {
  if (kind === "paragraph" || kind === "number" || kind === "reference")
    return "阮一峰《中文技术文档的写作规范》 / Technical Writing Guide";
  if (kind === "drift")
    return "阮一峰段落原则 · Google Technical Writing One";
  if (kind === "vague" || kind === "tone")
    return "Humanizer 表达信号（启发式人工复核提示）";
  return "LogicLint 论证关系规则";
}

function addIssue(
  target: ProseIssue[],
  block: DocumentBlock,
  kind: ProseIssueKind,
  severity: ProseSeverity,
  confidence: number,
  label: string,
  title: string,
  detail: string,
  suggestion: string,
  why: string,
  spans: TextSpan[],
): void {
  const issue: ProseIssue = {
    id: `${kind}-${block.index}-${target.length}`,
    blockIndex: block.index,
    ...(block.nodeId ? { nodeId: block.nodeId } : {}),
    kind,
    severity,
    confidence,
    label,
    title,
    detail,
    suggestion,
    why,
    source: sourceFor(kind),
    spans: spans.slice(0, 6),
  };
  target.push(issue);
  block.issues.push(issue);
}

function isMostlyEnglish(text: string): boolean {
  const zh = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const en = (text.match(/[A-Za-z]/g) ?? []).length;
  return en > zh * 2 && zh < 4;
}

// Preserve singleton citations. For groups, exclude zero-based intervals
// and array subscripts. A marker alone cannot verify the evidence.
const authorYear = /(?:\b[A-Z][a-z]+(?: et al\.?)?\s*[(（](?:19|20)\d{2}|[(（][^()（）\n]{1,32}[,，]\s*(?:19|20)\d{2}[a-z]?[)）]|\\(?:cite[pt]?|autocite|parencite)\{)/;
const numericCitation = /\[\d+\]|(?<![\w])\[[ \t]*[1-9]\d*(?:[ \t]*[-–—,，、][ \t]*[1-9]\d*)+[ \t]*\]/;

// Cue attribution rather than reporting every mention of 研究.
// Keep stable offsets into the original paragraph, including mixed Chinese / Latin names.
function externalAttributions(text: string): TextSpan[] {
  const cues = [
    /(?:已有|现有|前人|先前|以往|既有|近期|其他|早期|国外|国内|多项)研究|实证研究(?=也?显示|表明|发现|指出)|相关研究(?!成果|进展|工作|综述|进行|的综述)|(?<![一二三四五六七八九十两\d])部分研究(?!工作)/gu,
    /(?<!本文|本项|这项|本次|本|该)研究(?:也|已经|进一步)?(?:表明|显示|指出|发现|证明)|研究者(?:们)?(?:也|已经|曾)?(?:提出|发现|开始|发明|指出|引入|观察到|证明|认为)/gu,
    /(?<![证数依工根])(?:据|根据)[^。；，！？\n]{0,14}?(?:报告|文献|调查|统计资料|官方数据)|官方(?:文档|公告|报告|统计)|(?:引用|援引)(?:了|自)|等人(?:发现|提出|指出|认为)/gu,
    /(?:不少|众多|一些|已有|先前|相关|以往|现有)工作(?:也|已经|曾|初步)*(?:提出|验证|引入|采用|发现|研究|指出)|(?:模型|理论|方法|框架)(?:的)?(?:相继)?提出(?:后|使|开启|以来|[，,])|等研究相继/gu,
    /[A-Za-z]+\s*et\s+al\.|[A-Za-z][A-Za-z0-9-]{2,}[)）]?\s*(?:指出|提出|表明|质疑|发现)|[A-Z][A-Za-z0-9-]+的相继提出/gu,
  ];
  const spans: TextSpan[] = [];
  for (const pattern of cues) {
    for (const m of text.matchAll(pattern)) {
      const start=m.index!;
      if (/(?:本[文章]|我们|本研究)[^。！？；\n]{0,10}$/.test(text.slice(Math.max(0,start-13),start))
          && !/^(已有|现有|以往|前人|相关研究)/.test(m[0])) continue;
      spans.push({start,end:start+m[0].length,text:m[0]});
    }
  }
  return mergeSpans(spans);
}

function analyzeBlock(
  block: DocumentBlock,
  profile: ActiveProseProfile,
  allIssues: ProseIssue[],
  previousClaims: Array<{ blockIndex: number; tokens: string[] }>,
): void {
  if (block.kind === "code" || block.kind === "heading") return;
  const text = block.text;
  const sentences = splitSentences(text);
  block.sentences = sentences;
  block.role = roleFor(text);
  const en = isMostlyEnglish(text);

  const academic = profile === "academic";
  // A final question must not excuse an earlier unsupported assertion.
  const assertions = assertionsOnly(sentences);
  const hasClaim = hasClaimSignal(assertions);
  const hasEvidence = hasEvidenceSignal(assertions);
  const hasBridge = hasBridgeSignal(assertions);

  const add = (
    kind: ProseIssueKind,
    severity: ProseSeverity,
    confidence: number,
    label: string,
    title: string,
    detail: string,
    suggestion: string,
    why: string,
    spans: TextSpan[],
  ) =>
    addIssue(
      allIssues,
      block,
      kind,
      severity,
      confidence,
      label,
      title,
      detail,
      suggestion,
      why,
      spans,
    );

  const universal = /(?<!不能|无法|难以|尚未|未能|没有|并非|不|未)(?:彻底解决|必然导致|在所有[^。！？]{0,12}均|保证所有|完全消除|universally|guarantees? every)/gi;
  const absolute = academic && assertions.search(universal) >= 0;
  if (absolute || (hasClaim && !hasEvidence && (sentences.length <= 2 || hasBridge))) {
    add(
      "evidence",
      "high",
      0.9,
      en ? "Evidence gap" : "依据缺口",
      absolute ? (en ? "Check the scope of this claim" : "核对全称结论的范围") : en ? "Claim appears without verifiable evidence" : "结论先到了，依据还没出现",
      absolute ? (en ? "Does the evidence cover every stated case?" : "当前证据能覆盖这里断言的全部条件吗？") : en
        ? "This passage states a conclusion or recommendation, but no sample, metric, proof, or citation appears nearby."
        : "这段用了结论或行动词，但读者找不到可以核验的样本、指标或观察对象。",
      absolute ? (en ? "Name the tested scope and untested exceptions." : "对照实验范围和反例，注明尚未覆盖的条件。") : en
        ? "Add a concrete observation, metric, citation, or explicit scope condition."
        : "补一个具体对象：测了什么、和谁比、结果是多少？",
      en
        ? "A claim needs at least one verifiable fact, example, or boundary condition to support it."
        : "观点需要至少一个可核验的事实、例子或限制条件来支撑。",
      absolute ? [...text.matchAll(universal)].map(m => ({
        start:m.index!, end:m.index!+m[0].length, text:m[0],
      })) : matchBilingual(text, ZH_CLAIM_WORDS, EN_CLAIM_WORDS),
    );
  }

  if (hasBridge && !hasEvidence && !(academic && hasClaim)) {
    add(
      "causal",
      "high",
      0.88,
      en ? "Causal jump" : "推理跳步",
      en
        ? "Causal/conclusion connector lacks supporting evidence"
        : "桥接词把两件事直接连上了",
      en
        ? "A causal or conclusion connector links two statements without an explicit supporting step or evidence."
        : "“因此 / 所以 / 说明”后面给出了结论，但中间少了能解释关系的事实或条件。",
      en
        ? "Spell out the intermediate mechanism or evidence that justifies the inference."
        : "把中间那一步写出来：这个事实为什么足以支持后面的判断？",
      en
        ? "Causal words signal an author's intended link; they do not substitute for evidence."
        : "因果词本身不是证据；它只告诉读者作者认为两件事有关。",
      matchBilingual(text, ZH_BRIDGE_WORDS, EN_BRIDGE_WORDS),
    );
  }

  if (profile !== "logic") {
    const vagueSpans = matchBilingual(
      text,
      ZH_VAGUE_WORDS,
      EN_VAGUE_WORDS,
    ).filter((span) => {
      if (span.text === "智能" && (text.slice(span.start - 2, span.start) === "人工" ||
          /^(体|系统|合约|机器人|终端|设备|驾驶)/.test(text.slice(span.end)))) return false;
      if (academic && (span.text === "进一步" || span.text === "持续" ||
          (span.text === "显著" && /(?:p\s*[<=>≤]|置信区间|统计检验)/i.test(text)))) return false;
      // Do not flag statistical term "显著性" (statistical significance) as vague wording
      if (span.text === "显著" && text.slice(span.start, span.start + 3) === "显著性") {
        return false;
      }
      return true;
    });
    if (vagueSpans.length > 0) {
      const terms = unique(vagueSpans.map((s) => s.text)).slice(0, 2);
      add(
        "vague",
        academic ? "low" : "medium",
        0.78,
        en ? "Vague wording" : "表达信号",
        en
          ? `"${terms.join(", ")}" needs concrete bounds`
          : `“${terms.join("、")}”需要落地`,
        en
          ? "These modifiers indicate direction or scale without specifying metrics, scope, or constraints."
          : "这些词表达了方向，却没有说明范围、指标或限制条件。",
        en
          ? "Replace with an observable action, metric, or explicit boundary condition."
          : "替换成可观察的动作或数字，必要时补充边界。",
        en
          ? "Broad intensifiers are treated as review signals rather than errors."
          : "Humanizer 将类似表达视为“信号”，不是错误；这里保留原文，只提醒作者做一次具体化检查。",
        vagueSpans,
      );
    }

    const toneSpans = matchBilingual(text, ZH_TONE_PATTERNS, EN_TONE_PATTERNS);
    if (toneSpans.length > 0) {
      add(
        "tone",
        "low",
        0.66,
        en ? "Stock phrasing" : "模板化表达",
        en
          ? `Found filler transition "${toneSpans[0].text}"`
          : `发现“${toneSpans[0].text}”一类铺垫`,
        en
          ? "This phrasing emphasizes importance without adding new facts. A single occurrence is not an error."
          : "这类句式可能在强调重要性，却没有增加事实。单独出现不代表文本有问题。",
        en
          ? "Try stating the fact or claim directly and compare whether any meaning is lost."
          : "试着直接说事实或结论，把铺垫删掉后比较信息是否变少。",
        en
          ? "Treat isolated stock transitions conservatively; revise mainly when they cluster."
          : "Humanizer 建议对单一信号保持克制，只有多处同类表达同时出现时才值得重写。",
        toneSpans,
      );
    }
  }

  const firstSentence = sentences[0] ?? text;
  const zhPronouns = matchesZh(firstSentence, ZH_PRONOUN_WORDS)
    .filter((span) => span.start < 3)
    .filter(
      (span) =>
        !(
          span.text === "这" &&
          /^(?:这个|这些|这一|这次|这种)/.test(firstSentence)
        ),
    )
    .filter(
      (span) => !(span.text === "其" && /^其中/.test(firstSentence)),
    )
    .filter(
      (span) => !(span.text === "该" && /^该(?:方案|系统)/.test(firstSentence)),
    );
  const enPronounMatch = firstSentence.match(EN_LEADING_PRONOUN_RE);
  const pronounSpans =
    zhPronouns.length > 0
      ? zhPronouns
      : enPronounMatch
        ? [
            {
              start: 0,
              end: enPronounMatch[0].split(/\s+/)[0].length,
              text: enPronounMatch[0].split(/\s+/)[0],
            },
          ]
        : [];
  if (pronounSpans.length > 0 && !/^(?:这一|这些|该|上述)(?:例子|例|方法|模型|过程|任务|问题|研究|数据|结果|实验|现象|假设|结论|方案|系统)/.test(firstSentence)) {
    add(
      "pronoun",
      "low",
      0.72,
      en ? "Ambiguous pronoun" : "指代不明",
      en
        ? `Leading pronoun "${pronounSpans[0].text}" may lack a clear referent`
        : `“${pronounSpans[0].text}”没有明确指向`,
      en
        ? "Starting a paragraph with a bare pronoun forces readers to guess what entity it refers to."
        : "句子一开始就使用代词，读者还没有足够上下文判断它指的是哪个对象。",
      en
        ? "Name the concrete noun or place the pronoun after its antecedent."
        : "把代词换成名词，或把它放到已经出现过的对象之后。",
      en
        ? "Technical prose should keep paragraph openings self-contained."
        : "技术文档和方案需要让读者无需回读就知道每个代词指向什么。",
      pronounSpans,
    );
  }

  const driftLengthLimit = en ? 420 : 180;
  if (sentences.length >= 3 || text.length > driftLengthLimit) {
    const firstTokens = meaningfulTokens(firstSentence);
    const detached = sentences
      .slice(1)
      .filter((sentence) => overlap(firstTokens, meaningfulTokens(sentence)) < 0.15);
    // In academic prose a concrete example often introduces new vocabulary.
    // Flag a sustained break between two internally coherent sentence pairs.
    const shares = (a: string, b: string) => {
      const words = new Set(meaningfulTokens(a));
      return meaningfulTokens(b).some(w => words.has(w));
    };
    const split = academic ? sentences.findIndex((v,i) =>
      i >= 2 && i+1 < sentences.length &&
      shares(sentences[i-2],sentences[i-1]) && shares(v,sentences[i+1]) &&
      !shares(sentences.slice(i-2,i).join(" "), v+" "+sentences[i+1]) &&
      !/^(?:例如|比如|以.+为例|为此|一方面|另一方面|相比之下|然而|for example)/i.test(v)) : -1;
    if (academic ? split >= 0 : detached.length >= 1) {
      add(
        "drift",
        academic ? "low" : "medium",
        0.74,
        en ? "Topic drift" : "段落结构",
        en
          ? "Paragraph may mix multiple unrelated topics"
          : "这段可能承载了多个主题",
        en
          ? "Later sentences share few key terms with the opening topic sentence."
          : "前后句没有共享足够的关键名词，读者需要自己猜它们为什么放在同一段。",
        en
          ? "Broaden the topic sentence or split into two focused paragraphs with an explicit transition."
          : "让段首中心句覆盖后面的句子，或拆成两个段落并补上关系。",
        en
          ? "Paragraph guidelines recommend one clear topic per paragraph led by its topic sentence."
          : "阮一峰和 Google 的段落建议都强调单段单主题，并把中心句放在段首。",
        academic ? [{
          start: text.indexOf(sentences[split]),
          end: text.indexOf(sentences[split]) + sentences[split].length,
          text: sentences[split],
        }] : sentences
          .slice(1)
          .flatMap((sentence) =>
            matchesZh(text, meaningfulTokens(sentence).slice(0, 2)),
          )
          .slice(0, 4),
      );
    }
  }

  if (profile === "technical" || academic) {
    const unformattedNumberSpans = [
      ...text.matchAll(/(?<![\d,.:/])\d{4,}(?![\d,.])/g),
    ]
      .filter((m) => {
        const idx = m.index ?? 0;
        // Avoid flagging URLs, port numbers, or plausible 4-digit years
        const before = text.slice(Math.max(0, idx - 24), idx);
        if (/https?:\/\/\S*$/.test(before) || /:\s*$/.test(before)) return false;
        const n = Number(m[0]);
        const isYear =
          m[0].length === 4 &&
          n >= 1900 &&
          n <= 2099 &&
          /(?:年|\bin\s+$|\bsince\s+$|\bfrom\s+$|\(|\b19|\b20)/i.test(
            text.slice(Math.max(0, idx - 8), idx + 5),
          );
        return !isYear;
      })
      .map((match) => ({
        start: match.index ?? 0,
        end: (match.index ?? 0) + match[0].length,
        text: match[0],
      }));
    if (unformattedNumberSpans.length > 0) {
      add(
        "number",
        "low",
        0.84,
        en ? "Number format" : "数字格式",
        en
          ? "Large number may need grouping separators or units"
          : "这个数字可能需要千分号或单位",
        en
          ? "Numbers with four or more digits are easier to scan with thousands separators and explicit units."
          : "四位以上的数字最好统一格式，避免读者误读数量级。",
        en
          ? "Format like 1,000 and state the unit and baseline clearly."
          : "考虑写成 1,000，或补充明确的单位和比较基线。",
        en
          ? "Technical style guides recommend grouping digits and attaching explicit units."
          : "阮一峰规范建议四位以上数字使用千分号，并把单位写清楚。",
        unformattedNumberSpans,
      );
    }

    const rangeSpans = [
      ...text.matchAll(
        /(?<![A-Za-z0-9.])\d+\s*[-~～—]\s*\d+(?![A-Za-z0-9.])(?!\s*(?:%|元|人|次|ms|s|sec|秒|分钟|小时|天|KB|MB|GB|TB|px|Hz))/gi,
      ),
    ].map((match) => ({
      start: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
      text: match[0],
    }));
    if (rangeSpans.length > 0) {
      add(
        "number",
        "low",
        0.76,
        en ? "Numeric range" : "数字范围",
        en ? "Numeric range may be missing units" : "范围两端可能缺少单位",
        en
          ? "A numeric range without explicit units can leave the scale ambiguous."
          : "范围表达如果只有一端带单位，读者容易不确定两边的量纲。",
        en
          ? "Attach units to the range clearly (e.g., 67%–89%)."
          : "让范围两端都带上单位，例如 67%～89%。",
        en
          ? "Technical writing conventions prefer explicit units on numeric ranges."
          : "阮一峰规范建议范围两端都标明单位或百分号。",
        rangeSpans,
      );
    }

    const referenceSpans = [
      ...externalAttributions(text),
      ...matchEnglishPhrases(text, [
        "according to",
        "prior work",
        "previous studies",
        "internal report",
        "official docs",
      ]),
    ];
    if (
      referenceSpans.length > 0 &&
      !numericCitation.test(text) &&
      !authorYear.test(text) &&
      !/https?:\/\/|\[[^\]]+\]\([^)]*\)|\\cite\{|参考文献|脚注/.test(
        text,
      )
    ) {
      add(
        "reference",
        "medium",
        0.68,
        en ? "Untraceable citation" : "引用缺口",
        en
          ? "Mentions an external source without a traceable link or citation"
          : "提到了来源，但没有留下可追溯链接",
        en
          ? "The text appeals to a report, study, or official source without a link or citation marker."
          : "这段借用了研究、报告或官方信息，却没有给读者一个可以回看的出处。",
        en
          ? "Add a URL, citation key (e.g. [1]), or explicit source title."
          : "补一个链接、文献名或明确的来源说明。",
        en
          ? "Third-party claims in technical documents should be traceable."
          : "技术文档规范要求第三方内容标明出处，引用应当能被读者追溯。",
        referenceSpans,
      );
    }
  }

  const claimTokens = meaningfulTokens(firstSentence).slice(0, 8);
  if (claimTokens.length >= 3 && hasClaim) {
    const previous = previousClaims.find(
      (candidate) => overlap(candidate.tokens, claimTokens) >= 0.72,
    );
    if (previous) {
      add(
        "duplicate",
        "low",
        0.71,
        en ? "Duplicate claim" : "结论重复",
        en ? "Similar claim was already stated earlier" : "前面已经说过相近的结论",
        en
          ? `The opening closely repeats block P${previous.blockIndex + 1} without introducing new evidence.`
          : `这段的开头和第 ${previous.blockIndex + 1} 段使用了相近的关键词，但没有明显增加新的依据。`,
        en
          ? "Keep the claim once and turn repeated passages into evidence, caveats, or next steps."
          : "保留一次结论，把新增信息改成证据、限制或下一步。",
        en
          ? "Repeating claims without new support blurs the link between claims and evidence."
          : "重复结论会占用读者注意力，也会让证据与结论的对应关系变得模糊。",
        mergeSpans([
          ...matchesZh(text, claimTokens.slice(0, 3)),
          ...matchEnglishPhrases(text, claimTokens.slice(0, 3)),
        ]),
      );
    } else {
      previousClaims.push({ blockIndex: block.index, tokens: claimTokens });
    }
  }
}

function finalizeProseAnalysis(
  blocks: DocumentBlock[],
  fullText: string,
  profile: ActiveProseProfile,
): ProseAnalysis {
  const issues: ProseIssue[] = [];
  const previousClaims: Array<{ blockIndex: number; tokens: string[] }> = [];
  blocks.forEach((block) =>
    analyzeBlock(block, profile, issues, previousClaims),
  );

  const paragraphs = blocks.filter(
    (block) =>
      block.kind === "paragraph" ||
      block.kind === "quote" ||
      block.kind === "list",
  );
  const metrics: ProseMetrics = {
    blocks: blocks.length,
    paragraphs: paragraphs.length,
    headings: blocks.filter((block) => block.kind === "heading").length,
    lists: blocks.filter((block) => block.kind === "list").length,
    claims: paragraphs.filter((block) => hasClaimSignal(assertionsOnly(block.sentences))).length,
    evidence: paragraphs.filter((block) => hasEvidenceSignal(assertionsOnly(block.sentences)))
      .length,
    bridges: paragraphs.filter((block) => hasBridgeSignal(assertionsOnly(block.sentences))).length,
    cited: paragraphs.filter((block) =>
      numericCitation.test(block.text) || authorYear.test(block.text) ||
      /https?:\/\/|\[[^\]]+\]\([^)]*\)|\\cite\{|参考文献/.test(
        block.text,
      ),
    ).length,
    words: meaningfulTokens(fullText).length,
  };
  const weight = { high: 0, medium: 1, low: 2 };
  issues.sort((a,b) => weight[a.severity] - weight[b.severity] || b.confidence - a.confidence);
  const penalty = issues.reduce(
    (sum, issue) =>
      sum +
      (issue.severity === "high" ? 13 : issue.severity === "medium" ? 8 : 4) *
        issue.confidence,
    0,
  );
  // Keep legacy numeric consumers working. Repeated text should not compound
  // a fixed penalty per copy. Academic reports omit this heuristic entirely.
  const score = profile === "academic" ? null : paragraphs.length === 0
    ? 0 : Math.max(0, Math.round(100 - penalty / paragraphs.length));
  return {
    version: "0.5",
    profile,
    score,
    paragraphs,
    blocks,
    issues,
    metrics,
  };
}

export function analyzeProse(
  value: string,
  profile: ActiveProseProfile = "balanced",
): ProseAnalysis {
  const blocks = parseBlocks(value);
  return finalizeProseAnalysis(blocks, value, profile);
}

export interface NodeBlockInput {
  nodeId: string;
  kind: BlockKind;
  text: string;
  lineStart?: number;
  lineEnd?: number;
}

export function analyzeNodeBlocks(
  inputs: NodeBlockInput[],
  profile: ActiveProseProfile = "balanced",
): ProseAnalysis {
  let cursor = 0;
  const blocks: DocumentBlock[] = inputs
    .filter((item) => item.text.trim().length > 0)
    .map((item, index) => {
      const text = item.text.trim();
      const start = cursor;
      const end = start + text.length;
      cursor = end + 2;
      return {
        index,
        nodeId: item.nodeId,
        kind: item.kind,
        text,
        start,
        end,
        lineStart: item.lineStart ?? index + 1,
        lineEnd: item.lineEnd ?? index + 1,
        sentences: [],
        role: "neutral",
        issues: [],
      };
    });
  const fullText = blocks.map((b) => b.text).join("\n\n");
  return finalizeProseAnalysis(blocks, fullText, profile);
}

export function createProseReport(
  analysis: ProseAnalysis,
  source: string,
): LogicLintReport {
  return {
    tool: "manuscript-ir-linter",
    schemaVersion: PROSE_REPORT_SCHEMA_VERSION,
    source,
    analysis,
  };
}
