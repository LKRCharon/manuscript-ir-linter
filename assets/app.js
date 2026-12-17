// src/prose.ts
var PROFILE_OPTIONS = [
  {
    id: "balanced",
    label: "逻辑 + 表达",
    labelEn: "Balanced (Logic + Wording)",
    description: "观点、依据、推理和表达信号",
    descriptionEn: "Claims, evidence, reasoning bridges, and expression signals"
  },
  {
    id: "logic",
    label: "只看逻辑",
    labelEn: "Logic only",
    description: "只保留论证关系和段落结构",
    descriptionEn: "Focus strictly on argument structure and paragraph coherence"
  },
  {
    id: "technical",
    label: "技术文档",
    labelEn: "Technical doc",
    description: "额外关注数字格式、范围单位和可追溯引用",
    descriptionEn: "Adds number formatting, range units, and traceable citation checks"
  },
  {
    id: "off",
    label: "仅结构 IR",
    labelEn: "Structure IR only",
    description: "跳过段落启发式文本检查，只运行确定性 IR 结构规则",
    descriptionEn: "Skip heuristic prose checks and run deterministic IR structure rules only"
  }
];
var STOP_WORDS = new Set([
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
  "such"
]);
var ZH_CLAIM_WORDS = [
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
  "认为"
];
var ZH_EVIDENCE_WORDS = [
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
  "引用"
];
var ZH_BRIDGE_WORDS = [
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
  "根据"
];
var ZH_PRONOUN_WORDS = ["这", "它", "其", "该", "上述", "这一", "这些", "那些"];
var ZH_VAGUE_WORDS = [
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
  "无缝"
];
var ZH_TONE_PATTERNS = [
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
  "随着\\S{0,12}不断"
];
var EN_CLAIM_WORDS = [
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
  "outperforms"
];
var EN_EVIDENCE_WORDS = [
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
  "equation"
];
var EN_BRIDGE_WORDS = [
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
  "based on"
];
var EN_VAGUE_WORDS = [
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
  "massively"
];
var EN_TONE_PATTERNS = [
  "it is worth noting",
  "notably",
  "in conclusion",
  "all in all",
  "needless to say",
  "in today's world",
  "at the end of the day",
  "undoubtedly"
];
var EN_LEADING_PRONOUN_RE = /^(?:It(?!\s+is\s+(?:worth|important|clear|possible|necessary|evident|notable|common)\b)|This|That|These|Those|They)\s+(?:is|are|was|were|will|would|can|could|should|improves?|solves?|causes?|makes?|ensures?|guarantees?)\b/;
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function unique(items) {
  return [...new Set(items)];
}
function hasAnyChinese(value, words) {
  return words.some((word) => value.includes(word));
}
function matchEnglishPhrases(value, phrases) {
  const spans = [];
  for (const phrase of phrases) {
    const re = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, "gi");
    for (const m of value.matchAll(re)) {
      const start = m.index ?? 0;
      spans.push({ start, end: start + m[0].length, text: m[0] });
    }
  }
  return spans;
}
function hasAnyEnglish(value, phrases) {
  return phrases.some((phrase) => new RegExp(`\\b${escapeRegExp(phrase)}\\b`, "i").test(value));
}
function hasClaimSignal(value) {
  return hasAnyChinese(value, ZH_CLAIM_WORDS) || /(?:计划|建议|应该|需要)\s*[^。！？!?；;]+/.test(value) || hasAnyEnglish(value, EN_CLAIM_WORDS);
}
function hasEvidenceSignal(value) {
  return hasAnyChinese(value, ZH_EVIDENCE_WORDS) || hasAnyEnglish(value, EN_EVIDENCE_WORDS) || /\d/.test(value);
}
function hasBridgeSignal(value) {
  return hasAnyChinese(value, ZH_BRIDGE_WORDS) || hasAnyEnglish(value, EN_BRIDGE_WORDS);
}
function matchesZh(value, words) {
  const spans = [];
  words.forEach((word) => {
    const expression = word.includes("\\S") ? new RegExp(word, "g") : new RegExp(escapeRegExp(word), "g");
    for (const match of value.matchAll(expression)) {
      const start = match.index ?? 0;
      spans.push({ start, end: start + match[0].length, text: match[0] });
    }
  });
  return spans;
}
function mergeSpans(spans) {
  return spans.sort((a, b) => a.start - b.start || b.end - a.end);
}
function matchBilingual(value, zhWords, enPhrases) {
  return mergeSpans([
    ...matchesZh(value, zhWords),
    ...matchEnglishPhrases(value, enPhrases)
  ]);
}
function meaningfulTokens(value) {
  const tokens = [];
  const runs = value.match(/[\u4e00-\u9fff]{2,}|[A-Za-z]{3,}|\d+(?:\.\d+)?%?/g) ?? [];
  runs.forEach((run) => {
    const token = run.toLowerCase();
    if (/^[\u4e00-\u9fff]+$/.test(token)) {
      for (let index = 0;index < token.length - 1; index += 1) {
        const bigram = token.slice(index, index + 2);
        if (!STOP_WORDS.has(bigram))
          tokens.push(bigram);
      }
    } else if (!STOP_WORDS.has(token)) {
      tokens.push(token);
    }
  });
  return tokens;
}
function splitSentences(value) {
  const sentences = [];
  let start = 0;
  let quoteDepth = 0;
  for (let index = 0;index < value.length; index += 1) {
    const character = value[index];
    if (character === "「" || character === "“" || character === "『") {
      quoteDepth += 1;
      continue;
    }
    if (character === "」" || character === "”" || character === "』") {
      quoteDepth = Math.max(0, quoteDepth - 1);
      continue;
    }
    if (quoteDepth > 0)
      continue;
    const prevChar = value[index - 1] ?? "";
    const nextChar = value[index + 1] ?? "";
    const decimalPoint = character === "." && /\d/.test(prevChar) && /\d/.test(nextChar);
    const identifierOrUrlDot = character === "." && /[A-Za-z0-9_/:~-]/.test(nextChar);
    const abbrevDot = character === "." && /(?:e\.g|i\.e|et al|Fig|Sec|Eq|vs|Dr|Prof|Mr|Ms)$/i.test(value.slice(Math.max(0, index - 6), index));
    if ("。！？!?；;".includes(character) || character === "." && !decimalPoint && !identifierOrUrlDot && !abbrevDot) {
      const sentence = value.slice(start, index + 1).trim();
      if (sentence)
        sentences.push(sentence);
      start = index + 1;
    }
  }
  const remainder = value.slice(start).trim();
  if (remainder)
    sentences.push(remainder);
  return sentences;
}
function classifyLine(line) {
  if (/^\s*```/.test(line))
    return "code";
  if (/^\s*#{1,6}\s+/.test(line))
    return "heading";
  if (/^\s*>/.test(line))
    return "quote";
  if (/^\s*(?:[-*+]\s+|\d+[.)]\s+)/.test(line))
    return "list";
  return "paragraph";
}
function parseBlocks(value) {
  const normalized = value.replace(/\r\n?/g, `
`);
  if (!normalized.trim())
    return [];
  const lines = normalized.split(`
`);
  const blocks = [];
  let offset = 0;
  let start = 0;
  let lineStart = 1;
  let pending = [];
  let pendingKind = "paragraph";
  let inCode = false;
  const flush = (_endOffset, endLine) => {
    const rawText = pending.join(`
`);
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
      issues: []
    });
    pending = [];
  };
  lines.forEach((line, lineIndex) => {
    const blank = line.trim() === "";
    const lineKind = classifyLine(line);
    const nextOffset = offset + line.length;
    if (lineKind === "code" && !inCode) {
      if (pending.length > 0)
        flush(offset, lineIndex);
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
    } else if (pendingKind === "heading" || pendingKind !== lineKind && lineKind === "heading") {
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
function roleFor(text) {
  const hasClaim = hasClaimSignal(text);
  const hasEvidence = hasEvidenceSignal(text);
  const hasBridge = hasBridgeSignal(text);
  if (hasClaim && hasEvidence)
    return "mixed";
  if (hasEvidence)
    return "evidence";
  if (hasBridge)
    return "bridge";
  if (hasClaim)
    return "claim";
  return "neutral";
}
function overlap(left, right) {
  const a = new Set(left);
  const b = new Set(right);
  if (a.size === 0 || b.size === 0)
    return 0;
  const common = [...a].filter((token) => b.has(token)).length;
  return common / Math.max(1, Math.min(a.size, b.size));
}
function sourceFor(kind) {
  if (kind === "paragraph" || kind === "number" || kind === "reference")
    return "阮一峰《中文技术文档的写作规范》 / Technical Writing Guide";
  if (kind === "drift")
    return "阮一峰段落原则 · Google Technical Writing One";
  if (kind === "vague" || kind === "tone")
    return "Humanizer 表达信号（启发式人工复核提示）";
  return "LogicLint 论证关系规则";
}
function addIssue(target, block, kind, severity, confidence, label, title, detail, suggestion, why, spans) {
  const issue = {
    id: `${kind}-${block.index}-${target.length}`,
    blockIndex: block.index,
    ...block.nodeId ? { nodeId: block.nodeId } : {},
    kind,
    severity,
    confidence,
    label,
    title,
    detail,
    suggestion,
    why,
    source: sourceFor(kind),
    spans: spans.slice(0, 6)
  };
  target.push(issue);
  block.issues.push(issue);
}
function isMostlyEnglish(text) {
  const zh = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const en = (text.match(/[A-Za-z]/g) ?? []).length;
  return en > zh * 2 && zh < 4;
}
function analyzeBlock(block, profile, allIssues, previousClaims) {
  if (block.kind === "code" || block.kind === "heading")
    return;
  const text = block.text;
  const sentences = splitSentences(text);
  block.sentences = sentences;
  block.role = roleFor(text);
  const en = isMostlyEnglish(text);
  const hasClaim = hasClaimSignal(text);
  const hasEvidence = hasEvidenceSignal(text);
  const hasBridge = hasBridgeSignal(text);
  const add = (kind, severity, confidence, label, title, detail, suggestion, why, spans) => addIssue(allIssues, block, kind, severity, confidence, label, title, detail, suggestion, why, spans);
  if (hasClaim && !hasEvidence && (sentences.length <= 2 || hasBridge)) {
    add("evidence", "high", 0.9, en ? "Evidence gap" : "依据缺口", en ? "Claim appears without verifiable evidence" : "结论先到了，依据还没出现", en ? "This passage states a conclusion or recommendation, but no sample, metric, proof, or citation appears nearby." : "这段用了结论或行动词，但读者找不到可以核验的样本、指标或观察对象。", en ? "Add a concrete observation, metric, citation, or explicit scope condition." : "补一个具体对象：测了什么、和谁比、结果是多少？", en ? "A claim needs at least one verifiable fact, example, or boundary condition to support it." : "观点需要至少一个可核验的事实、例子或限制条件来支撑。", matchBilingual(text, ZH_CLAIM_WORDS, EN_CLAIM_WORDS));
  }
  if (hasBridge && !hasEvidence) {
    add("causal", "high", 0.88, en ? "Causal jump" : "推理跳步", en ? "Causal/conclusion connector lacks supporting evidence" : "桥接词把两件事直接连上了", en ? "A causal or conclusion connector links two statements without an explicit supporting step or evidence." : "“因此 / 所以 / 说明”后面给出了结论，但中间少了能解释关系的事实或条件。", en ? "Spell out the intermediate mechanism or evidence that justifies the inference." : "把中间那一步写出来：这个事实为什么足以支持后面的判断？", en ? "Causal words signal an author's intended link; they do not substitute for evidence." : "因果词本身不是证据；它只告诉读者作者认为两件事有关。", matchBilingual(text, ZH_BRIDGE_WORDS, EN_BRIDGE_WORDS));
  }
  if (profile !== "logic") {
    const vagueSpans = matchBilingual(text, ZH_VAGUE_WORDS, EN_VAGUE_WORDS).filter((span) => {
      if (span.text === "显著" && text.slice(span.start, span.start + 3) === "显著性") {
        return false;
      }
      return true;
    });
    if (vagueSpans.length > 0) {
      const terms = unique(vagueSpans.map((s) => s.text)).slice(0, 2);
      add("vague", "medium", 0.78, en ? "Vague wording" : "表达信号", en ? `"${terms.join(", ")}" needs concrete bounds` : `“${terms.join("、")}”需要落地`, en ? "These modifiers indicate direction or scale without specifying metrics, scope, or constraints." : "这些词表达了方向，却没有说明范围、指标或限制条件。", en ? "Replace with an observable action, metric, or explicit boundary condition." : "替换成可观察的动作或数字，必要时补充边界。", en ? "Broad intensifiers are treated as review signals rather than errors." : "Humanizer 将类似表达视为“信号”，不是错误；这里保留原文，只提醒作者做一次具体化检查。", vagueSpans);
    }
    const toneSpans = matchBilingual(text, ZH_TONE_PATTERNS, EN_TONE_PATTERNS);
    if (toneSpans.length > 0) {
      add("tone", "low", 0.66, en ? "Stock phrasing" : "模板化表达", en ? `Found filler transition "${toneSpans[0].text}"` : `发现“${toneSpans[0].text}”一类铺垫`, en ? "This phrasing emphasizes importance without adding new facts. A single occurrence is not an error." : "这类句式可能在强调重要性，却没有增加事实。单独出现不代表文本有问题。", en ? "Try stating the fact or claim directly and compare whether any meaning is lost." : "试着直接说事实或结论，把铺垫删掉后比较信息是否变少。", en ? "Treat isolated stock transitions conservatively; revise mainly when they cluster." : "Humanizer 建议对单一信号保持克制，只有多处同类表达同时出现时才值得重写。", toneSpans);
    }
  }
  const firstSentence = sentences[0] ?? text;
  const zhPronouns = matchesZh(firstSentence, ZH_PRONOUN_WORDS).filter((span) => span.start < 3).filter((span) => !(span.text === "这" && /^(?:这个|这些|这一|这次|这种)/.test(firstSentence))).filter((span) => !(span.text === "其" && /^其中/.test(firstSentence))).filter((span) => !(span.text === "该" && /^该(?:方案|系统)/.test(firstSentence)));
  const enPronounMatch = firstSentence.match(EN_LEADING_PRONOUN_RE);
  const pronounSpans = zhPronouns.length > 0 ? zhPronouns : enPronounMatch ? [
    {
      start: 0,
      end: enPronounMatch[0].split(/\s+/)[0].length,
      text: enPronounMatch[0].split(/\s+/)[0]
    }
  ] : [];
  if (pronounSpans.length > 0) {
    add("pronoun", "low", 0.72, en ? "Ambiguous pronoun" : "指代不明", en ? `Leading pronoun "${pronounSpans[0].text}" may lack a clear referent` : `“${pronounSpans[0].text}”没有明确指向`, en ? "Starting a paragraph with a bare pronoun forces readers to guess what entity it refers to." : "句子一开始就使用代词，读者还没有足够上下文判断它指的是哪个对象。", en ? "Name the concrete noun or place the pronoun after its antecedent." : "把代词换成名词，或把它放到已经出现过的对象之后。", en ? "Technical prose should keep paragraph openings self-contained." : "技术文档和方案需要让读者无需回读就知道每个代词指向什么。", pronounSpans);
  }
  const driftLengthLimit = en ? 420 : 180;
  if (sentences.length >= 3 || text.length > driftLengthLimit) {
    const firstTokens = meaningfulTokens(firstSentence);
    const detached = sentences.slice(1).filter((sentence) => overlap(firstTokens, meaningfulTokens(sentence)) < 0.15);
    if (detached.length >= 1) {
      add("drift", "medium", 0.74, en ? "Topic drift" : "段落结构", en ? "Paragraph may mix multiple unrelated topics" : "这段可能承载了多个主题", en ? "Later sentences share few key terms with the opening topic sentence." : "前后句没有共享足够的关键名词，读者需要自己猜它们为什么放在同一段。", en ? "Broaden the topic sentence or split into two focused paragraphs with an explicit transition." : "让段首中心句覆盖后面的句子，或拆成两个段落并补上关系。", en ? "Paragraph guidelines recommend one clear topic per paragraph led by its topic sentence." : "阮一峰和 Google 的段落建议都强调单段单主题，并把中心句放在段首。", sentences.slice(1).flatMap((sentence) => matchesZh(text, meaningfulTokens(sentence).slice(0, 2))).slice(0, 4));
    }
  }
  if (profile === "technical") {
    const unformattedNumberSpans = [
      ...text.matchAll(/(?<![\d,.:/])\d{4,}(?![\d,.])/g)
    ].filter((m) => {
      const idx = m.index ?? 0;
      const before = text.slice(Math.max(0, idx - 24), idx);
      if (/https?:\/\/\S*$/.test(before) || /:\s*$/.test(before))
        return false;
      const n = Number(m[0]);
      const isYear = m[0].length === 4 && n >= 1900 && n <= 2099 && /(?:年|\bin\s+$|\bsince\s+$|\bfrom\s+$|\(|\b19|\b20)/i.test(text.slice(Math.max(0, idx - 8), idx + 5));
      return !isYear;
    }).map((match) => ({
      start: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
      text: match[0]
    }));
    if (unformattedNumberSpans.length > 0) {
      add("number", "low", 0.84, en ? "Number format" : "数字格式", en ? "Large number may need grouping separators or units" : "这个数字可能需要千分号或单位", en ? "Numbers with four or more digits are easier to scan with thousands separators and explicit units." : "四位以上的数字最好统一格式，避免读者误读数量级。", en ? "Format like 1,000 and state the unit and baseline clearly." : "考虑写成 1,000，或补充明确的单位和比较基线。", en ? "Technical style guides recommend grouping digits and attaching explicit units." : "阮一峰规范建议四位以上数字使用千分号，并把单位写清楚。", unformattedNumberSpans);
    }
    const rangeSpans = [
      ...text.matchAll(/(?<![A-Za-z0-9.])\d+\s*[-~～—]\s*\d+(?![A-Za-z0-9.])(?!\s*(?:%|元|人|次|ms|s|sec|秒|分钟|小时|天|KB|MB|GB|TB|px|Hz))/gi)
    ].map((match) => ({
      start: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
      text: match[0]
    }));
    if (rangeSpans.length > 0) {
      add("number", "low", 0.76, en ? "Numeric range" : "数字范围", en ? "Numeric range may be missing units" : "范围两端可能缺少单位", en ? "A numeric range without explicit units can leave the scale ambiguous." : "范围表达如果只有一端带单位，读者容易不确定两边的量纲。", en ? "Attach units to the range clearly (e.g., 67%–89%)." : "让范围两端都带上单位，例如 67%～89%。", en ? "Technical writing conventions prefer explicit units on numeric ranges." : "阮一峰规范建议范围两端都标明单位或百分号。", rangeSpans);
    }
    const referenceSpans = [
      ...matchesZh(text, ["据", "来源", "引用", "研究", "官方"]).filter((span) => {
        if (span.start >= text.length - 1)
          return false;
        if (span.text === "来源") {
          const ctx = text.slice(Math.max(0, span.start - 2), span.end + 2);
          if (/(?:模型来源|数据来源|来源核验|来源归属|来源证据|来源记录|来源元数据|来源识别|来源追溯)/.test(ctx)) {
            return false;
          }
        }
        return true;
      }),
      ...matchEnglishPhrases(text, [
        "according to",
        "prior work",
        "previous studies",
        "internal report",
        "official docs"
      ])
    ];
    if (referenceSpans.length > 0 && !/https?:\/\/|\[[^\]]+\]\([^)]*\)|\[\d+\]|\\cite\{|参考文献|脚注/.test(text)) {
      add("reference", "medium", 0.68, en ? "Untraceable citation" : "引用缺口", en ? "Mentions an external source without a traceable link or citation" : "提到了来源，但没有留下可追溯链接", en ? "The text appeals to a report, study, or official source without a link or citation marker." : "这段借用了研究、报告或官方信息，却没有给读者一个可以回看的出处。", en ? "Add a URL, citation key (e.g. [1]), or explicit source title." : "补一个链接、文献名或明确的来源说明。", en ? "Third-party claims in technical documents should be traceable." : "技术文档规范要求第三方内容标明出处，引用应当能被读者追溯。", referenceSpans);
    }
  }
  const claimTokens = meaningfulTokens(firstSentence).slice(0, 8);
  if (claimTokens.length >= 3 && hasClaim) {
    const previous = previousClaims.find((candidate) => overlap(candidate.tokens, claimTokens) >= 0.72);
    if (previous) {
      add("duplicate", "low", 0.71, en ? "Duplicate claim" : "结论重复", en ? "Similar claim was already stated earlier" : "前面已经说过相近的结论", en ? `The opening closely repeats block P${previous.blockIndex + 1} without introducing new evidence.` : `这段的开头和第 ${previous.blockIndex + 1} 段使用了相近的关键词，但没有明显增加新的依据。`, en ? "Keep the claim once and turn repeated passages into evidence, caveats, or next steps." : "保留一次结论，把新增信息改成证据、限制或下一步。", en ? "Repeating claims without new support blurs the link between claims and evidence." : "重复结论会占用读者注意力，也会让证据与结论的对应关系变得模糊。", mergeSpans([
        ...matchesZh(text, claimTokens.slice(0, 3)),
        ...matchEnglishPhrases(text, claimTokens.slice(0, 3))
      ]));
    } else {
      previousClaims.push({ blockIndex: block.index, tokens: claimTokens });
    }
  }
}
function finalizeProseAnalysis(blocks, fullText, profile) {
  const issues = [];
  const previousClaims = [];
  blocks.forEach((block) => analyzeBlock(block, profile, issues, previousClaims));
  const paragraphs = blocks.filter((block) => block.kind === "paragraph" || block.kind === "quote" || block.kind === "list");
  const metrics = {
    blocks: blocks.length,
    paragraphs: paragraphs.length,
    headings: blocks.filter((block) => block.kind === "heading").length,
    lists: blocks.filter((block) => block.kind === "list").length,
    claims: paragraphs.filter((block) => hasClaimSignal(block.text)).length,
    evidence: paragraphs.filter((block) => hasEvidenceSignal(block.text)).length,
    bridges: paragraphs.filter((block) => hasBridgeSignal(block.text)).length,
    cited: paragraphs.filter((block) => /https?:\/\/|\[[^\]]+\]\([^)]*\)|\[\d+\]|\\cite\{|来源|引用|参考文献/.test(block.text)).length,
    words: meaningfulTokens(fullText).length
  };
  const penalty = issues.reduce((sum, issue) => sum + (issue.severity === "high" ? 13 : issue.severity === "medium" ? 8 : 4) * issue.confidence, 0);
  const score = blocks.length === 0 ? 0 : Math.max(35, Math.min(98, Math.round(100 - penalty)));
  return {
    version: "0.5",
    profile,
    score,
    paragraphs,
    blocks,
    issues,
    metrics
  };
}
function analyzeNodeBlocks(inputs, profile = "balanced") {
  let cursor = 0;
  const blocks = inputs.filter((item) => item.text.trim().length > 0).map((item, index) => {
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
      issues: []
    };
  });
  const fullText = blocks.map((b) => b.text).join(`

`);
  return finalizeProseAnalysis(blocks, fullText, profile);
}

// src/engine.ts
var IR_VERSION = "0.2.0";
var REPORT_SCHEMA_VERSION = "0.3.0";
var SUPPORTED_IR_VERSIONS = new Set(["0.1.0", "0.2.0"]);
function checksFor(result) {
  const findings = result.findings;
  return {
    structure: findings.some((f) => f.layer === "structure" && f.severity === "error") ? "FAIL" : result.nodes.length ? "PASS" : "UNKNOWN",
    argument_signals: result.prose?.metrics ?? null,
    evidence_consistency: "UNKNOWN",
    semantic_review: "UNKNOWN"
  };
}
var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isText = (v) => typeof v === "string";
var arr = (v) => Array.isArray(v) ? v : [];
var allowedKinds = new Set(["book", "chapter", "section", "paragraph"]);
var allowedDensity = new Set([
  "abstract",
  "derivation",
  "example",
  "summary",
  "transition"
]);
var allowedBlockKinds = new Set([
  "paragraph",
  "heading",
  "list",
  "quote",
  "code"
]);
var allowedProseProfiles = new Set(["balanced", "logic", "technical", "off"]);
var allowedRelations = new Set([
  "builds_on",
  "continues",
  "contrasts",
  "causes",
  "parallel",
  "elaborates"
]);
var childKind = {
  book: "chapter",
  chapter: "section",
  section: "paragraph",
  paragraph: null
};
var PROSE_CODE_MAP = {
  evidence: "PROSE_EVIDENCE_GAP",
  causal: "PROSE_CAUSAL_JUMP",
  drift: "PROSE_TOPIC_DRIFT",
  vague: "PROSE_VAGUE_WORDING",
  pronoun: "PROSE_AMBIGUOUS_PRONOUN",
  duplicate: "PROSE_DUPLICATE_CLAIM",
  paragraph: "PROSE_PARAGRAPH_STRUCTURE",
  number: "PROSE_NUMBER_FORMAT",
  reference: "PROSE_REFERENCE_GAP",
  tone: "PROSE_TEMPLATE_TONE"
};
function escapeRegExp2(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function findAliasMatches(text, alias) {
  const trimmed = alias.trim();
  if (!trimmed)
    return [];
  const isLatin = /^[A-Za-z0-9\s\-_./]+$/.test(trimmed);
  const re = isLatin ? new RegExp(`\\b${escapeRegExp2(trimmed)}\\b`, "gi") : new RegExp(escapeRegExp2(trimmed), "g");
  const spans = [];
  for (const m of text.matchAll(re)) {
    const start = m.index ?? 0;
    spans.push({ start, end: start + m[0].length, text: m[0] });
  }
  return spans;
}
function mapProseSeverity(s) {
  if (s === "high" || s === "medium")
    return "warning";
  return "info";
}
function analyzeManuscript(input, options = {}) {
  const findings = [], nodes = [], nodeById = new Map, concepts = [], conceptById = new Map, conceptUses = new Map;
  const config = isObj(input) && isObj(input.analysis) ? input.analysis : {};
  const resolvedProfile = options.proseProfile ?? (isText(config.prose_profile) && allowedProseProfiles.has(config.prose_profile) ? config.prose_profile : "balanced");
  const checkMission = options.checkMission ?? (typeof config.check_mission === "boolean" ? config.check_mission : true);
  const add = (code, severity, message, node_id, related_ids = [], extra = {}) => findings.push({
    code,
    layer: extra.layer ?? "structure",
    severity,
    message,
    ...node_id ? { node_id } : {},
    related_ids,
    ...extra
  });
  const empty = () => ({
    findings,
    nodes,
    nodeById,
    concepts,
    conceptById,
    conceptUses,
    prose: null,
    proseProfile: resolvedProfile
  });
  if (!isObj(input)) {
    add("IR_ROOT_INVALID", "error", "The IR root must be a JSON object.");
    return empty();
  }
  if (!isText(input.ir_version) || !SUPPORTED_IR_VERSIONS.has(input.ir_version))
    add("IR_VERSION_UNSUPPORTED", "error", `Expected ir_version 0.1.0 or ${IR_VERSION}.`);
  if (!isObj(input.document)) {
    add("IR_DOCUMENT_MISSING", "error", "The IR must contain a document object.");
    return empty();
  }
  const walk = (value, parent) => {
    if (!isObj(value)) {
      add("NODE_INVALID", "error", "Expected a node object.", parent?.id);
      return;
    }
    const id = isText(value.id) && value.id.trim() ? value.id.trim() : "@invalid-" + (nodes.length + 1);
    if (id.startsWith("@invalid-"))
      add("NODE_ID_MISSING", "error", "A node needs a non-empty id.", id);
    const kind = isText(value.kind) ? value.kind : "paragraph";
    if (!allowedKinds.has(kind))
      add("NODE_KIND_INVALID", "error", "Node " + id + " has an unknown kind.", id);
    if (!parent && kind !== "book")
      add("ROOT_KIND_INVALID", "error", "The document root must be a book node.", id);
    if (parent && childKind[parent.node.kind] !== kind)
      add("NODE_HIERARCHY_INVALID", "error", "Invalid child kind under " + parent.node.kind + ".", id, [parent.id]);
    if (!isText(value.title) || !value.title.trim())
      add("NODE_TITLE_MISSING", "warning", "Node " + id + " has no title.", id);
    if (checkMission && (!isText(value.mission) || !value.mission.trim()))
      add("MISSION_MISSING", "warning", "Node " + id + " has no mission.", id);
    for (const key of [
      "children",
      "concepts_used",
      "promises_made",
      "promises_fulfilled",
      "edges_to_siblings"
    ])
      if (value[key] !== undefined && !Array.isArray(value[key]))
        add("NODE_FIELD_INVALID", "error", key + " on " + id + " must be an array.", id);
    if (value.scope !== undefined && value.scope !== null && !isText(value.scope))
      add("NODE_FIELD_INVALID", "error", "scope on " + id + " must be text or null.", id);
    if (value.text !== undefined && !isText(value.text))
      add("NODE_FIELD_INVALID", "error", "text on " + id + " must be a string.", id);
    if (value.block_kind !== undefined && !allowedBlockKinds.has(String(value.block_kind)))
      add("NODE_FIELD_INVALID", "error", "Unsupported block_kind on " + id + ".", id);
    if (value.density_type !== undefined && !allowedDensity.has(String(value.density_type)))
      add("DENSITY_TYPE_INVALID", "error", "Unsupported density type on " + id + ".", id);
    const rec = {
      id,
      node: value,
      parentId: parent?.id ?? null,
      order: nodes.length,
      end: nodes.length,
      depth: parent ? parent.depth + 1 : 0
    };
    if (nodeById.has(id))
      add("NODE_ID_DUPLICATE", "error", "Node id " + id + " is duplicated.", id);
    else
      nodeById.set(id, rec);
    nodes.push(rec);
    for (const child of arr(value.children))
      walk(child, rec);
    rec.end = nodes.length - 1;
  };
  walk(input.document, null);
  if (!Array.isArray(input.concepts))
    add("CONCEPTS_INVALID", "error", "The IR must contain a concepts array.");
  for (const raw of arr(input.concepts)) {
    if (!isObj(raw)) {
      add("CONCEPT_INVALID", "error", "Every concept must be an object.");
      continue;
    }
    const id = isText(raw.id) && raw.id.trim() ? raw.id.trim() : "@invalid-concept";
    if (!isText(raw.id) || !raw.id.trim())
      add("CONCEPT_ID_MISSING", "error", "A concept needs a non-empty id.");
    if (!isText(raw.term) || !raw.term.trim())
      add("CONCEPT_TERM_MISSING", "error", "Concept " + id + " needs a canonical term.");
    if (conceptById.has(id)) {
      add("CONCEPT_ID_DUPLICATE", "error", "Concept id " + id + " is duplicated.", undefined, [id]);
      continue;
    }
    if (nodeById.has(id))
      add("ID_COLLISION", "error", "A node and concept share id " + id, id);
    if (raw.defined_at !== undefined && raw.defined_at !== null && !isText(raw.defined_at))
      add("CONCEPT_FIELD_INVALID", "error", "defined_at on " + id + " must be a node id or null.");
    if (raw.banned_aliases !== undefined && !Array.isArray(raw.banned_aliases))
      add("CONCEPT_FIELD_INVALID", "error", "banned_aliases on " + id + " must be an array.");
    if (raw.depends_on !== undefined && !Array.isArray(raw.depends_on))
      add("CONCEPT_FIELD_INVALID", "error", "depends_on on " + id + " must be an array.");
    const c = raw;
    concepts.push(c);
    conceptById.set(id, c);
    conceptUses.set(id, []);
  }
  for (const c of concepts) {
    if (!c.defined_at)
      add("CONCEPT_UNDEFINED", "error", "Concept " + c.term + " has no definition location.", undefined, [c.id]);
    else if (!nodeById.has(c.defined_at))
      add("CONCEPT_DEFINITION_UNKNOWN", "error", "Unknown definition node " + c.defined_at + ".", undefined, [c.id, c.defined_at]);
    for (const id of Array.isArray(c.depends_on) ? c.depends_on : []) {
      const dep = conceptById.get(id);
      if (!dep) {
        add("CONCEPT_DEPENDENCY_UNKNOWN", "error", "Unknown prerequisite " + id + " for " + c.id + ".", undefined, [c.id, id]);
        continue;
      }
      const own = c.defined_at ? nodeById.get(c.defined_at) : undefined, required = dep.defined_at ? nodeById.get(dep.defined_at) : undefined;
      if (own && required && required.order > own.order)
        add("CONCEPT_DEPENDENCY_ORDER", "error", "Prerequisite " + dep.term + " is introduced after " + c.term + ".", own.id, [c.id, id], {
          suggestion: `Introduce "${dep.term}" before "${c.term}", or move the definition earlier.`
        });
    }
  }
  for (const rec of nodes)
    for (const id of Array.isArray(rec.node.concepts_used) ? rec.node.concepts_used : []) {
      const c = conceptById.get(id);
      if (!c) {
        add("CONCEPT_USE_UNKNOWN", "error", "Unknown concept " + id + " is used here.", rec.id, [id]);
        continue;
      }
      conceptUses.get(id).push(rec.id);
      const def = c.defined_at ? nodeById.get(c.defined_at) : undefined;
      if (def && rec.order < def.order)
        add("CONCEPT_USED_BEFORE_DEFINITION", "error", c.term + " is used before its definition.", rec.id, [id, def.id], {
          suggestion: `Define "${c.term}" before node "${rec.id}" or add an explicit forward pointer.`
        });
    }
  const conceptsWithAliases = concepts.filter((c) => Array.isArray(c.banned_aliases) && c.banned_aliases.length > 0);
  if (conceptsWithAliases.length > 0) {
    for (const rec of nodes) {
      const textToCheck = isText(rec.node.text) ? rec.node.text : "";
      const metaToCheck = [
        isText(rec.node.title) ? rec.node.title : "",
        isText(rec.node.mission) ? rec.node.mission : ""
      ].filter(Boolean).join(" ");
      if (!textToCheck && !metaToCheck)
        continue;
      for (const c of conceptsWithAliases) {
        for (const alias of c.banned_aliases ?? []) {
          if (!isText(alias) || !alias.trim())
            continue;
          const textSpans = textToCheck ? findAliasMatches(textToCheck, alias) : [];
          const metaSpans = textSpans.length === 0 && metaToCheck ? findAliasMatches(metaToCheck, alias) : [];
          if (textSpans.length > 0 || metaSpans.length > 0) {
            add("BANNED_ALIAS_USED", "warning", `Banned alias "${alias}" is used instead of canonical term "${c.term}".`, rec.id, [c.id], {
              spans: textSpans.length > 0 ? textSpans : undefined,
              suggestion: `Replace "${alias}" with the canonical term "${c.term}".`,
              why: "Consistent canonical terminology prevents concept drift across chapters.",
              source: "Manuscript IR Terminology Rules"
            });
          }
        }
      }
    }
  }
  const dependedUpon = new Set;
  for (const c of concepts) {
    for (const dep of Array.isArray(c.depends_on) ? c.depends_on : []) {
      dependedUpon.add(dep);
    }
  }
  for (const c of concepts) {
    const uses = conceptUses.get(c.id) ?? [];
    if (c.defined_at && uses.length === 0 && !dependedUpon.has(c.id)) {
      add("CONCEPT_UNUSED", "info", `Concept "${c.term}" is defined at ${c.defined_at} but never referenced elsewhere.`, nodeById.has(c.defined_at) ? c.defined_at : undefined, [c.id], {
        suggestion: `Confirm whether "${c.term}" is needed or record its usages in concepts_used.`
      });
    }
  }
  const colors = new Map, cycles = new Set;
  const visit = (id, stack) => {
    if (colors.get(id) === 2)
      return;
    if (colors.get(id) === 1) {
      const cycle = stack.slice(stack.indexOf(id)).concat(id), key = [...new Set(cycle)].sort().join("|");
      if (!cycles.has(key)) {
        cycles.add(key);
        add("CONCEPT_DEPENDENCY_CYCLE", "error", "Concept dependency cycle: " + cycle.join(" > ") + ".", undefined, cycle);
      }
      return;
    }
    colors.set(id, 1);
    const dependencies = conceptById.get(id)?.depends_on;
    for (const dep of Array.isArray(dependencies) ? dependencies : [])
      if (conceptById.has(dep))
        visit(dep, stack.concat(id));
    colors.set(id, 2);
  };
  concepts.forEach((c) => visit(c.id, []));
  for (const source of nodes)
    for (const edge of arr(source.node.edges_to_siblings)) {
      if (!isObj(edge) || !isText(edge.to_id)) {
        add("SIBLING_EDGE_INVALID", "error", "Sibling edges need a to_id.", source.id);
        continue;
      }
      const target = nodeById.get(edge.to_id);
      if (!target) {
        add("SIBLING_EDGE_TARGET_UNKNOWN", "error", "Missing sibling target " + edge.to_id + ".", source.id, [edge.to_id]);
        continue;
      }
      if (source.parentId !== target.parentId || source.id === target.id)
        add("SIBLING_EDGE_NOT_SIBLING", "error", edge.to_id + " is not a sibling of " + source.id + ".", source.id, [edge.to_id]);
      if (!isText(edge.relation) || !allowedRelations.has(edge.relation))
        add("SIBLING_EDGE_RELATION_INVALID", "error", "Unsupported sibling relation.", source.id, [edge.to_id]);
      if (!isText(edge.anchor) || !edge.anchor.trim())
        add("SIBLING_EDGE_ANCHOR_MISSING", "warning", "Sibling link has no transition anchor.", source.id, [edge.to_id]);
    }
  const promises = new Map, fulfillments = new Map;
  for (const rec of nodes)
    for (const p of arr(rec.node.promises_made)) {
      if (!isObj(p) || !isText(p.id) || !p.id.trim()) {
        add("PROMISE_INVALID", "error", "A promise needs an id and text.", rec.id);
        continue;
      }
      if (promises.has(p.id)) {
        add("PROMISE_ID_DUPLICATE", "error", "Promise id " + p.id + " is duplicated.", rec.id, [p.id]);
        continue;
      }
      promises.set(p.id, { owner: rec, text: isText(p.text) ? p.text : p.id });
      fulfillments.set(p.id, []);
    }
  for (const rec of nodes)
    for (const id of Array.isArray(rec.node.promises_fulfilled) ? rec.node.promises_fulfilled : []) {
      const p = promises.get(id);
      if (!p) {
        add("PROMISE_FULFILLMENT_UNKNOWN", "error", "Unknown promise " + id + " is marked fulfilled.", rec.id, [id]);
        continue;
      }
      fulfillments.get(id).push(rec);
      if (rec.order < p.owner.order)
        add("PROMISE_FULFILLED_BEFORE_MADE", "error", "Promise " + id + " is fulfilled before introduced.", rec.id, [p.owner.id]);
    }
  for (const [id, p] of promises) {
    const at = fulfillments.get(id);
    if (!at.length) {
      add("PROMISE_UNFULFILLED", "warning", "Promise has no recorded fulfillment: " + p.text, p.owner.id, [id], {
        suggestion: `Fulfill promise "${id}" in a downstream node or remove the open commitment.`
      });
      continue;
    }
    if (at.length > 1)
      add("PROMISE_FULFILLED_MULTIPLE", "warning", "Promise " + id + " is fulfilled more than once.", p.owner.id, at.map((x) => x.id));
    if (!at.some((x) => x.order >= p.owner.order && x.order <= p.owner.end) && at.some((x) => x.order > p.owner.end))
      add("PROMISE_CROSSES_SCOPE", "warning", "Promise " + id + " is fulfilled outside its introducing node.", p.owner.id, at.map((x) => x.id));
  }
  let scope = null;
  for (const rec of nodes) {
    const next = isText(rec.node.scope) ? rec.node.scope.trim() : "";
    if (next && scope !== null && next !== scope && !(rec.node.transition ?? "").trim())
      add("SCOPE_JUMP", "warning", "Scope changes to " + next + " without a transition note.", rec.id, [], {
        suggestion: `Add a transition explaining the shift from "${scope}" to "${next}".`
      });
    if (next)
      scope = next;
  }
  const rawConceptLimit = config.max_new_concepts_per_node, limit = typeof rawConceptLimit === "number" && Number.isInteger(rawConceptLimit) && rawConceptLimit > 0 ? rawConceptLimit : 3;
  const rawStreak = config.max_abstract_streak, streakLimit = typeof rawStreak === "number" && Number.isInteger(rawStreak) && rawStreak > 0 ? rawStreak : 2;
  for (const rec of nodes) {
    const count = concepts.filter((c) => c.defined_at === rec.id).length;
    if (count > limit)
      add("CONCEPT_LOAD_HIGH", "warning", count + " concepts are introduced here; limit is " + limit + ".", rec.id, [], {
        suggestion: `Split definitions across paragraphs so no single node introduces more than ${limit} concepts.`
      });
  }
  const descendant = (rec, parent) => {
    let id = rec.parentId;
    while (id) {
      if (id === parent.id)
        return true;
      id = nodeById.get(id)?.parentId ?? null;
    }
    return false;
  };
  for (const section of nodes.filter((x) => x.node.kind === "section")) {
    let streak = 0, reported = false;
    for (const rec of nodes.filter((x) => x.node.kind === "paragraph" && x.order > section.order && x.order <= section.end && descendant(x, section))) {
      if (rec.node.density_type === "abstract" || rec.node.density_type === "derivation") {
        streak++;
        if (streak > streakLimit && !reported) {
          add("ABSTRACT_STREAK", "warning", "More than " + streakLimit + " abstract or derivation paragraphs occur without an example.", rec.id, [], {
            suggestion: "Insert a worked example, numerical case, or concrete illustration to break the abstract streak."
          });
          reported = true;
        }
      } else {
        streak = 0;
        reported = false;
      }
    }
  }
  let prose = null;
  if (resolvedProfile !== "off") {
    const textBlocks = nodes.filter((rec) => isText(rec.node.text) && rec.node.text.trim().length > 0).map((rec) => ({
      nodeId: rec.id,
      kind: rec.node.block_kind && allowedBlockKinds.has(rec.node.block_kind) ? rec.node.block_kind : "paragraph",
      text: rec.node.text.trim(),
      lineStart: rec.node.line_start,
      lineEnd: rec.node.line_end
    }));
    if (textBlocks.length > 0) {
      prose = analyzeNodeBlocks(textBlocks, resolvedProfile);
      for (const issue of prose.issues) {
        add(PROSE_CODE_MAP[issue.kind], mapProseSeverity(issue.severity), `${issue.title} — ${issue.detail}`, issue.nodeId, [], {
          layer: "prose",
          confidence: issue.confidence,
          suggestion: issue.suggestion,
          why: issue.why,
          source: issue.source,
          spans: issue.spans,
          prose_kind: issue.kind
        });
      }
    }
  }
  return {
    findings,
    nodes,
    nodeById,
    concepts,
    conceptById,
    conceptUses,
    prose,
    proseProfile: resolvedProfile
  };
}
function findImpact(a, targetId, kind) {
  const seed = kind === "concept" ? undefined : a.nodeById.get(targetId), concept = kind === "node" ? undefined : a.conceptById.get(targetId);
  if (!seed && !concept)
    return [];
  const reasons = new Map, nodeQ = seed ? [seed.id] : [], conceptQ = concept ? [concept.id] : [], doneN = new Set, doneC = new Set;
  const addNode = (id, why) => {
    if (seed?.id === id)
      return;
    const set = reasons.get(id) ?? new Set;
    set.add(why);
    reasons.set(id, set);
    if (!nodeQ.includes(id))
      nodeQ.push(id);
  };
  while (nodeQ.length || conceptQ.length) {
    while (nodeQ.length) {
      const id = nodeQ.shift();
      if (doneN.has(id))
        continue;
      doneN.add(id);
      const rec = a.nodeById.get(id);
      if (!rec)
        continue;
      if (seed?.id === id) {
        for (const nested of a.nodes)
          if (nested.order > rec.order && nested.order <= rec.end) {
            let p = nested.parentId, inside = false;
            while (p) {
              if (p === rec.id) {
                inside = true;
                break;
              }
              p = a.nodeById.get(p)?.parentId ?? null;
            }
            if (inside)
              addNode(nested.id, "nested under changed node " + id);
          }
      }
      for (const edge of Array.isArray(rec.node.edges_to_siblings) ? rec.node.edges_to_siblings : [])
        if (a.nodeById.has(edge.to_id))
          addNode(edge.to_id, "follows " + id + " (" + edge.relation + ")");
      for (const c of a.concepts)
        if (c.defined_at === id && !conceptQ.includes(c.id))
          conceptQ.push(c.id);
    }
    while (conceptQ.length) {
      const id = conceptQ.shift();
      if (doneC.has(id))
        continue;
      doneC.add(id);
      const c = a.conceptById.get(id);
      if (!c)
        continue;
      for (const dependent of a.concepts)
        if (Array.isArray(dependent.depends_on) && dependent.depends_on.includes(id) && !conceptQ.includes(dependent.id))
          conceptQ.push(dependent.id);
      for (const usedAt of a.conceptUses.get(id) ?? [])
        addNode(usedAt, "uses concept " + c.term);
    }
  }
  return a.nodes.filter((n) => reasons.has(n.id)).map((n) => ({ node_id: n.id, reasons: [...reasons.get(n.id)] }));
}
function countBySeverity(items) {
  return items.reduce((a, x) => {
    a[x.severity]++;
    return a;
  }, { error: 0, warning: 0, info: 0 });
}
function countByLayer(items) {
  return items.reduce((a, x) => {
    a[x.layer]++;
    return a;
  }, { structure: 0, prose: 0 });
}
function createUnifiedReport(ir, result, source) {
  const sev = countBySeverity(result.findings);
  const layer = countByLayer(result.findings);
  return {
    checks: checksFor(result),
    tool: "manuscript-ir-linter",
    schema_version: REPORT_SCHEMA_VERSION,
    source,
    generated_at: new Date().toISOString(),
    ir_version: ir.ir_version,
    prose_profile: result.proseProfile,
    summary: {
      nodes: result.nodes.length,
      concepts: result.concepts.length,
      errors: sev.error,
      warnings: sev.warning,
      info: sev.info,
      structure_findings: layer.structure,
      prose_findings: layer.prose,
      prose_score: result.prose ? result.prose.score : null
    },
    findings: result.findings,
    prose: result.prose
  };
}

// node_modules/@noble/hashes/esm/utils.js
/*! noble-hashes - MIT License (c) 2022 Paul Miller (paulmillr.com) */
function isBytes(a) {
  return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array";
}
function abytes(b, ...lengths) {
  if (!isBytes(b))
    throw new Error("Uint8Array expected");
  if (lengths.length > 0 && !lengths.includes(b.length))
    throw new Error("Uint8Array expected of length " + lengths + ", got length=" + b.length);
}
function aexists(instance, checkFinished = true) {
  if (instance.destroyed)
    throw new Error("Hash instance has been destroyed");
  if (checkFinished && instance.finished)
    throw new Error("Hash#digest() has already been called");
}
function aoutput(out, instance) {
  abytes(out);
  const min = instance.outputLen;
  if (out.length < min) {
    throw new Error("digestInto() expects output buffer of length at least " + min);
  }
}
function clean(...arrays) {
  for (let i = 0;i < arrays.length; i++) {
    arrays[i].fill(0);
  }
}
function createView(arr2) {
  return new DataView(arr2.buffer, arr2.byteOffset, arr2.byteLength);
}
function rotr(word, shift) {
  return word << 32 - shift | word >>> shift;
}
var hasHexBuiltin = /* @__PURE__ */ (() => typeof Uint8Array.from([]).toHex === "function" && typeof Uint8Array.fromHex === "function")();
var hexes = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
function bytesToHex(bytes) {
  abytes(bytes);
  if (hasHexBuiltin)
    return bytes.toHex();
  let hex = "";
  for (let i = 0;i < bytes.length; i++) {
    hex += hexes[bytes[i]];
  }
  return hex;
}
function utf8ToBytes(str) {
  if (typeof str !== "string")
    throw new Error("string expected");
  return new Uint8Array(new TextEncoder().encode(str));
}
function toBytes(data) {
  if (typeof data === "string")
    data = utf8ToBytes(data);
  abytes(data);
  return data;
}
class Hash {
}
function createHasher(hashCons) {
  const hashC = (msg) => hashCons().update(toBytes(msg)).digest();
  const tmp = hashCons();
  hashC.outputLen = tmp.outputLen;
  hashC.blockLen = tmp.blockLen;
  hashC.create = () => hashCons();
  return hashC;
}

// node_modules/@noble/hashes/esm/_md.js
function setBigUint64(view, byteOffset, value, isLE) {
  if (typeof view.setBigUint64 === "function")
    return view.setBigUint64(byteOffset, value, isLE);
  const _32n = BigInt(32);
  const _u32_max = BigInt(4294967295);
  const wh = Number(value >> _32n & _u32_max);
  const wl = Number(value & _u32_max);
  const h = isLE ? 4 : 0;
  const l = isLE ? 0 : 4;
  view.setUint32(byteOffset + h, wh, isLE);
  view.setUint32(byteOffset + l, wl, isLE);
}
function Chi(a, b, c) {
  return a & b ^ ~a & c;
}
function Maj(a, b, c) {
  return a & b ^ a & c ^ b & c;
}

class HashMD extends Hash {
  constructor(blockLen, outputLen, padOffset, isLE) {
    super();
    this.finished = false;
    this.length = 0;
    this.pos = 0;
    this.destroyed = false;
    this.blockLen = blockLen;
    this.outputLen = outputLen;
    this.padOffset = padOffset;
    this.isLE = isLE;
    this.buffer = new Uint8Array(blockLen);
    this.view = createView(this.buffer);
  }
  update(data) {
    aexists(this);
    data = toBytes(data);
    abytes(data);
    const { view, buffer, blockLen } = this;
    const len = data.length;
    for (let pos = 0;pos < len; ) {
      const take = Math.min(blockLen - this.pos, len - pos);
      if (take === blockLen) {
        const dataView = createView(data);
        for (;blockLen <= len - pos; pos += blockLen)
          this.process(dataView, pos);
        continue;
      }
      buffer.set(data.subarray(pos, pos + take), this.pos);
      this.pos += take;
      pos += take;
      if (this.pos === blockLen) {
        this.process(view, 0);
        this.pos = 0;
      }
    }
    this.length += data.length;
    this.roundClean();
    return this;
  }
  digestInto(out) {
    aexists(this);
    aoutput(out, this);
    this.finished = true;
    const { buffer, view, blockLen, isLE } = this;
    let { pos } = this;
    buffer[pos++] = 128;
    clean(this.buffer.subarray(pos));
    if (this.padOffset > blockLen - pos) {
      this.process(view, 0);
      pos = 0;
    }
    for (let i = pos;i < blockLen; i++)
      buffer[i] = 0;
    setBigUint64(view, blockLen - 8, BigInt(this.length * 8), isLE);
    this.process(view, 0);
    const oview = createView(out);
    const len = this.outputLen;
    if (len % 4)
      throw new Error("_sha2: outputLen should be aligned to 32bit");
    const outLen = len / 4;
    const state = this.get();
    if (outLen > state.length)
      throw new Error("_sha2: outputLen bigger than state");
    for (let i = 0;i < outLen; i++)
      oview.setUint32(4 * i, state[i], isLE);
  }
  digest() {
    const { buffer, outputLen } = this;
    this.digestInto(buffer);
    const res = buffer.slice(0, outputLen);
    this.destroy();
    return res;
  }
  _cloneInto(to) {
    to || (to = new this.constructor);
    to.set(...this.get());
    const { blockLen, buffer, length, finished, destroyed, pos } = this;
    to.destroyed = destroyed;
    to.finished = finished;
    to.length = length;
    to.pos = pos;
    if (length % blockLen)
      to.buffer.set(buffer);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
}
var SHA256_IV = /* @__PURE__ */ Uint32Array.from([
  1779033703,
  3144134277,
  1013904242,
  2773480762,
  1359893119,
  2600822924,
  528734635,
  1541459225
]);

// node_modules/@noble/hashes/esm/sha2.js
var SHA256_K = /* @__PURE__ */ Uint32Array.from([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);
var SHA256_W = /* @__PURE__ */ new Uint32Array(64);

class SHA256 extends HashMD {
  constructor(outputLen = 32) {
    super(64, outputLen, 8, false);
    this.A = SHA256_IV[0] | 0;
    this.B = SHA256_IV[1] | 0;
    this.C = SHA256_IV[2] | 0;
    this.D = SHA256_IV[3] | 0;
    this.E = SHA256_IV[4] | 0;
    this.F = SHA256_IV[5] | 0;
    this.G = SHA256_IV[6] | 0;
    this.H = SHA256_IV[7] | 0;
  }
  get() {
    const { A, B, C, D, E, F, G, H } = this;
    return [A, B, C, D, E, F, G, H];
  }
  set(A, B, C, D, E, F, G, H) {
    this.A = A | 0;
    this.B = B | 0;
    this.C = C | 0;
    this.D = D | 0;
    this.E = E | 0;
    this.F = F | 0;
    this.G = G | 0;
    this.H = H | 0;
  }
  process(view, offset) {
    for (let i = 0;i < 16; i++, offset += 4)
      SHA256_W[i] = view.getUint32(offset, false);
    for (let i = 16;i < 64; i++) {
      const W15 = SHA256_W[i - 15];
      const W2 = SHA256_W[i - 2];
      const s0 = rotr(W15, 7) ^ rotr(W15, 18) ^ W15 >>> 3;
      const s1 = rotr(W2, 17) ^ rotr(W2, 19) ^ W2 >>> 10;
      SHA256_W[i] = s1 + SHA256_W[i - 7] + s0 + SHA256_W[i - 16] | 0;
    }
    let { A, B, C, D, E, F, G, H } = this;
    for (let i = 0;i < 64; i++) {
      const sigma1 = rotr(E, 6) ^ rotr(E, 11) ^ rotr(E, 25);
      const T1 = H + sigma1 + Chi(E, F, G) + SHA256_K[i] + SHA256_W[i] | 0;
      const sigma0 = rotr(A, 2) ^ rotr(A, 13) ^ rotr(A, 22);
      const T2 = sigma0 + Maj(A, B, C) | 0;
      H = G;
      G = F;
      F = E;
      E = D + T1 | 0;
      D = C;
      C = B;
      B = A;
      A = T1 + T2 | 0;
    }
    A = A + this.A | 0;
    B = B + this.B | 0;
    C = C + this.C | 0;
    D = D + this.D | 0;
    E = E + this.E | 0;
    F = F + this.F | 0;
    G = G + this.G | 0;
    H = H + this.H | 0;
    this.set(A, B, C, D, E, F, G, H);
  }
  roundClean() {
    clean(SHA256_W);
  }
  destroy() {
    this.set(0, 0, 0, 0, 0, 0, 0, 0);
    clean(this.buffer);
  }
}
var sha256 = /* @__PURE__ */ createHasher(() => new SHA256);

// node_modules/@noble/hashes/esm/sha256.js
var sha2562 = sha256;
// src/binding.ts
var digest = (text) => bytesToHex(sha2562(text));
function isBinding(value) {
  if (!value || typeof value !== "object")
    return false;
  const b = value;
  const hash = (x) => typeof x === "string" && /^[a-f0-9]{64}$/.test(x);
  return hash(b.source_sha256) && (b.exemplar_sha256 === undefined || hash(b.exemplar_sha256)) && typeof b.engine_version === "string" && !!b.engine_version.trim() && (b.section === undefined || typeof b.section === "string");
}
function sourceStatus(audit, target, exemplar) {
  const b = audit.binding;
  if (!b)
    return "UNVERIFIED";
  if (target !== undefined && digest(target) !== b.source_sha256)
    return "STALE";
  if (b.exemplar_sha256 && exemplar !== undefined && digest(exemplar) !== b.exemplar_sha256)
    return "STALE";
  if (target === undefined || audit.mode === "adapt" && !b.exemplar_sha256 || b.exemplar_sha256 && exemplar === undefined)
    return "UNVERIFIED";
  return "MATCH";
}

// src/discourse.ts
var DISCOURSE_ORDER = [
  "motivation",
  "mechanism",
  "procedure",
  "evidence",
  "interpretation",
  "comparison",
  "caveat",
  "unknown"
];
var DISCOURSE_SPECS = {
  unknown: {
    role: "unknown",
    labelZh: "未识别",
    shortZh: "未知",
    labelEn: "Unknown",
    shortEn: "Unknown",
    descZh: "未命中角色规则",
    descEn: "No role rule matched"
  },
  motivation: {
    role: "motivation",
    labelZh: "动机与目标",
    labelEn: "Motivation & Goal",
    shortZh: "动机",
    shortEn: "Goal",
    descZh: "提出背景问题、痛点挑战或本节要完成的目标",
    descEn: "Poses the problem, motivation, challenge, or section objective"
  },
  mechanism: {
    role: "mechanism",
    labelZh: "定义与机制",
    labelEn: "Definition & Mechanism",
    shortZh: "机制",
    shortEn: "Mech",
    descZh: "界定核心概念、分类体系、架构或原理公式",
    descEn: "Defines concepts, taxonomies, architectures, or formal mechanisms"
  },
  procedure: {
    role: "procedure",
    labelZh: "步骤与操作",
    labelEn: "Procedure & Code",
    shortZh: "步骤",
    shortEn: "Step",
    descZh: "给出可执行命令、配置步骤、API 调用或操作流程",
    descEn: "Provides executable commands, setup steps, code calls, or derivations"
  },
  evidence: {
    role: "evidence",
    labelZh: "例证与实测",
    labelEn: "Example & Evidence",
    shortZh: "例证",
    shortEn: "Ex",
    descZh: "具体数值示例、真实输出、实验数据、案例或图示",
    descEn: "Concrete worked examples, real outputs, measurements, or figures"
  },
  interpretation: {
    role: "interpretation",
    labelZh: "解读与推演",
    labelEn: "Interpretation & Bridge",
    shortZh: "解读",
    shortEn: "Why",
    descZh: "解释字段/数值含义、推理机制或承上启下的逻辑桥接",
    descEn: "Explains what fields/results mean, causal links, or transitions"
  },
  comparison: {
    role: "comparison",
    labelZh: "对比与权衡",
    labelEn: "Comparison & Trade-off",
    shortZh: "对比",
    shortEn: "Cmp",
    descZh: "对比不同方法、模式、基线或参数梯度带来的权衡",
    descEn: "Contrasts methods, modes, baselines, or parameter trade-offs"
  },
  caveat: {
    role: "caveat",
    labelZh: "边界与局限",
    labelEn: "Caveat & Boundary",
    shortZh: "边界",
    shortEn: "Limit",
    descZh: "显式说明适用前提、失效场景与防误读提醒",
    descEn: "Explicitly bounds scope, failure modes, and non-claims"
  }
};
var SENTENCE_RULES = [
  {
    role: "motivation",
    weight: 5,
    re: /^(?:本节|本章|下文|本小节|In this section|This chapter|In this chapter)\s*.*(?:为例|演示|介绍|围绕|聚焦|展开|说明|overview|walk through|focuses on|demonstrate)/i
  },
  {
    role: "caveat",
    weight: 4.4,
    re: /(?:并不能代替|不能代替|不能据此判断|不能只凭|不能仅凭|不可将.*视为|应以实际运行结果为准|不等于无条件|并不意味着|并不保证|无法证明|并非替代|仅支持|仅反映|需要另行管理|不要据此|局限在于|不适用于|cannot replace|not proof|does not guarantee|does not prove|only supports|must not be read as|limitation|caveat)/i
  },
  {
    role: "caveat",
    weight: 2.6,
    re: /(?:需要注意的是|需要强调的是|需要指出的是|然而|不过|但是|局限|前提是|易受.*影响|容易.*失效|存在.*风险|风险在于|误报风险|退化|过强.*可能损害|however,|whereas|note that|provided that|fails when)/i
  },
  {
    role: "evidence",
    weight: 3.9,
    re: /(?:以下是一次|以下展示|输出示例|摘要示例|终端输出|返回如下|结果如下|如下图所示|如表所示|以配套的.*(?:预设回放|样例|案例|数据)为例|在一个.*简化示例中|假设模型续写|假设攻击者|例如[，,]|比如[，,]|如\s*\[ref:fig:|图示|预设回放为例|for example|in a \d+-token|suppose a model|worked example|benchmark shows|in our \d+-prompt)/i
  },
  {
    role: "evidence",
    weight: 2.5,
    re: /(?:\d+(?:\.\d+)?\s*(?:%|比特|次|个有效|词元|港元|请求|样本)|z\s*=\s*\d|score_value|z_score|p\s*[≈=]\s*\d|0\.\d+[、,]\s*0\.\d+)/i
  },
  {
    role: "comparison",
    weight: 3.6,
    re: /(?:相比之下|与.*相比|与.*不同|两种模式|两种功能|两种调用方式|分别对比|比较.*变化|依次将.*设为|固定.*比较|权衡|相互制约|对照|基线回答.*缓解后|whereas|in contrast|compared with|trade-off|baseline vs)/i
  },
  {
    role: "comparison",
    weight: 2.3,
    re: /(?:前者.*后者|一方面.*另一方面|区分.*与|优于|高于.*阈值|低于.*阈值|不同.*方法|on the other hand|outperforms|versus)/i
  },
  {
    role: "procedure",
    weight: 4.5,
    re: /(?:运行以下命令|执行以下命令|输入「[^」]+」|选择.*并将.*设为|点击.*按钮|启动.*界面|使用\s*--[a-z]+|在\s*[\w.-]+\.jsonl\s*上确定阈值|克隆|安装依赖|激活环境|保存为|填写到|输入.*并发送|在参数区|从命令行|在\s*Python\s*中|调用.*接口|可通过.*指定|运行.*命令|配置文件|启动.*服务|run the following|install|click|select|set .* to|invoke|pass --)/i
  },
  {
    role: "procedure",
    weight: 2.2,
    re: /(?:首先|随后|接着|最后|第一步|第二步|先.*再.*最后|完成后|安装完成后|获得.*后|配置就绪后|执行.*后|需要\s*Python\s*3\.|first,|next,|then,|finally,|after installing)/i
  },
  {
    role: "interpretation",
    weight: 4.1,
    re: /(?:其中(?:\s|[，,])|字段.*(?:表示|记录|对应)|(?:score|risk|z_score|p_value)\s*为|表示.*的|对应\s*\[ref:eq:|对应前文|被修正为|与上下文.*一致|说明.*|这说明|可以看出|由此可以|表明|这意味着|这揭示了|由此可见|因此[，,]|正因如此|从而|据此|换言之|也就是说|之所以|其原因在于|where |this means|this indicates|therefore|consequently|thus,|corresponds to)/i
  },
  {
    role: "interpretation",
    weight: 2.2,
    re: /(?:有助于判断|使读者能够|便于.*查看|反映了|归因于|体现了|解释了|该分数|得分.*反映|预设回放展示|helps verify|explains why|reveals that)/i
  },
  {
    role: "motivation",
    weight: 3.5,
    re: /(?:旨在|为了观察|为了缓解|为了系统理解|为了验证|面临.*困境|存在两个痛点|核心目标|需要结合.*才能|aims to|to address|to observe|motivates)/i
  },
  {
    role: "motivation",
    weight: 2.1,
    re: /(?:问题|挑战|需求|痛点|滥用|困难|难以|至关重要|必然选择|motivation|challenge|problem|hard to)/i
  },
  {
    role: "mechanism",
    weight: 3.4,
    re: /(?:划分为|分为.*类|涵盖|包括.*方法|工具包.*提供|核心思想|核心组成|工作流程分为|定义为|由.*组成|通过在.*嵌入|基于.*阶段|原理见|对应\s*\[ref:sec:|支持.*水印|支持.*擦除|consists of|is defined as|categorized into|supports .* methods|mechanism)/i
  },
  {
    role: "mechanism",
    weight: 1.9,
    re: /(?:算法|模型|词表|密钥|分布|概率|重加权|统计量|架构|框架|接口|参数|detector|watermark|algorithm|distribution|framework)/i
  }
];
function classifySentenceRole(sentence, prevRole) {
  const text = sentence.trim();
  const matches = new Map;
  const scores = {
    motivation: 0,
    mechanism: 0,
    procedure: 0,
    evidence: 0,
    interpretation: 0,
    comparison: 0,
    unknown: 0,
    caveat: 0
  };
  for (const rule of SENTENCE_RULES) {
    const hit = text.match(rule.re);
    if (hit) {
      if (!matches.has(rule.role))
        matches.set(rule.role, hit[0]);
      scores[rule.role] += rule.weight;
    }
  }
  let bestRole = prevRole ?? "mechanism";
  let bestScore = -1;
  const tieOrder = [
    "caveat",
    "evidence",
    "comparison",
    "procedure",
    "interpretation",
    "motivation",
    "mechanism"
  ];
  for (const role of tieOrder) {
    if (scores[role] > bestScore && scores[role] > 0) {
      bestScore = scores[role];
      bestRole = role;
    }
  }
  if (bestScore <= 0)
    return { text, role: "unknown", score: 0, source: "rule", reason: "no match" };
  return {
    text,
    role: bestRole,
    score: Number(bestScore.toFixed(2)),
    source: "rule",
    reason: matches.get(bestRole)
  };
}
function classifyParagraphSentences(text, kind, isOutputBlock = false) {
  if (kind === "figure") {
    return {
      sentences: [{ text, role: "evidence", score: 5, source: "rule", reason: "figure" }],
      primaryRole: "evidence",
      secondaryRole: null
    };
  }
  if (kind === "code") {
    const role = isOutputBlock ? "evidence" : "procedure";
    return {
      sentences: [{ text, role, score: 5, source: "rule", reason: isOutputBlock ? "output" : "code" }],
      primaryRole: role,
      secondaryRole: null
    };
  }
  const rawSentences = splitSentences(text);
  const sentences = [];
  let prev;
  for (const s of rawSentences) {
    const c = classifySentenceRole(s, prev);
    if (c.text) {
      sentences.push(c);
      prev = c.role;
    }
  }
  if (sentences.length === 0) {
    return {
      sentences: [{ text, role: "unknown", score: 0, source: "rule", reason: "no match" }],
      primaryRole: "unknown",
      secondaryRole: null
    };
  }
  const totals = new Map;
  for (const s of sentences) {
    const w = s.score * Math.max(1, Math.sqrt(s.text.length / 20));
    totals.set(s.role, (totals.get(s.role) ?? 0) + w);
  }
  const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  const primaryRole = ranked[0][0];
  const secondaryRole = ranked.length > 1 && ranked[1][1] >= ranked[0][1] * 0.45 ? ranked[1][0] : null;
  return { sentences, primaryRole, secondaryRole };
}
function computeDiscourseDistribution(blocks) {
  const counts = {
    motivation: 0,
    mechanism: 0,
    procedure: 0,
    evidence: 0,
    interpretation: 0,
    comparison: 0,
    unknown: 0,
    caveat: 0
  };
  let total = 0;
  for (const b of blocks) {
    for (const s of b.sentences) {
      counts[s.role] += 1;
      total += 1;
    }
  }
  const ratios = {};
  for (const role of DISCOURSE_ORDER) {
    ratios[role] = total > 0 ? Number((counts[role] / total).toFixed(3)) : 0;
  }
  return { counts, ratios, total_units: total };
}
function computeLogicChainMetrics(blocks) {
  let codeProcs = 0;
  let codeBacked = 0;
  let evidenceBlocks = 0;
  let evidenceInterpreted = 0;
  let caveatUnits = 0;
  let comparisonUnits = 0;
  let groundingUnits = 0;
  let totalUnits = 0;
  for (let i = 0;i < blocks.length; i += 1) {
    const b = blocks[i];
    for (const s of b.sentences) {
      totalUnits += 1;
      if (s.role === "caveat")
        caveatUnits += 1;
      if (s.role === "comparison")
        comparisonUnits += 1;
      if (s.role === "evidence" || s.role === "procedure")
        groundingUnits += 1;
    }
    if (b.kind === "code" && b.primary_role === "procedure") {
      codeProcs += 1;
      const window2 = blocks.slice(i + 1, i + 3);
      if (window2.some((w) => w.primary_role === "evidence" || w.primary_role === "interpretation" || w.sentences.some((s) => s.role === "evidence" || s.role === "interpretation"))) {
        codeBacked += 1;
      }
    }
    if (b.primary_role === "evidence") {
      evidenceBlocks += 1;
      const hasSameOrNextInterp = b.sentences.some((s) => s.role === "interpretation" || s.role === "caveat") || blocks.slice(i + 1, i + 3).some((w) => w.primary_role === "interpretation" || w.primary_role === "caveat" || w.sentences.some((s) => s.role === "interpretation" || s.role === "caveat"));
      if (hasSameOrNextInterp)
        evidenceInterpreted += 1;
    }
  }
  return {
    code_to_evidence_rate: codeProcs > 0 ? Number((codeBacked / codeProcs).toFixed(2)) : null,
    evidence_to_interpretation_rate: evidenceBlocks > 0 ? Number((evidenceInterpreted / evidenceBlocks).toFixed(2)) : null,
    caveat_units: caveatUnits,
    comparison_units: comparisonUnits,
    grounding_ratio: totalUnits > 0 ? Number((groundingUnits / totalUnits).toFixed(2)) : 0
  };
}

// src/latex.ts
function looksLikeLatex(text) {
  return /\\(?:chapter|section|subsection|subsubsection|mypara|begin\{lstlisting\}|begin\{figure\}|begin\{equation\})/.test(text);
}
function cleanLatexInline(raw) {
  return raw.replace(/%[^\n]*/g, "").replace(/\\label\{[^}]*\}/g, "").replace(/\\chapterauthor\{[^}]*\}/g, "").replace(/\\zzk\{[^}]*\}/g, "").replace(/\\newpage/g, "").replace(/\\(?:textbf|emph|textit|texttt|underline)\{([^}]*)\}/g, "$1").replace(/\\footnote\{\\url\{([^}]*)\}\}/g, " ($1)").replace(/\\footnote\{([^}]*)\}/g, " ($1)").replace(/\\url\{([^}]*)\}/g, "$1").replace(/\\autoref\{([^}]*)\}/g, "[ref:$1]").replace(/\\ref\{([^}]*)\}/g, "[ref:$1]").replace(/\\cite\{([^}]*)\}/g, "[$1]").replace(/``/g, "「").replace(/''/g, "」").replace(/~/g, " ").replace(/\\_/g, "_").replace(/\\%/g, "%").replace(/[ \t]+/g, " ").trim();
}
function inspectLatexSignals(text) {
  const figures = (text.match(/\\begin\{figure\}/g) ?? []).length;
  const codeBlocks = (text.match(/\\begin\{lstlisting\}/g) ?? []).length;
  const equations = (text.match(/\\begin\{equation\}/g) ?? []).length + (text.match(/\$\$[\s\S]*?\$\$/g) ?? []).length;
  const crossRefs = [...text.matchAll(/\\(?:auto)?ref\{([^}]+)\}/g)].map((m) => m[1]);
  const citations = [...text.matchAll(/\\cite\{([^}]+)\}/g)].map((m) => m[1]);
  const footnotes = (text.match(/\\footnote\{/g) ?? []).length;
  const urls = (text.match(/https?:\/\/[^\s})]+/g) ?? []).length;
  return {
    figures,
    codeBlocks,
    equations,
    crossRefs,
    citations,
    footnotes,
    urls
  };
}
function extractLatexSection(source, sectionTitle) {
  const lines = source.replace(/\r\n?/g, `
`).split(`
`);
  let start = -1;
  for (let i = 0;i < lines.length; i += 1) {
    const m = lines[i].match(/^\s*\\section\{([^}]+)\}/);
    if (m && m[1].includes(sectionTitle)) {
      start = i;
      break;
    }
  }
  if (start === -1)
    return null;
  let end = lines.length;
  for (let i = start + 1;i < lines.length; i += 1) {
    if (/^\s*\\(?:section|chapter)\{/.test(lines[i]) || /^\s*\\printbibliography/.test(lines[i]) || /^\s*\\end\{refsection\}/.test(lines[i])) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join(`
`).trim();
}
function slug(text, fallback) {
  const ascii = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24);
  return ascii || fallback;
}
function inferLatexDensity(text, kind) {
  if (kind === "code")
    return "example";
  if (/(?:例如|比如|示例|如下|假设|案例|图|演示|for example|suppose)/i.test(text))
    return "example";
  if (/(?:\\begin\{equation\}|\$[^$]+\$|公式|推导|证明|阈值|统计量|概率|方程)/i.test(text))
    return "derivation";
  if (/(?:总结|总体而言|综上|小结|总览|summary|in conclusion)/i.test(text))
    return "summary";
  if (/(?:下面|下文|接下来|本节首先|下面依次|next,|below)/i.test(text) && text.length < 150)
    return "transition";
  return "abstract";
}
function deriveTitle(text, prefix, idx) {
  const first = text.split(/[。！？!?\n]/)[0]?.trim() || "";
  if (!first)
    return `${prefix} ${idx}`;
  return first.length > 32 ? first.slice(0, 31) + "…" : first;
}
function latexToIR(rawLatex, options = {}) {
  const source = options.sectionFilter ? extractLatexSection(rawLatex, options.sectionFilter) ?? rawLatex : rawLatex;
  const lines = source.replace(/\r\n?/g, `
`).split(`
`);
  const usedIds = new Set(["book"]);
  const uniqueId = (base) => {
    let id = base;
    let n = 2;
    while (usedIds.has(id))
      id = `${base}-${n++}`;
    usedIds.add(id);
    return id;
  };
  let bookTitle = options.title?.trim() || "LaTeX Manuscript";
  const chapters = [];
  let currentChapter = null;
  let currentSection = null;
  let chIdx = 0;
  let secIdx = 0;
  let pIdx = 0;
  let activeMypara = "";
  const ensureChapter = (title) => {
    if (!currentChapter) {
      chIdx += 1;
      const t = title || `Section ${chIdx}`;
      currentChapter = {
        id: uniqueId(`ch-${chIdx}-${slug(t, "sec")}`),
        kind: "chapter",
        title: t,
        children: []
      };
      chapters.push(currentChapter);
      currentSection = null;
    }
    return currentChapter;
  };
  const ensureSection = (title) => {
    const ch = ensureChapter();
    if (!currentSection) {
      secIdx += 1;
      const t = title || `${ch.title} · 导语`;
      currentSection = {
        id: uniqueId(`sec-${chIdx}-${secIdx}-${slug(t, "sub")}`),
        kind: "section",
        title: t,
        children: []
      };
      ch.children.push(currentSection);
    }
    return currentSection;
  };
  let pendingPara = [];
  let pendingStart = 1;
  let inCode = false;
  let codeLines = [];
  let codeStart = 1;
  let inFigure = false;
  let figureCaption = "";
  let figureStart = 1;
  let inEquation = false;
  let eqLines = [];
  const flushParagraph = (endLine) => {
    if (!pendingPara.length)
      return;
    const raw = pendingPara.join(`
`).trim();
    pendingPara = [];
    const cleaned = cleanLatexInline(raw);
    if (!cleaned)
      return;
    const sec = ensureSection();
    pIdx += 1;
    const title = activeMypara ? `${activeMypara}：${deriveTitle(cleaned, "段落", pIdx)}` : deriveTitle(cleaned, "段落", pIdx);
    activeMypara = "";
    sec.children.push({
      id: uniqueId(`p-${pIdx}`),
      kind: "paragraph",
      title: title.length > 42 ? title.slice(0, 41) + "…" : title,
      text: cleaned,
      block_kind: "paragraph",
      line_start: pendingStart,
      line_end: endLine,
      density_type: inferLatexDensity(raw, "paragraph")
    });
  };
  for (let i = 0;i < lines.length; i += 1) {
    const line = lines[i];
    const lineNo = i + 1;
    const trimmed = line.trim();
    if (inCode) {
      if (/^\\end\{lstlisting\}/.test(trimmed)) {
        const codeText = codeLines.join(`
`).trim();
        inCode = false;
        codeLines = [];
        if (codeText) {
          const sec = ensureSection();
          pIdx += 1;
          const firstCodeLine = codeText.split(`
`)[0]?.trim() || "Code";
          sec.children.push({
            id: uniqueId(`p-code-${pIdx}`),
            kind: "paragraph",
            title: activeMypara || `代码 · ${firstCodeLine.slice(0, 26)}${firstCodeLine.length > 26 ? "…" : ""}`,
            text: "```\n" + codeText + "\n```",
            block_kind: "code",
            line_start: codeStart,
            line_end: lineNo,
            density_type: "example"
          });
          activeMypara = "";
        }
      } else {
        codeLines.push(line);
      }
      continue;
    }
    if (inFigure) {
      const cap = trimmed.match(/\\caption\{([^}]+)\}/);
      if (cap)
        figureCaption = cleanLatexInline(cap[1]);
      if (/^\\end\{figure\}/.test(trimmed)) {
        inFigure = false;
        const sec = ensureSection();
        pIdx += 1;
        sec.children.push({
          id: uniqueId(`p-fig-${pIdx}`),
          kind: "paragraph",
          title: `图示 · ${figureCaption || `Figure ${pIdx}`}`,
          text: `[图示] ${figureCaption || "Figure"}`,
          block_kind: "quote",
          line_start: figureStart,
          line_end: lineNo,
          density_type: "example"
        });
        figureCaption = "";
      }
      continue;
    }
    if (inEquation) {
      eqLines.push(trimmed);
      if (/^\\end\{equation\}/.test(trimmed)) {
        inEquation = false;
        pendingPara.push(eqLines.join(" "));
        eqLines = [];
      }
      continue;
    }
    if (/^\\begin\{lstlisting\}/.test(trimmed)) {
      flushParagraph(lineNo - 1);
      inCode = true;
      codeStart = lineNo;
      codeLines = [];
      continue;
    }
    if (/^\\begin\{figure\}/.test(trimmed)) {
      flushParagraph(lineNo - 1);
      inFigure = true;
      figureStart = lineNo;
      figureCaption = "";
      continue;
    }
    if (/^\\begin\{equation\}/.test(trimmed)) {
      inEquation = true;
      eqLines = [trimmed];
      continue;
    }
    if (!trimmed || trimmed.startsWith("%") || /^\\(?:label|newpage|printbibliography|begin\{refsection\}|end\{refsection\}|begingroup|endgroup|setlength|chapterauthor|zzk)/.test(trimmed)) {
      if (!trimmed)
        flushParagraph(lineNo - 1);
      continue;
    }
    const chMatch = trimmed.match(/^\\chapter\{([^}]+)\}/);
    if (chMatch) {
      flushParagraph(lineNo - 1);
      bookTitle = cleanLatexInline(chMatch[1]) || bookTitle;
      continue;
    }
    const secMatch = trimmed.match(/^\\section\{([^}]+)\}/);
    if (secMatch) {
      flushParagraph(lineNo - 1);
      const secTitle = cleanLatexInline(secMatch[1]);
      if (!options.title && bookTitle === "LaTeX Manuscript") {
        bookTitle = secTitle;
      }
      chIdx += 1;
      secIdx = 0;
      currentChapter = {
        id: uniqueId(`ch-${chIdx}-${slug(secTitle, "sec")}`),
        kind: "chapter",
        title: secTitle,
        line_start: lineNo,
        children: []
      };
      chapters.push(currentChapter);
      currentSection = null;
      continue;
    }
    const subMatch = trimmed.match(/^\\subsection\{([^}]+)\}/);
    if (subMatch) {
      flushParagraph(lineNo - 1);
      const subTitle = cleanLatexInline(subMatch[1]);
      const ch = ensureChapter();
      secIdx += 1;
      currentSection = {
        id: uniqueId(`sec-${chIdx}-${secIdx}-${slug(subTitle, "sub")}`),
        kind: "section",
        title: subTitle,
        line_start: lineNo,
        children: []
      };
      ch.children.push(currentSection);
      activeMypara = "";
      continue;
    }
    const subSubMatch = trimmed.match(/^\\subsubsection\{([^}]+)\}/);
    if (subSubMatch) {
      flushParagraph(lineNo - 1);
      const title = cleanLatexInline(subSubMatch[1]);
      const ch = ensureChapter();
      secIdx += 1;
      currentSection = {
        id: uniqueId(`sec-${chIdx}-${secIdx}-${slug(title, "subsub")}`),
        kind: "section",
        title: `↳ ${title}`,
        line_start: lineNo,
        children: []
      };
      ch.children.push(currentSection);
      activeMypara = "";
      continue;
    }
    const myparaMatch = trimmed.match(/^\\mypara\{([^}]+)\}(.*)$/);
    if (myparaMatch) {
      flushParagraph(lineNo - 1);
      activeMypara = cleanLatexInline(myparaMatch[1]);
      const rest = myparaMatch[2].trim();
      if (rest) {
        pendingStart = lineNo;
        pendingPara.push(rest);
      }
      continue;
    }
    if (!pendingPara.length)
      pendingStart = lineNo;
    pendingPara.push(line);
  }
  flushParagraph(lines.length);
  if (chapters.length === 0) {
    chapters.push({
      id: "ch-1",
      kind: "chapter",
      title: bookTitle,
      children: []
    });
  }
  return {
    ir_version: IR_VERSION,
    document: {
      id: "book",
      kind: "book",
      title: bookTitle,
      children: chapters
    },
    concepts: [],
    analysis: {
      max_new_concepts_per_node: 3,
      max_abstract_streak: 2,
      prose_profile: options.profile ?? "balanced",
      check_mission: options.checkMission ?? false
    }
  };
}

// src/markdown.ts
var DIRECTIVE_RE = /<!--\s*ir:([a-z_-]+)\s+([\s\S]*?)-->/gi;
function parseAttributes(raw) {
  const attrs = {};
  const attrRe = /([a-z_]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s,]+))/gi;
  for (const m of raw.matchAll(attrRe)) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return attrs;
}
function splitCsv(value) {
  if (!value)
    return [];
  return value.split(/[,，\s]+/).map((s) => s.trim()).filter(Boolean);
}
function extractDirectives(text) {
  const directives = [];
  const cleanText = text.replace(DIRECTIVE_RE, (_match, rawKind, body) => {
    const kind = rawKind.toLowerCase();
    if (kind === "concept" || kind === "promise" || kind === "fulfill" || kind === "scope" || kind === "transition" || kind === "density" || kind === "use" || kind === "mission") {
      directives.push({ kind, raw: body.trim() });
    }
    return "";
  }).trim();
  return { cleanText, directives };
}
function headingLevel(text) {
  const m = text.match(/^\s*(#{1,6})\s+/);
  return m ? m[1].length : 0;
}
function stripHeading(text) {
  return text.replace(/^\s*#{1,6}\s+/, "").trim();
}
function deriveParagraphTitle(text, kind, fallbackIndex) {
  if (kind === "code")
    return `Code block #${fallbackIndex}`;
  const cleaned = text.replace(/^[-*+>\d.)\s]+/, "").replace(/[`*_#[\]]/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned)
    return `Paragraph ${fallbackIndex}`;
  const firstClause = cleaned.split(/[。！？!?\n.]/)[0]?.trim() || cleaned;
  return firstClause.length > 36 ? firstClause.slice(0, 35) + "…" : firstClause;
}
function inferDensity(text, blockKind, sectionTitle) {
  if (blockKind === "code")
    return "example";
  if (/(?:总结|小结|结论|综上|summary|conclusion|takeaway)/i.test(sectionTitle) || /^(?:综上|总结|总之|in summary|in conclusion|to summarize)/i.test(text)) {
    return "summary";
  }
  if (/^(?:接下来|下面|下一节|此外，我们先|next,|in the next|moving on|transition)/i.test(text) && text.length < 140) {
    return "transition";
  }
  if (/(?:例如|比如|举例|案例|实测|样本|实验|对照|for example|e\.g\.|benchmark|experiment|worked example)/i.test(text) || /\d+(?:\.\d+)?%/.test(text) && text.length < 260) {
    return "example";
  }
  if (/(?:证明|推导|定理|引理|公式|方程|theorem|lemma|proof|derivation|\$\$)/i.test(text)) {
    return "derivation";
  }
  return "abstract";
}
function slugify(text, fallback) {
  const ascii = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 28);
  return ascii || fallback;
}
function markdownToIR(markdown, options = {}) {
  const rawBlocks = parseBlocks(markdown);
  const concepts = [];
  const conceptIds = new Set;
  const usedIds = new Set(["book"]);
  const uniqueId = (base) => {
    let candidate = base;
    let n = 2;
    while (usedIds.has(candidate)) {
      candidate = `${base}-${n++}`;
    }
    usedIds.add(candidate);
    return candidate;
  };
  const headingBlocks = rawBlocks.filter((b) => b.kind === "heading");
  const h1Count = headingBlocks.filter((b) => headingLevel(b.text) === 1).length;
  const firstIsH1 = rawBlocks.length > 0 && rawBlocks[0].kind === "heading" && headingLevel(rawBlocks[0].text) === 1;
  const singleH1AsTitle = firstIsH1 && h1Count === 1;
  let bookTitle = options.title?.trim() || "Untitled Markdown Draft";
  let startIndex = 0;
  if (singleH1AsTitle) {
    bookTitle = stripHeading(rawBlocks[0].text) || bookTitle;
    startIndex = 1;
  }
  const chapters = [];
  let currentChapter = null;
  let currentSection = null;
  let chapterCounter = 0;
  let sectionCounter = 0;
  let paragraphCounter = 0;
  const ensureChapter = (title) => {
    if (!currentChapter) {
      chapterCounter += 1;
      const chTitle = title || `Chapter ${chapterCounter}`;
      currentChapter = {
        id: uniqueId(`ch-${chapterCounter}-${slugify(chTitle, "main")}`),
        kind: "chapter",
        title: chTitle,
        children: []
      };
      chapters.push(currentChapter);
      currentSection = null;
    }
    return currentChapter;
  };
  const ensureSection = (title) => {
    const ch = ensureChapter();
    if (!currentSection) {
      sectionCounter += 1;
      const secTitle = title || `Section ${chapterCounter}.${sectionCounter}`;
      currentSection = {
        id: uniqueId(`sec-${chapterCounter}-${sectionCounter}`),
        kind: "section",
        title: secTitle,
        children: []
      };
      ch.children.push(currentSection);
    }
    return currentSection;
  };
  const applyDirectives = (node, directives) => {
    for (const d of directives) {
      if (d.kind === "scope") {
        node.scope = d.raw;
      } else if (d.kind === "transition") {
        node.transition = d.raw;
      } else if (d.kind === "mission") {
        node.mission = d.raw;
      } else if (d.kind === "density") {
        const val = d.raw.toLowerCase();
        if (val === "abstract" || val === "derivation" || val === "example" || val === "summary" || val === "transition") {
          node.density_type = val;
        }
      } else if (d.kind === "use") {
        const ids = splitCsv(d.raw);
        node.concepts_used = [...node.concepts_used ?? [], ...ids];
      } else if (d.kind === "fulfill") {
        const ids = splitCsv(d.raw);
        node.promises_fulfilled = [...node.promises_fulfilled ?? [], ...ids];
      } else if (d.kind === "promise") {
        const attrs = parseAttributes(d.raw);
        const id = attrs.id || uniqueId("promise");
        const text = attrs.text || d.raw;
        node.promises_made = [...node.promises_made ?? [], { id, text }];
      } else if (d.kind === "concept") {
        const attrs = parseAttributes(d.raw);
        const id = attrs.id || slugify(attrs.term || d.raw, "concept");
        const term = attrs.term || id;
        if (!conceptIds.has(id)) {
          conceptIds.add(id);
          concepts.push({
            id,
            term,
            defined_at: node.id,
            ...attrs.depends_on ? { depends_on: splitCsv(attrs.depends_on) } : {},
            ...attrs.banned ? { banned_aliases: splitCsv(attrs.banned) } : {}
          });
        }
      }
    }
  };
  let pendingDirectives = [];
  for (let i = startIndex;i < rawBlocks.length; i += 1) {
    const block = rawBlocks[i];
    const { cleanText, directives } = extractDirectives(block.text);
    if (!cleanText && directives.length > 0) {
      pendingDirectives.push(...directives);
      continue;
    }
    const combinedDirectives = [...pendingDirectives, ...directives];
    pendingDirectives = [];
    if (block.kind === "heading") {
      const level = headingLevel(cleanText);
      const headingText = stripHeading(cleanText);
      const isChapterHeading = singleH1AsTitle ? level <= 2 : level === 1;
      if (isChapterHeading) {
        chapterCounter += 1;
        sectionCounter = 0;
        currentChapter = {
          id: uniqueId(`ch-${chapterCounter}-${slugify(headingText, "ch")}`),
          kind: "chapter",
          title: headingText || `Chapter ${chapterCounter}`,
          line_start: block.lineStart,
          line_end: block.lineEnd,
          children: []
        };
        applyDirectives(currentChapter, combinedDirectives);
        chapters.push(currentChapter);
        currentSection = null;
      } else {
        const ch = ensureChapter();
        sectionCounter += 1;
        currentSection = {
          id: uniqueId(`sec-${chapterCounter}-${sectionCounter}-${slugify(headingText, "sec")}`),
          kind: "section",
          title: headingText || `Section ${chapterCounter}.${sectionCounter}`,
          line_start: block.lineStart,
          line_end: block.lineEnd,
          children: []
        };
        applyDirectives(currentSection, combinedDirectives);
        ch.children.push(currentSection);
      }
      continue;
    }
    const sec = ensureSection();
    paragraphCounter += 1;
    const paraNode = {
      id: uniqueId(`p-${paragraphCounter}`),
      kind: "paragraph",
      title: deriveParagraphTitle(cleanText, block.kind, paragraphCounter),
      text: cleanText,
      block_kind: block.kind,
      line_start: block.lineStart,
      line_end: block.lineEnd,
      density_type: inferDensity(cleanText, block.kind, sec.title)
    };
    applyDirectives(paraNode, combinedDirectives);
    sec.children.push(paraNode);
  }
  if (chapters.length === 0) {
    chapters.push({
      id: "ch-1",
      kind: "chapter",
      title: "Draft",
      children: []
    });
  }
  if (pendingDirectives.length > 0) {
    const lastCh = chapters[chapters.length - 1];
    applyDirectives(lastCh, pendingDirectives);
  }
  return {
    ir_version: IR_VERSION,
    document: {
      id: "book",
      kind: "book",
      title: bookTitle,
      children: chapters
    },
    concepts,
    analysis: {
      max_new_concepts_per_node: options.maxNewConceptsPerNode ?? 3,
      max_abstract_streak: options.maxAbstractStreak ?? 2,
      prose_profile: options.profile ?? "balanced",
      check_mission: options.checkMission ?? false
    }
  };
}

// src/blueprint.ts
var MOVE_SPECS = {
  overview: {
    kind: "overview",
    group: "frame",
    labelZh: "导语与流程预告",
    labelEn: "Opening & Workflow Preview",
    roleZh: "承接前文理论，给出配套工具包链接并预告本节完整操作路径。",
    roleEn: "Bridge prior theory to practice, link the companion toolkit, and preview the end-to-end flow.",
    priority: "P0"
  },
  taxonomy_map: {
    kind: "taxonomy_map",
    group: "frame",
    labelZh: "方法全景与前文回指",
    labelEn: "Method Map & Back-References",
    roleZh: "列出工具包支持的方法矩阵，并用交叉引用逐一回指前文对应章节。",
    roleEn: "Summarize supported methods and cross-reference each back to earlier theory sections.",
    priority: "P1"
  },
  setup_install: {
    kind: "setup_install",
    group: "exec",
    labelZh: "环境依赖与安装命令",
    labelEn: "Environment & Installation",
    roleZh: "交代运行时/版本要求，给出可直接复制执行的 clone/install 与配置步骤。",
    roleEn: "Specify runtime versions and provide copy-ready installation and setup commands.",
    priority: "P0"
  },
  dual_entry: {
    kind: "dual_entry",
    group: "frame",
    labelZh: "多入口使用模式总览",
    labelEn: "Usage Modes Overview",
    roleZh: "区分不同入口（如命令行 / Python 包 / 在线演示或预设回放 vs 实时模型）及其适用场景。",
    roleEn: "Contrast entrypoints (CLI, SDK, Web demo; preset replay vs. live model) and when to use each.",
    priority: "P1"
  },
  cli_walkthrough: {
    kind: "cli_walkthrough",
    group: "exec",
    labelZh: "命令行单次调用",
    labelEn: "CLI Single-Run Walkthrough",
    roleZh: "提供带真实模型与设备参数的命令行示例，演示最小可复现单次运行。",
    roleEn: "Provide a minimal reproducible CLI invocation with concrete model, prompt, and device flags.",
    priority: "P0"
  },
  output_example: {
    kind: "output_example",
    group: "evidence",
    labelZh: "真实输出示例与字段解读",
    labelEn: "Output Sample & Field Explanation",
    roleZh: "紧跟调用代码展示真实输出片段，并逐字段对应到前文公式与判定逻辑。",
    roleEn: "Show concrete terminal/program output immediately after code and map every field to theory.",
    priority: "P0"
  },
  batch_benchmark: {
    kind: "batch_benchmark",
    group: "evidence",
    labelZh: "批量数据集评测与续跑",
    labelEn: "Batch Benchmark & Checkpointing",
    roleZh: "从单次演示扩展到数据集批量评测，说明输入格式、汇总报告与断点续跑。",
    roleEn: "Scale from single-example runs to dataset benchmarking with schema, report export, and resume checkpoints.",
    priority: "P1"
  },
  calibration: {
    kind: "calibration",
    group: "evidence",
    labelZh: "阈值校准与独立验证",
    labelEn: "Threshold Calibration & Validation",
    roleZh: "用可执行命令或代码演示如何基于验证集校准阈值并在独立测试集上应用。",
    roleEn: "Demonstrate executable threshold calibration on validation data and held-out evaluation.",
    priority: "P0"
  },
  python_api: {
    kind: "python_api",
    group: "exec",
    labelZh: "Python / SDK 接口调用",
    labelEn: "Python / SDK API Usage",
    roleZh: "展示核心类/函数的最小完整调用、结果落盘（JSON）与摘要输出。",
    roleEn: "Show idiomatic Python/SDK calls, saving full JSON reports, and inspecting summaries.",
    priority: "P0"
  },
  interactive_demo: {
    kind: "interactive_demo",
    group: "demo",
    labelZh: "交互式 / 在线演示工作台",
    labelEn: "Interactive / Web Demo Walkthrough",
    roleZh: "给出启动方式、界面截图与环境配置指引（设备、精度、种子、模型路径与显存释放）。",
    roleEn: "Cover launch command, UI screenshots, and workspace configuration (device, seed, model path, memory).",
    priority: "P1"
  },
  case_study: {
    kind: "case_study",
    group: "demo",
    labelZh: "具体案例（运行 + 结果拆解）",
    labelEn: "Concrete Case Study (Run + Interpret)",
    roleZh: "用固定输入样例按「操作步骤 → 数值/过程拆解」两段式展开，让读者复现计算链路。",
    roleEn: "Walk through concrete inputs in a Run → Interpret structure with step-by-step numeric breakdown.",
    priority: "P1"
  },
  ablation_compare: {
    kind: "ablation_compare",
    group: "demo",
    labelZh: "参数梯度对比与权衡分析",
    labelEn: "Parameter Sweep & Trade-off Comparison",
    roleZh: "固定其他变量，沿具体参数梯度（如 α / δ / 长度）对比输出质量与检测信号。",
    roleEn: "Hold other variables fixed and sweep key parameters (e.g., alpha, delta, length) to compare trade-offs.",
    priority: "P1"
  },
  caveat_boundary: {
    kind: "caveat_boundary",
    group: "caveat",
    labelZh: "安全边界与防误读说明",
    labelEn: "Scope Caveats & Safety Boundaries",
    roleZh: "显式提醒统计信号不等于绝对证明、单样本/教学回放不能代替系统评估。",
    roleEn: "Explicitly clarify that statistical signals are not absolute proof and single samples are not benchmarks.",
    priority: "P2"
  }
};
function parseToIR(source, options = {}) {
  if (typeof source !== "string") {
    return { ir: source, sourceKind: "ir", rawText: JSON.stringify(source) };
  }
  const trimmed = source.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object" && "document" in parsed) {
        return { ir: parsed, sourceKind: "ir", rawText: trimmed };
      }
    } catch {}
  }
  if (looksLikeLatex(trimmed)) {
    const sliced = options.sectionFilter ? extractLatexSection(trimmed, options.sectionFilter) ?? trimmed : trimmed;
    const ir2 = latexToIR(sliced, {
      title: options.title,
      profile: options.proseProfile ?? "balanced"
    });
    return { ir: ir2, sourceKind: "latex", rawText: sliced };
  }
  const ir = markdownToIR(trimmed, {
    title: options.title,
    profile: options.proseProfile ?? "balanced"
  });
  return { ir, sourceKind: "markdown", rawText: trimmed };
}
function isOutputCodeBlock(text) {
  const clean2 = text.replace(/^```[\w-]*\n?|\n?```$/g, "").trim();
  if (!clean2)
    return false;
  if (/^(?:git |python |pip |npm |bun |node |hallullm |marksec |marksec-toolkit |marksec-api |curl |cd |from |import |def |class )/m.test(clean2) || /^\s*[a-zA-Z_]\w*\s*=\s*\w+\(/m.test(clean2)) {
    return false;
  }
  if (/"(?:algorithm_name|backend|hash_key)"/.test(clean2))
    return false;
  return /(?:^#\s+.*report|^\s*-\s*\*\*(?:risk|score)|^\s*(?:Detection result|Mitigation method|Baseline response|Watermarked:|Scrubbed:|Score:|Threshold decision)|\|\s*method\s*\|)/im.test(clean2) || /"(?:z_score|is_watermarked|is_hallucinated|green_fraction|num_scored_tokens|score_kind)"/.test(clean2);
}
function isCliCodeBlock(text) {
  const clean2 = text.replace(/^```[\w-]*\n?|\n?```$/g, "").trim();
  return /(?:^\s*(?:git clone|pip install|python -m pip|python |hallullm |marksec |manuscript-ir-linter |bun |npm |node )|^\s*--[a-z]+)/m.test(clean2);
}
function isPythonCodeBlock(text) {
  const clean2 = text.replace(/^```[\w-]*\n?|\n?```$/g, "").trim();
  return /(?:^\s*(?:from |import |def |class )|\.detect\(|\.mitigate\(|\.generate_|\bDetector\(|\bMitigator\(|\bload_watermark\()/m.test(clean2);
}
function detectMovesForNode(rec, sectionTitle, indexInDoc) {
  const isSectionHeading = rec.node.kind !== "paragraph";
  const ownTitle = rec.node.title ?? "";
  const text = rec.node.text ?? "";
  const scopeText = isSectionHeading ? `${sectionTitle}
${ownTitle}
${text}` : `${ownTitle.includes("↳") || ownTitle.startsWith("图示") ? ownTitle : ""}
${text}`;
  const isCode = rec.node.block_kind === "code";
  const isFigure = rec.node.block_kind === "quote" && (ownTitle.startsWith("图示") || text.startsWith("[图示]"));
  const moves = new Set;
  if (!isSectionHeading && !isCode && !isFigure && indexInDoc <= 2 && /(?:本节|本章|前文|以下|下文).*(?:为例|演示|介绍|围绕|聚焦|展开|完整流程|overview|intro)/i.test(text)) {
    moves.add("overview");
    if ((text.match(/\[ref:sec:[^\]]+\]/g)?.length ?? 0) >= 2) {
      moves.add("taxonomy_map");
    }
    return [...moves];
  }
  if (indexInDoc <= 2 && /(?:本节|本章|前文|为例|演示|overview|intro|导语)/i.test(scopeText)) {
    moves.add("overview");
  }
  if (!isCode && (/(?:涵盖|方法包括|对应\s*\[ref:|原理见\s*\[ref:|工具包简介|支持.*方法|taxonomy|supported methods)/i.test(scopeText) || (scopeText.match(/\[ref:sec:[^\]]+\]/g)?.length ?? 0) >= 2)) {
    moves.add("taxonomy_map");
  }
  if (isCode ? /(?:git clone|pip install|python -m pip|npm install|bun install)/i.test(text) : /(?:安装|Python\s*3\.|git clone|pip install|运行依赖|安装依赖|配置文件|保存为.*\.json|install|requirements)/i.test(scopeText)) {
    moves.add("setup_install");
  }
  if (!isCode && /(?:两种功能|两种调用方式|两种模式|预设回放|实时模型|命令行调用.*Python|CLI.*SDK|dual mode)/i.test(scopeText)) {
    moves.add("dual_entry");
  }
  if (isCode ? isCliCodeBlock(text) && !/(?:git clone|pip install|web_demo|server\.py|benchmark|calibrate|-g\s+\S+\.ya?ml)/i.test(text) : /(?:命令行调用|命令行入口|CLI\s*调用|终端运行|hallullm detect|hallullm mitigate|marksec-toolkit)/i.test(scopeText)) {
    moves.add("cli_walkthrough");
  }
  if (isCode && isOutputCodeBlock(text) || !isCode && /(?:输出示例|摘要展示|字段.*对应|score.*为|num_tokens_scored|is_watermarked|is_hallucinated|查看.*结果|解释结果)/i.test(scopeText)) {
    moves.add("output_example");
  }
  if (/(?:批量评估|批量评测|数据集.*批量|配置驱动.*批量|benchmark|--dataset|--checkpoint|--resume|逐题对照|jsonl|-g\s+\S+\.ya?ml\s+[\s\S]*?-c\s+)/i.test(scopeText)) {
    moves.add("batch_benchmark");
  }
  if (isCode ? /(?:calibrate|--calibrator|CalibrationBundle)/i.test(text) : /(?:校准|calibrate|calibrator|CalibrationBundle|验证数据|validation_risks|heldout|控制误报率.*阈值)/i.test(scopeText)) {
    moves.add("calibration");
  }
  if (isCode ? isPythonCodeBlock(text) : /(?:Python\s*包调用|Python\s*代码|Python\s*程序)/i.test(scopeText)) {
    moves.add("python_api");
  }
  if (!moves.has("dual_entry") && /(?:在线演示|web_demo|server\.py|前端.*界面|浏览器访问|环境配置界面|工作台|空闲释放|释放显存|校验模型|交互演示)/i.test(scopeText) || moves.has("dual_entry") && /(?:web_demo|server\.py|前端.*界面|浏览器访问|环境配置界面|工作台|释放显存)/i.test(scopeText) || isFigure && /(?:演示|界面|配置|结果)/i.test(scopeText)) {
    moves.add("interactive_demo");
  }
  if (/(?:以下使用.*为例|以配套的.*(?:预设回放|样例|案例)为例|运行.*检测|运行.*解码|查看检测结果|查看缓解结果|蓝鲸.*食性|世界杯|预设回放为例)/i.test(scopeText) || ownTitle.includes("↳") && !/环境配置/.test(ownTitle)) {
    moves.add("case_study");
  }
  if (/(?:依次将.*设为|比较嵌入强度|逐步调整|参数.*对比|不同续写长度|对比实验|sensitivity|sweep|0[、,]\s*0\.5)/i.test(scopeText)) {
    moves.add("ablation_compare");
  }
  if (/(?:并不能代替|不能据此判断|不能只凭一次|不能仅凭单个|应以实际运行结果为准|不等于.*证明|局限|安全边界|另行管理|caveat|not proof)/i.test(scopeText)) {
    moves.add("caveat_boundary");
  }
  return [...moves];
}
function extractLogicBlueprint(source, options = {}) {
  const { ir, sourceKind, rawText } = parseToIR(source, options);
  const analysis = analyzeManuscript(ir, {
    proseProfile: "off",
    checkMission: false
  });
  const latexSig = sourceKind === "latex" ? inspectLatexSignals(rawText) : null;
  const densityCounts = {
    abstract: 0,
    derivation: 0,
    example: 0,
    summary: 0,
    transition: 0
  };
  let paragraphs = 0;
  let codeBlocks = 0;
  let outputBlocks = 0;
  let figures = 0;
  let crossRefs = 0;
  let urlsOrFootnotes = 0;
  let maxAbstractRun = 0;
  let currentAbstractRun = 0;
  const moveMap = new Map;
  const annotatedBlocks = [];
  let moveOrder = 0;
  const outline = [];
  const sectionNodes = analysis.nodes.filter((n) => n.node.kind === "section" || n.node.kind === "chapter");
  const sectionTitleOf = (rec) => {
    let p = rec.parentId ? analysis.nodeById.get(rec.parentId) : undefined;
    while (p) {
      if (p.node.kind === "section" || p.node.kind === "chapter") {
        return p.node.title || p.id;
      }
      p = p.parentId ? analysis.nodeById.get(p.parentId) : undefined;
    }
    return ir.document.title;
  };
  const sectionMoveBuckets = new Map;
  for (const s of sectionNodes) {
    sectionMoveBuckets.set(s.id, {
      paragraphs: 0,
      code: 0,
      figures: 0,
      moves: new Set
    });
  }
  let paraOrder = 0;
  for (const rec of analysis.nodes) {
    if (rec.node.kind !== "paragraph")
      continue;
    paraOrder += 1;
    const text = rec.node.text ?? "";
    const isCode = rec.node.block_kind === "code";
    const isFigure = rec.node.block_kind === "quote" && (rec.node.title?.startsWith("图示") || text.startsWith("[图示]"));
    if (isCode) {
      codeBlocks += 1;
      if (isOutputCodeBlock(text))
        outputBlocks += 1;
    } else if (isFigure) {
      figures += 1;
    } else {
      paragraphs += 1;
    }
    const d = rec.node.density_type;
    if (d && d in densityCounts) {
      densityCounts[d] += 1;
    }
    if (!isCode && !isFigure) {
      if (d === "abstract" || d === "derivation") {
        currentAbstractRun += 1;
        if (currentAbstractRun > maxAbstractRun)
          maxAbstractRun = currentAbstractRun;
      } else {
        currentAbstractRun = 0;
      }
    } else {
      currentAbstractRun = 0;
    }
    const refHits = (text.match(/\[ref:[^\]]+\]/g) ?? []).length;
    const urlHits = (text.match(/https?:\/\/[^\s)]+/g) ?? []).length;
    crossRefs += refHits;
    urlsOrFootnotes += urlHits;
    const secTitle = sectionTitleOf(rec);
    const parentBucket = rec.parentId ? sectionMoveBuckets.get(rec.parentId) : undefined;
    if (parentBucket) {
      if (isCode)
        parentBucket.code += 1;
      else if (isFigure)
        parentBucket.figures += 1;
      else
        parentBucket.paragraphs += 1;
    }
    const detected = detectMovesForNode(rec, secTitle, paraOrder);
    const blockKind = isCode ? "code" : isFigure ? "figure" : "paragraph";
    const cleanBlockText = isCode ? text.replace(/^```[\w-]*\n?|\n?```$/g, "").trim() : text;
    const classified = classifyParagraphSentences(cleanBlockText, blockKind, isCode && isOutputCodeBlock(text));
    annotatedBlocks.push({
      id: rec.id,
      section_title: secTitle,
      title: rec.node.title || rec.id,
      kind: blockKind,
      text: cleanBlockText,
      moves: detected,
      primary_move: detected[0] ?? null,
      primary_role: classified.primaryRole,
      secondary_role: classified.secondaryRole,
      sentences: classified.sentences,
      density: rec.node.density_type ?? null
    });
    for (const kind of detected) {
      parentBucket?.moves.add(kind);
      const existing = moveMap.get(kind);
      const hasNums = /\d+(?:\.\d+)?/.test(text);
      if (!existing) {
        moveOrder += 1;
        moveMap.set(kind, {
          kind,
          order: moveOrder,
          node_ids: [rec.id],
          sections: [secTitle],
          backed_by_code: isCode,
          backed_by_figure: isFigure,
          backed_by_ref: refHits > 0,
          backed_by_numbers: hasNums,
          evidence_count: 1
        });
      } else {
        existing.node_ids.push(rec.id);
        if (!existing.sections.includes(secTitle))
          existing.sections.push(secTitle);
        if (isCode)
          existing.backed_by_code = true;
        if (isFigure)
          existing.backed_by_figure = true;
        if (refHits > 0)
          existing.backed_by_ref = true;
        if (hasNums)
          existing.backed_by_numbers = true;
        existing.evidence_count += 1;
      }
    }
  }
  for (const s of sectionNodes) {
    const b = sectionMoveBuckets.get(s.id);
    const headingMoves = detectMovesForNode(s, s.node.title, 99);
    for (const hm of headingMoves)
      b.moves.add(hm);
    outline.push({
      id: s.id,
      kind: s.node.kind,
      title: s.node.title || s.id,
      paragraphs: b.paragraphs,
      code_blocks: b.code,
      figures: b.figures,
      moves: [...b.moves]
    });
  }
  for (const m of moveMap.values()) {
    for (const secItem of outline) {
      if (m.sections.includes(secItem.title)) {
        if (secItem.figures > 0 && (m.kind === "interactive_demo" || m.kind === "case_study")) {
          m.backed_by_figure = true;
        }
      }
    }
  }
  const totalTagged = Object.values(densityCounts).reduce((a, b) => a + b, 0);
  const exampleRatio = totalTagged > 0 ? Number((densityCounts.example / totalTagged).toFixed(2)) : 0;
  const moves = [...moveMap.values()].sort((a, b) => a.order - b.order);
  const discourse = computeDiscourseDistribution(annotatedBlocks);
  const chains = computeLogicChainMetrics(annotatedBlocks);
  return {
    version: "0.3.0",
    title: ir.document.title,
    source_kind: sourceKind,
    telemetry: {
      sections: analysis.nodes.filter((n) => n.node.kind === "chapter").length,
      subsections: analysis.nodes.filter((n) => n.node.kind === "section").length,
      paragraphs,
      code_blocks: Math.max(codeBlocks, latexSig?.codeBlocks ?? 0),
      output_blocks: outputBlocks,
      figures: Math.max(figures, latexSig?.figures ?? 0),
      cross_refs: Math.max(crossRefs, latexSig?.crossRefs.length ?? 0),
      urls_or_footnotes: Math.max(urlsOrFootnotes, (latexSig?.footnotes ?? 0) + (latexSig?.urls ?? 0)),
      density_counts: densityCounts,
      example_ratio: exampleRatio,
      max_abstract_run: maxAbstractRun
    },
    discourse,
    chains,
    outline,
    blocks: annotatedBlocks,
    moves,
    move_sequence: moves.map((m) => m.kind)
  };
}
function backingTags(m) {
  if (!m)
    return [];
  const tags = [];
  if (m.backed_by_code)
    tags.push("code");
  if (m.backed_by_figure)
    tags.push("figure");
  if (m.backed_by_ref)
    tags.push("ref");
  if (m.backed_by_numbers)
    tags.push("numbers");
  return tags;
}
var STRUCTURAL_PRECEDENCE_RULES = [
  { earlier: "cli_walkthrough", later: "interactive_demo", severity: "P0" },
  { earlier: "python_api", later: "interactive_demo", severity: "P0" },
  { earlier: "cli_walkthrough", later: "case_study", severity: "P1" },
  { earlier: "python_api", later: "case_study", severity: "P1" },
  { earlier: "setup_install", later: "cli_walkthrough", severity: "P1" },
  { earlier: "setup_install", later: "python_api", severity: "P1" },
  { earlier: "setup_install", later: "batch_benchmark", severity: "P1" },
  { earlier: "setup_install", later: "calibration", severity: "P1" },
  { earlier: "setup_install", later: "interactive_demo", severity: "P1" },
  { earlier: "overview", later: "setup_install", severity: "P1" },
  { earlier: "overview", later: "cli_walkthrough", severity: "P1" },
  { earlier: "overview", later: "interactive_demo", severity: "P1" },
  { earlier: "taxonomy_map", later: "cli_walkthrough", severity: "P1" },
  { earlier: "taxonomy_map", later: "interactive_demo", severity: "P1" },
  { earlier: "dual_entry", later: "cli_walkthrough", severity: "P1" },
  { earlier: "dual_entry", later: "python_api", severity: "P1" },
  { earlier: "dual_entry", later: "interactive_demo", severity: "P1" },
  { earlier: "cli_walkthrough", later: "batch_benchmark", severity: "P1" },
  { earlier: "cli_walkthrough", later: "calibration", severity: "P1" },
  { earlier: "cli_walkthrough", later: "output_example", severity: "P1" }
];
function firstBlockIndexForMove(bp, kind) {
  const primaryIdx = bp.blocks.findIndex((b) => b.primary_move === kind);
  if (primaryIdx >= 0)
    return primaryIdx;
  return bp.blocks.findIndex((b) => b.moves.includes(kind));
}
function detectOrderInversions(exemplar, target, optionalSet) {
  const exByKind = new Map(exemplar.moves.map((m) => [m.kind, m]));
  const tgByKind = new Map(target.moves.map((m) => [m.kind, m]));
  const inversions = [];
  for (const rule of STRUCTURAL_PRECEDENCE_RULES) {
    if (optionalSet.has(rule.earlier) || optionalSet.has(rule.later))
      continue;
    const exA = exByKind.get(rule.earlier);
    const exB = exByKind.get(rule.later);
    const tgA = tgByKind.get(rule.earlier);
    const tgB = tgByKind.get(rule.later);
    if (!exA || !exB || !tgA || !tgB)
      continue;
    const exIdxA = firstBlockIndexForMove(exemplar, rule.earlier);
    const exIdxB = firstBlockIndexForMove(exemplar, rule.later);
    const tgIdxA = firstBlockIndexForMove(target, rule.earlier);
    const tgIdxB = firstBlockIndexForMove(target, rule.later);
    if (exIdxA >= 0 && exIdxB > exIdxA && tgIdxB >= 0 && tgIdxA > tgIdxB) {
      const specA = MOVE_SPECS[rule.earlier];
      const specB = MOVE_SPECS[rule.later];
      const exSecA = exA.sections[0] ?? "";
      const exSecB = exB.sections[0] ?? "";
      const tgSecA = tgA.sections[0] ?? "";
      const tgSecB = tgB.sections[0] ?? "";
      inversions.push({
        earlier_in_exemplar: rule.earlier,
        later_in_exemplar: rule.later,
        exemplar_sections: [exSecA, exSecB],
        target_sections: [tgSecA, tgSecB],
        severity: rule.severity,
        detail_zh: `范本先讲「${specA.labelZh}」再讲「${specB.labelZh}」，当前稿把「${specB.labelZh}」（${tgSecB}）放到了「${specA.labelZh}」（${tgSecA}）前面，建议调整为先「${specA.labelZh}」后「${specB.labelZh}」。`,
        detail_en: `Exemplar places "${specA.labelEn}" before "${specB.labelEn}", whereas the target puts "${specB.labelEn}" (${tgSecB}) ahead of "${specA.labelEn}" (${tgSecA}). Reorder to match the exemplar flow.`
      });
    }
  }
  return inversions;
}
function compareToBlueprint(exemplarSource, targetSource, options = {}) {
  const optionalMoves = [
    ...new Set((options.optionalMoves ?? []).filter((m) => (m in MOVE_SPECS)))
  ];
  const optionalSet = new Set(optionalMoves);
  const exemplar = extractLogicBlueprint(exemplarSource, {
    title: options.exemplarTitle,
    sectionFilter: options.sectionFilter
  });
  const target = extractLogicBlueprint(targetSource, {
    title: options.targetTitle,
    sectionFilter: options.sectionFilter
  });
  const parsedTarget = parseToIR(targetSource, {
    title: options.targetTitle,
    sectionFilter: options.sectionFilter,
    proseProfile: options.proseProfile ?? "balanced"
  });
  const targetLint = analyzeManuscript(parsedTarget.ir, {
    proseProfile: options.proseProfile ?? "balanced",
    checkMission: false
  });
  const lintSev = countBySeverity(targetLint.findings);
  const targetByKind = new Map(target.moves.map((m) => [m.kind, m]));
  const orderInversions = detectOrderInversions(exemplar, target, optionalSet);
  const invertedMoveKinds = new Set(orderInversions.flatMap((inv) => [
    inv.earlier_in_exemplar,
    inv.later_in_exemplar
  ]));
  const moveMatrix = [];
  const actions = [];
  let matched = 0;
  let partial = 0;
  let missing = 0;
  let notApplicable = 0;
  for (const exMove of exemplar.moves) {
    const spec = MOVE_SPECS[exMove.kind];
    const tMove = targetByKind.get(exMove.kind);
    const exBacking = backingTags(exMove);
    const tBacking = backingTags(tMove);
    let status = "matched";
    let gapZh = "已具备该逻辑环节及实操支撑。";
    let gapEn = "Covered with comparable concrete backing.";
    if (!tMove) {
      if (optionalSet.has(exMove.kind)) {
        status = "not_applicable";
        notApplicable += 1;
        gapZh = `已按条件标记为「不适用」（当前工具包/章节无需「${spec.labelZh}」），不计入缺失扣分。`;
        gapEn = `Marked N/A via conditional adaptation ("${spec.labelEn}" omitted by design; excluded from penalties).`;
      } else {
        status = "missing";
        missing += 1;
        gapZh = `范本在「${exMove.sections.join(" / ")}」中安排了「${spec.labelZh}」，当前文稿完全缺失该环节。`;
        gapEn = `Exemplar includes "${spec.labelEn}" in [${exMove.sections.join(", ")}], which is missing from the target draft.`;
        actions.push({
          priority: spec.priority,
          kind: exMove.kind,
          title_zh: `补齐「${spec.labelZh}」`,
          title_en: `Add "${spec.labelEn}"`,
          detail_zh: `${spec.roleZh} 参考范本对应小节：${exMove.sections.join(" / ")}。`,
          detail_en: `${spec.roleEn} Reference exemplar section: ${exMove.sections.join(", ")}.`,
          exemplar_ref: exMove.sections[0]
        });
      }
    } else {
      const missingCode = exMove.backed_by_code && !tMove.backed_by_code && exMove.kind !== "overview" && exMove.kind !== "caveat_boundary" && exMove.kind !== "taxonomy_map";
      const missingRef = exMove.kind === "taxonomy_map" && exMove.backed_by_ref && !tMove.backed_by_ref;
      const missingFigure = !optionalSet.has("interactive_demo") && exMove.backed_by_figure && !tMove.backed_by_figure && (exMove.kind === "interactive_demo" || exMove.kind === "case_study");
      const missingOutputBlock = exMove.kind === "output_example" && exemplar.telemetry.output_blocks > 0 && target.telemetry.output_blocks === 0;
      const missingNumbers = exMove.kind === "ablation_compare" && exMove.backed_by_numbers && !tMove.backed_by_numbers;
      if (missingCode || missingRef || missingFigure || missingOutputBlock || missingNumbers) {
        status = "partial";
        partial += 1;
        const missingBitsZh = [];
        const missingBitsEn = [];
        if (missingOutputBlock) {
          missingBitsZh.push("缺少真实终端/摘要输出代码块");
          missingBitsEn.push("missing concrete output sample block");
        } else if (missingCode) {
          missingBitsZh.push("仅停留在文字说明，缺少可执行命令/代码块");
          missingBitsEn.push("discussed in prose only, missing executable command/code");
        }
        if (missingRef) {
          missingBitsZh.push("缺少指向前文各理论小节的交叉引用");
          missingBitsEn.push("missing cross-references back to earlier sections");
        }
        if (missingFigure) {
          missingBitsZh.push("缺少配套界面/过程截图");
          missingBitsEn.push("missing accompanying figure/screenshot");
        }
        if (missingNumbers) {
          missingBitsZh.push("缺少具体参数梯度取值与对照结果");
          missingBitsEn.push("missing concrete parameter sweep values & outcomes");
        }
        gapZh = `已有「${spec.labelZh}」文字，但相比范本偏弱：${missingBitsZh.join("；")}。`;
        gapEn = `"${spec.labelEn}" is present in prose but weaker than exemplar: ${missingBitsEn.join("; ")}.`;
        actions.push({
          priority: spec.priority === "P2" ? "P2" : "P0",
          kind: exMove.kind,
          title_zh: `补强「${spec.labelZh}」的实操落地`,
          title_en: `Ground "${spec.labelEn}" with concrete artifacts`,
          detail_zh: `${gapZh} 建议参照范本「${exMove.sections[0]}」补齐具体示例。`,
          detail_en: `${gapEn} Mirror exemplar section "${exMove.sections[0]}".`,
          exemplar_ref: exMove.sections[0]
        });
      } else {
        matched += 1;
      }
    }
    moveMatrix.push({
      kind: exMove.kind,
      priority: spec.priority,
      label_zh: spec.labelZh,
      label_en: spec.labelEn,
      status,
      order_inverted: invertedMoveKinds.has(exMove.kind),
      exemplar_sections: exMove.sections,
      target_sections: tMove?.sections ?? [],
      exemplar_backing: exBacking,
      target_backing: tBacking,
      gap_zh: gapZh,
      gap_en: gapEn
    });
  }
  for (const inv of orderInversions) {
    const specA = MOVE_SPECS[inv.earlier_in_exemplar];
    const specB = MOVE_SPECS[inv.later_in_exemplar];
    actions.push({
      priority: inv.severity,
      kind: "order",
      title_zh: `调整顺序：先「${specA.labelZh}」后「${specB.labelZh}」`,
      title_en: `Fix order: "${specA.labelEn}" before "${specB.labelEn}"`,
      detail_zh: inv.detail_zh,
      detail_en: inv.detail_en,
      exemplar_ref: inv.exemplar_sections[0]
    });
  }
  if (exemplar.telemetry.cross_refs >= 4 && target.telemetry.cross_refs < Math.ceil(exemplar.telemetry.cross_refs / 2)) {
    actions.push({
      priority: "P2",
      kind: "cross_ref",
      title_zh: "增强与前文理论章节的交叉引用回指",
      title_en: "Strengthen cross-references back to earlier theory sections",
      detail_zh: `范本包含 ${exemplar.telemetry.cross_refs} 处交叉引用（\\autoref），当前文稿仅 ${target.telemetry.cross_refs} 处。建议将工具包覆盖的各类方法与参数回指到前文对应小节与公式。`,
      detail_en: `Exemplar has ${exemplar.telemetry.cross_refs} cross-references vs. ${target.telemetry.cross_refs} in target. Link toolkit methods and parameters back to earlier sections.`
    });
  }
  if (target.telemetry.max_abstract_run >= 3 && target.telemetry.max_abstract_run > exemplar.telemetry.max_abstract_run) {
    actions.push({
      priority: "P1",
      kind: "rhythm",
      title_zh: "打断过长的连续抽象段落",
      title_en: "Break long consecutive abstract streaks",
      detail_zh: `当前文稿最长连续抽象/推导段达 ${target.telemetry.max_abstract_run} 段（范本为 ${exemplar.telemetry.max_abstract_run} 段），建议穿插具体输入输出样例或数值对照。`,
      detail_en: `Target reaches ${target.telemetry.max_abstract_run} consecutive abstract paragraphs (exemplar max: ${exemplar.telemetry.max_abstract_run}). Interleave concrete examples.`
    });
  }
  if (target.telemetry.code_blocks > 0 && exemplar.chains.code_to_evidence_rate !== null && target.chains.code_to_evidence_rate !== null && exemplar.chains.code_to_evidence_rate >= 0.7 && target.chains.code_to_evidence_rate < exemplar.chains.code_to_evidence_rate - 0.2) {
    actions.push({
      priority: "P1",
      kind: "chain",
      title_zh: "补齐「步骤/代码 → 输出/解读」逻辑闭环",
      title_en: "Close Procedure/Code -> Output/Interpretation chains",
      detail_zh: `当前文稿代码块后紧跟实测输出或字段解读的闭环率为 ${Math.round(target.chains.code_to_evidence_rate * 100)}%（范本为 ${Math.round(exemplar.chains.code_to_evidence_rate * 100)}%），避免贴出代码后缺少结果解释。`,
      detail_en: `Only ${Math.round(target.chains.code_to_evidence_rate * 100)}% of target code blocks are followed by output or interpretation (exemplar: ${Math.round(exemplar.chains.code_to_evidence_rate * 100)}%).`
    });
  }
  if (exemplar.chains.evidence_to_interpretation_rate !== null && exemplar.chains.evidence_to_interpretation_rate >= 0.5 && (target.chains.evidence_to_interpretation_rate === null || target.chains.evidence_to_interpretation_rate < exemplar.chains.evidence_to_interpretation_rate - 0.2)) {
    const tgPct = target.chains.evidence_to_interpretation_rate === null ? "无例证" : `${Math.round(target.chains.evidence_to_interpretation_rate * 100)}%`;
    const tgPctEn = target.chains.evidence_to_interpretation_rate === null ? "no evidence blocks" : `${Math.round(target.chains.evidence_to_interpretation_rate * 100)}%`;
    actions.push({
      priority: "P1",
      kind: "chain",
      title_zh: "补齐「例证/数据 → 推演解读」逻辑闭环",
      title_en: "Close Evidence -> Interpretation chains",
      detail_zh: `当前文稿例证→解读闭环状态为「${tgPct}」（范本为 ${Math.round(exemplar.chains.evidence_to_interpretation_rate * 100)}%），建议补足具体输出/案例并点明字段与数值含义。`,
      detail_en: `Target evidence-to-interpretation closure is ${tgPctEn} vs exemplar ${Math.round(exemplar.chains.evidence_to_interpretation_rate * 100)}%.`
    });
  }
  if (exemplar.chains.grounding_ratio >= 0.35 && target.chains.grounding_ratio < exemplar.chains.grounding_ratio - 0.15) {
    actions.push({
      priority: "P1",
      kind: "chain",
      title_zh: "提升「步骤 + 例证」实证落地占比",
      title_en: "Increase concrete grounding ratio (Procedure + Evidence)",
      detail_zh: `当前文稿中可操作步骤与具体例证句子占比为 ${Math.round(target.chains.grounding_ratio * 100)}%（范本为 ${Math.round(exemplar.chains.grounding_ratio * 100)}%），整体偏抽象概览，建议补足具体操作与数值例证。`,
      detail_en: `Concrete procedure + evidence sentences make up ${Math.round(target.chains.grounding_ratio * 100)}% of target vs ${Math.round(exemplar.chains.grounding_ratio * 100)}% in exemplar.`
    });
  }
  if (exemplar.chains.caveat_units >= 2 && target.chains.caveat_units === 0) {
    actions.push({
      priority: "P2",
      kind: "chain",
      title_zh: "补充显式的「边界与局限」句段",
      title_en: "Add explicit Caveat & Boundary statements",
      detail_zh: `范本包含 ${exemplar.chains.caveat_units} 处边界/局限限定句，当前文稿为 0 处。建议明确适用前提与不可过度推断的边界。`,
      detail_en: `Exemplar contains ${exemplar.chains.caveat_units} caveat statements while target has 0. Clarify scope boundaries and failure modes.`
    });
  }
  const pRank = { P0: 0, P1: 1, P2: 2 };
  actions.sort((a, b) => pRank[a.priority] - pRank[b.priority]);
  const applicableMoves = Math.max(1, exemplar.moves.length - notApplicable);
  const moveScore = (matched + partial * 0.5) / applicableMoves * 75;
  const codeParity = exemplar.telemetry.code_blocks > 0 ? Math.min(1, target.telemetry.code_blocks / exemplar.telemetry.code_blocks) * 15 : 0;
  const refParity = exemplar.telemetry.cross_refs > 0 ? Math.min(1, target.telemetry.cross_refs / exemplar.telemetry.cross_refs) * 10 : 0;
  const orderPenalty = Math.min(12, orderInversions.reduce((sum, inv) => sum + (inv.severity === "P0" ? 5 : inv.severity === "P1" ? 3 : 1), 0));
  const applicableWeight = (exemplar.moves.length > notApplicable ? 75 : 0) + (exemplar.telemetry.code_blocks ? 15 : 0) + (exemplar.telemetry.cross_refs ? 10 : 0);
  const alignmentScore = !applicableWeight ? null : Math.max(0, Math.min(100, Math.round((moveScore + codeParity + refParity) * 100 / applicableWeight - orderPenalty)));
  const p0p1Zh = actions.filter((a) => a.priority === "P0" || a.priority === "P1").map((a, i) => `${i + 1}. [${a.priority}] ${a.title_zh}：${a.detail_zh}`).join(`
`);
  const optNoteZh = optionalMoves.length ? `
- 以下范本模块已按条件标记为「不适用」，无需硬凑：${optionalMoves.map((m) => MOVE_SPECS[m].labelZh).join("、")}。` : "";
  const aiPromptZh = `请参照范本「${exemplar.title}」的写作逻辑与结构骨架，修订我的目标文稿「${target.title}」（当前逻辑对齐度 ${alignmentScore === null ? "N/A" : alignmentScore + "/100"}）。

要求：
- 严守目标文稿自身的真实工具包 API、技术事实与术语，不得编造不存在的命令或实验数字（未知之处留出清晰 TODO 占位并提示我补充）。${optNoteZh}
- 按以下由 Manuscript IR Linter 自动提取的优先级清单逐项补齐与重构：
${p0p1Zh || "（当前核心逻辑环节已基本对齐，请侧重润色衔接与交叉引用。）"}

范本逻辑推进顺序：${exemplar.move_sequence.filter((m) => !optionalSet.has(m) || targetByKind.has(m)).map((m) => MOVE_SPECS[m].labelZh).join(" → ")}`;
  const p0p1En = actions.filter((a) => a.priority === "P0" || a.priority === "P1").map((a, i) => `${i + 1}. [${a.priority}] ${a.title_en}: ${a.detail_en}`).join(`
`);
  const optNoteEn = optionalMoves.length ? `
- The following exemplar modules are marked N/A for this chapter and should NOT be forced in: ${optionalMoves.map((m) => MOVE_SPECS[m].labelEn).join(", ")}.` : "";
  const aiPromptEn = `Revise "${target.title}" by adapting the structural and pedagogical logic extracted from exemplar "${exemplar.title}" (current alignment: ${alignmentScore === null ? "N/A" : alignmentScore + "/100"}).

Constraints:
- Preserve all real domain facts, APIs, and terminology of the target draft; mark any unverified CLI flags or outputs as explicit TODOs rather than fabricating them.${optNoteEn}
- Address the prioritized adaptation gaps detected by Manuscript IR Linter:
${p0p1En || "(Core moves are aligned; focus on transitions and cross-references.)"}

Exemplar logical flow: ${exemplar.move_sequence.filter((m) => !optionalSet.has(m) || targetByKind.has(m)).map((m) => MOVE_SPECS[m].labelEn).join(" -> ")}`;
  return {
    version: "0.3.0",
    alignment_score: alignmentScore,
    exemplar,
    target,
    optional_moves: optionalMoves,
    order_inversions: orderInversions,
    coverage: {
      total_exemplar_moves: exemplar.moves.length,
      applicable_moves: exemplar.moves.length - notApplicable,
      matched,
      partial,
      missing,
      not_applicable: notApplicable
    },
    move_matrix: moveMatrix,
    actions,
    target_lint_summary: {
      errors: lintSev.error,
      warnings: lintSev.warning,
      info: lintSev.info,
      prose_score: targetLint.prose ? targetLint.prose.score : null
    },
    ai_prompt_zh: aiPromptZh,
    ai_prompt_en: aiPromptEn
  };
}

// src/report.ts
var esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[c]);
function createAuditReport(ir, a, source) {
  const counts = countBySeverity(a.findings);
  const layers = countByLayer(a.findings);
  const tree = (n) => {
    if (!n || typeof n !== "object" || typeof n.id !== "string")
      return "";
    const badges = a.findings.filter((x) => x.node_id === n.id).map((x) => `<span class="tag ${esc(x.severity)}">${esc(x.code)}</span>`).join("");
    const children = Array.isArray(n.children) ? n.children.map(tree).join("") : "";
    return `<li><div class=node><div><b>${esc(n.title || n.id)}</b>` + `<small>${esc(n.kind)} · ${esc(n.id)}${n.density_type ? " · " + esc(n.density_type) : ""}</small>` + (n.mission ? `<p>${esc(n.mission)}</p>` : "") + `</div><div class=tags>${badges}</div></div>` + (children ? `<ul>${children}</ul>` : "") + `</li>`;
  };
  const issues = a.findings.map((x) => `<tr><td><span class="tag ${esc(x.severity)}">${esc(x.severity)}</span></td>` + `<td><span class="layer">${esc(x.layer)}</span></td>` + `<td><code>${esc(x.code)}</code></td>` + `<td><code>${esc(x.node_id || "document")}</code></td>` + `<td>${esc(x.message)}${x.suggestion ? `<div class=hint>→ ${esc(x.suggestion)}</div>` : ""}</td></tr>`).join("") || "<tr><td colspan=5>No findings.</td></tr>";
  const terms = a.concepts.map((x) => `<tr><td><b>${esc(x.term)}</b><small>${esc(x.id)}</small>` + (x.banned_aliases?.length ? `<div class=hint>Avoid: ${esc(x.banned_aliases.join(", "))}</div>` : "") + `</td><td>${esc(x.defined_at || "Undefined")}</td>` + `<td>${esc((a.conceptUses.get(x.id) ?? []).join(", ") || "—")}</td>` + `<td>${esc(x.depends_on?.join(", ") || "—")}</td></tr>`).join("") || "<tr><td colspan=4>No concepts.</td></tr>";
  const proseSection = a.prose ? `<section><h2>Prose Argument Summary (${esc(a.prose.profile)})</h2>
<div class=stats>
<div><b>${a.prose.metrics.blocks}</b><small>Blocks</small></div>
<div><b>${a.prose.metrics.paragraphs}</b><small>Paragraphs</small></div>
<div><b>${a.prose.metrics.claims}</b><small>Claims</small></div>
<div><b>${a.prose.metrics.evidence}</b><small>Evidence</small></div>
<div><b>${a.prose.metrics.bridges}</b><small>Bridges</small></div>
<div><b>${a.prose.metrics.cited}</b><small>Cited</small></div>
</div></section>` : "";
  return `<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Audit report — ${esc(ir.document.title)}</title><style>
:root{--paper:#faf8f4;--ink:#1b1d24;--soft:#595e6a;--quiet:#8a8f9a;--rule:rgba(27,29,36,.12);--cobalt:#2d4fd6;--vermilion:#c23b2b;--ochre:#9a6b12;font:14.5px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;color:var(--ink);background:var(--paper)}*{box-sizing:border-box}body{margin:0;padding:clamp(24px,4vw,52px) clamp(18px,5vw,64px)}main{max-width:1040px;margin:auto}header{padding-bottom:18px;border-bottom:1px solid var(--rule);margin-bottom:24px}h1{font:500 clamp(1.5rem,2.6vw,2.1rem)/1.2 "Newsreader","Songti SC",Georgia,serif;margin:0 0 6px;letter-spacing:-.02em}header p,small{color:var(--soft);margin:0;font-size:12.5px}section{margin-bottom:32px}h2{font:500 1.05rem/1.3 "Newsreader","Songti SC",Georgia,serif;margin:0 0 12px;padding-bottom:6px;border-bottom:1px solid var(--rule)}.stats{display:flex;flex-wrap:wrap;gap:14px 32px;padding:12px 0;border-bottom:1px solid var(--rule)}.stats b{display:block;font:600 22px/1.1 "Newsreader",Georgia,serif;font-variant-numeric:tabular-nums}.stats small{font-size:11px;color:var(--quiet)}.error{color:var(--vermilion)}.warning{color:var(--ochre)}.info{color:var(--cobalt)}table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:10px 10px 10px 0;border-bottom:1px solid var(--rule);overflow-wrap:anywhere}th{font-size:11px;font-weight:500;color:var(--quiet)}code{font:12px ui-monospace,SFMono-Regular,Menlo,monospace}.tag{font:600 10.5px ui-monospace,monospace;text-transform:uppercase;letter-spacing:.04em}.tag.error{color:var(--vermilion)}.tag.warning{color:var(--ochre)}.tag.info{color:var(--cobalt)}.layer{font-size:11.5px;color:var(--quiet)}.hint{margin-top:4px;font-size:12.5px;color:var(--soft)}.tree,.tree ul{list-style:none;margin:0;padding-left:16px}.tree{padding-left:0}.tree ul{border-left:1px solid var(--rule)}.node{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--rule)}.node small{display:block;color:var(--quiet);font-family:ui-monospace,monospace;font-size:11px}.node p{margin:3px 0 0;color:var(--soft);font-size:12.5px}.tags{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;align-content:flex-start}details{padding:10px 0}pre{max-height:520px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:11.5px/1.6 ui-monospace,monospace;background:rgba(27,29,36,.04);padding:14px;border-radius:4px}footer{margin-top:28px;padding-top:12px;border-top:1px solid var(--rule);color:var(--quiet);font-size:11.5px}</style>
<body><main><header><h1>${esc(ir.document.title || "Manuscript audit")}</h1><p>Manuscript IR + Prose Logic Audit · ${esc(source)} · IR ${esc(ir.ir_version)} · Profile: ${esc(a.proseProfile)} · ${esc(new Date().toISOString())}</p></header>
<section class=stats><div><b>${a.nodes.length}</b><small>Nodes</small></div><div><b>${a.concepts.length}</b><small>Concepts</small></div><div><b class=error>${counts.error}</b><small>Errors</small></div><div><b class=warning>${counts.warning}</b><small>Warnings</small></div><div><b class=info>${counts.info}</b><small>Info</small></div><div><b>${layers.structure} / ${layers.prose}</b><small>IR / Prose</small></div></section>
<p>Structure: ${checksFor(a).structure} · Evidence consistency: UNKNOWN · Semantic review: UNKNOWN</p>
${proseSection}
<section><h2>Findings</h2><table><thead><tr><th>Level</th><th>Layer</th><th>Rule</th><th>Node</th><th>Details</th></tr></thead><tbody>${issues}</tbody></table></section>
<section><h2>Logic tree</h2><ul class=tree>${tree(ir.document)}</ul></section>
<section><h2>Concept graph</h2><table><thead><tr><th>Term</th><th>Defined at</th><th>Used at</th><th>Depends on</th></tr></thead><tbody>${terms}</tbody></table></section>
<section><h2>Source IR</h2><details><summary>Show JSON snapshot</summary><pre>${esc(JSON.stringify(ir, null, 2))}</pre></details></section>
<footer>Generated locally by Manuscript IR Linter. Includes the supplied IR snapshot.</footer></main></body></html>`;
}

// src/semantic.ts
var SEMANTIC_AUDIT_SCHEMA_VERSION = "0.1.0";
var SEMANTIC_GAP_LABELS = {
  unstated_assumption: { zh: "隐含前提", en: "Unstated Assumption" },
  scope_shift: { zh: "作用域漂移", en: "Scope Shift" },
  unsupported_leap: { zh: "隐式逻辑跳步", en: "Unsupported Leap" },
  false_equivalence: { zh: "不当类比", en: "False Equivalence" },
  missing_counterargument: { zh: "缺少反例/边界", en: "Missing Counterexample" },
  exemplar_depth_gap: { zh: "范本深度断层", en: "Exemplar Depth Gap" },
  structural_disconnect: { zh: "段落衔接断裂", en: "Structural Disconnect" }
};
var VALID_ROLES = new Set(DISCOURSE_ORDER.filter((r) => r !== "unknown"));
var VALID_CATEGORIES = new Set(Object.keys(SEMANTIC_GAP_LABELS));
var VALID_SEVERITIES = new Set(["error", "warning", "info"]);
var VALID_ARC_STATUS = new Set(["aligned", "shallow", "missing"]);
function isDeepLogicAuditObject(raw) {
  return Boolean(raw) && typeof raw === "object" && raw.kind === "mil_deep_logic_audit";
}
function computeSemanticDistribution(units) {
  const counts = {
    motivation: 0,
    mechanism: 0,
    procedure: 0,
    evidence: 0,
    interpretation: 0,
    comparison: 0,
    unknown: 0,
    caveat: 0
  };
  for (const u of units) {
    if (VALID_ROLES.has(u.role)) {
      counts[u.role] += 1;
    }
  }
  const total = units.length;
  const ratios = {};
  for (const role of DISCOURSE_ORDER) {
    ratios[role] = total > 0 ? Number((counts[role] / total).toFixed(3)) : 0;
  }
  return { counts, ratios, total_units: total };
}
function computeDeepLogicStats(audit) {
  const targetUnits = audit.discourse_units.filter((u) => u.doc === "target");
  const exemplarUnits = audit.discourse_units.filter((u) => u.doc === "exemplar");
  const gapCounts = { error: 0, warning: 0, info: 0 };
  for (const g of audit.semantic_gaps) {
    gapCounts[g.severity] += 1;
  }
  return {
    target_distribution: computeSemanticDistribution(targetUnits),
    exemplar_distribution: exemplarUnits.length > 0 ? computeSemanticDistribution(exemplarUnits) : null,
    implicit_units: audit.discourse_units.filter((u) => Boolean(u.implicit)).length,
    support_edges: audit.discourse_units.reduce((sum, u) => sum + (u.supports?.length ?? 0), 0),
    weakness_annotations: audit.discourse_units.filter((u) => Boolean(u.weakness?.trim())).length,
    gap_counts: gapCounts
  };
}
function validateDeepLogicAudit(input) {
  let obj = input;
  if (typeof input === "string") {
    try {
      obj = JSON.parse(input);
    } catch (err) {
      return {
        valid: false,
        errors: [
          `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`
        ],
        audit: null,
        stats: null
      };
    }
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return {
      valid: false,
      errors: ["Root value must be a JSON object."],
      audit: null,
      stats: null
    };
  }
  const rec = obj;
  const errors = [];
  if (rec.binding !== undefined && !isBinding(rec.binding))
    errors.push("Invalid source binding");
  if (rec.kind !== "mil_deep_logic_audit") {
    errors.push(`Expected kind="mil_deep_logic_audit", got ${String(rec.kind)}.`);
  }
  if (rec.schema_version !== SEMANTIC_AUDIT_SCHEMA_VERSION) {
    errors.push(`Expected schema_version="${SEMANTIC_AUDIT_SCHEMA_VERSION}", got ${String(rec.schema_version)}.`);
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
  const units = [];
  if (!Array.isArray(rec.discourse_units) || rec.discourse_units.length === 0) {
    errors.push("discourse_units must be a non-empty array.");
  } else {
    for (let i = 0;i < rec.discourse_units.length; i += 1) {
      const raw = rec.discourse_units[i];
      if (!raw || typeof raw !== "object") {
        errors.push(`discourse_units[${i}] must be an object.`);
        continue;
      }
      const u = raw;
      const id = typeof u.id === "string" ? u.id.trim() : "";
      const doc = u.doc === "exemplar" ? "exemplar" : u.doc === "target" ? "target" : "";
      const section = typeof u.section === "string" ? u.section.trim() : "";
      const text = typeof u.text === "string" ? u.text.trim() : "";
      const role = typeof u.role === "string" ? u.role.trim() : "";
      if (!id)
        errors.push(`discourse_units[${i}].id is required.`);
      if (!doc)
        errors.push(`discourse_units[${i}].doc must be "target" or "exemplar".`);
      if (!text)
        errors.push(`discourse_units[${i}].text is required.`);
      if (!VALID_ROLES.has(role)) {
        errors.push(`discourse_units[${i}].role "${role}" invalid. Must be one of: ${[...VALID_ROLES].join(", ")}.`);
      }
      if (id && doc && text && VALID_ROLES.has(role)) {
        units.push({
          id,
          doc,
          section: section || "Body",
          text,
          role,
          implicit: Boolean(u.implicit),
          supports: Array.isArray(u.supports) ? u.supports.filter((x) => typeof x === "string" && x.trim().length > 0) : undefined,
          weakness: typeof u.weakness === "string" && u.weakness.trim() ? u.weakness.trim() : undefined
        });
      }
    }
  }
  const gaps = [];
  if (!Array.isArray(rec.semantic_gaps)) {
    errors.push("semantic_gaps must be an array.");
  } else {
    for (let i = 0;i < rec.semantic_gaps.length; i += 1) {
      const raw = rec.semantic_gaps[i];
      if (!raw || typeof raw !== "object") {
        errors.push(`semantic_gaps[${i}] must be an object.`);
        continue;
      }
      const g = raw;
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
        errors.push(`semantic_gaps[${i}].category "${category}" invalid. Must be one of: ${[...VALID_CATEGORIES].join(", ")}.`);
      }
      if (!title)
        errors.push(`semantic_gaps[${i}].title is required.`);
      if (!explanation)
        errors.push(`semantic_gaps[${i}].explanation is required.`);
      if (!fixSuggestion)
        errors.push(`semantic_gaps[${i}].fix_suggestion is required.`);
      if (VALID_SEVERITIES.has(severity) && VALID_CATEGORIES.has(category) && title && explanation && fixSuggestion) {
        gaps.push({
          id,
          severity,
          category,
          title,
          location: typeof g.location === "string" ? g.location.trim() : undefined,
          unit_ids: Array.isArray(g.unit_ids) ? g.unit_ids.filter((x) => typeof x === "string") : undefined,
          quote: typeof g.quote === "string" ? g.quote.trim() : undefined,
          explanation,
          fix_suggestion: fixSuggestion
        });
      }
    }
  }
  let arc;
  if (Array.isArray(rec.adaptation_arc)) {
    arc = [];
    for (let i = 0;i < rec.adaptation_arc.length; i += 1) {
      const a = rec.adaptation_arc[i];
      const status = typeof a?.target_status === "string" ? a.target_status : "";
      if (a && typeof a.stage === "string" && typeof a.exemplar_pattern === "string" && VALID_ARC_STATUS.has(status) && typeof a.rewrite_instruction === "string") {
        arc.push({
          stage: a.stage.trim(),
          exemplar_pattern: a.exemplar_pattern.trim(),
          target_status: status,
          rewrite_instruction: a.rewrite_instruction.trim()
        });
      } else {
        errors.push(`adaptation_arc[${i}] is malformed.`);
      }
    }
  }
  let rewrites;
  if (Array.isArray(rec.paragraph_rewrites)) {
    rewrites = [];
    for (let i = 0;i < rec.paragraph_rewrites.length; i += 1) {
      const p = rec.paragraph_rewrites[i];
      if (p && typeof p.target_section === "string" && typeof p.diagnosis === "string" && typeof p.suggested_after === "string") {
        rewrites.push({
          target_section: p.target_section.trim(),
          diagnosis: p.diagnosis.trim(),
          draft_before: typeof p.draft_before === "string" ? p.draft_before.trim() : undefined,
          suggested_after: p.suggested_after.trim(),
          factual_checks_needed: Array.isArray(p.factual_checks_needed) ? p.factual_checks_needed.filter((x) => typeof x === "string") : undefined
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
  const mode = rec.mode === "adapt" || hasExemplar || Boolean(arc?.length) ? "adapt" : "single";
  const audit = {
    binding: rec.binding,
    schema_version: SEMANTIC_AUDIT_SCHEMA_VERSION,
    kind: "mil_deep_logic_audit",
    mode,
    generated_by: typeof rec.generated_by === "string" && rec.generated_by.trim() ? rec.generated_by.trim() : undefined,
    document_title: rec.document_title.trim(),
    exemplar_title: typeof rec.exemplar_title === "string" && rec.exemplar_title.trim() ? rec.exemplar_title.trim() : undefined,
    summary: rec.summary.trim(),
    overall_logic_score: Math.round(score),
    discourse_units: units,
    semantic_gaps: gaps,
    adaptation_arc: arc,
    paragraph_rewrites: rewrites
  };
  return {
    valid: true,
    errors: [],
    audit,
    stats: computeDeepLogicStats(audit)
  };
}
var escHtml = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[c]);
function createDeepAuditReportHtml(audit, target, exemplar) {
  const stats = computeDeepLogicStats(audit);
  const roleColors = {
    motivation: "#2c55c9",
    mechanism: "#586882",
    procedure: "#1c7a7a",
    evidence: "#2f7d4c",
    interpretation: "#7a3b96",
    comparison: "#a56a16",
    unknown: "#777",
    caveat: "#b9382c"
  };
  const gapsHtml = audit.semantic_gaps.map((g) => `<div class="gap gap-${g.severity}">` + `<div class="gap-head"><span class="badge">${escHtml(g.severity.toUpperCase())}</span><span class="cat">${escHtml(SEMANTIC_GAP_LABELS[g.category].zh)}</span><strong>${escHtml(g.title)}</strong>${g.location ? `<span class="loc">${escHtml(g.location)}</span>` : ""}</div>` + (g.quote ? `<blockquote>${escHtml(g.quote)}</blockquote>` : "") + `<p>${escHtml(g.explanation)}</p>` + `<p class="fix">→ ${escHtml(g.fix_suggestion)}</p>` + `</div>`).join("");
  const renderUnits = (doc) => {
    const list = audit.discourse_units.filter((u) => u.doc === doc);
    let lastSec = "";
    return list.map((u) => {
      const secHead = u.section !== lastSec ? (lastSec = u.section, `<h4>${escHtml(u.section)}</h4>`) : "";
      const spec = DISCOURSE_SPECS[u.role];
      return secHead + `<div class="unit" style="border-left-color:${roleColors[u.role]}">` + `<div class="u-meta"><span class="u-id">${escHtml(u.id)}</span><span class="u-role" style="color:${roleColors[u.role]}">${escHtml(spec.labelZh)}</span>` + (u.implicit ? `<span class="u-imp">隐式</span>` : "") + (u.supports?.length ? `<span class="u-edge">→ 支持 ${escHtml(u.supports.join(", "))}</span>` : "") + `</div>` + `<div class="u-text">${escHtml(u.text)}</div>` + (u.weakness ? `<div class="u-weak">⚠ ${escHtml(u.weakness)}</div>` : "") + `</div>`;
    }).join("");
  };
  const rewritesHtml = (audit.paragraph_rewrites ?? []).map((rw) => `<div class="rw">` + `<h4>${escHtml(rw.target_section)}</h4>` + `<p class="muted">${escHtml(rw.diagnosis)}</p>` + (rw.draft_before ? `<div class="rw-box"><strong>原文：</strong>${escHtml(rw.draft_before)}</div>` : "") + `<div class="rw-box is-after"><strong>建议改写：</strong>${escHtml(rw.suggested_after)}</div>` + (rw.factual_checks_needed?.length ? `<div class="rw-checks"><strong>待核验事实：</strong>${rw.factual_checks_needed.map(escHtml).join("；")}</div>` : "") + `</div>`).join("");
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

// src/rules.ts
var RULE_CATALOG = [
  {
    code: "IR_ROOT_INVALID",
    layer: "structure",
    severity: "error",
    profiles: ["all"],
    titleZh: "IR 根节点无效",
    titleEn: "Invalid IR root",
    descriptionZh: "输入 IR 顶层必须是 JSON 对象。",
    descriptionEn: "The IR root must be a JSON object."
  },
  {
    code: "IR_VERSION_UNSUPPORTED",
    layer: "structure",
    severity: "error",
    profiles: ["all"],
    titleZh: "IR 版本不受支持",
    titleEn: "Unsupported IR version",
    descriptionZh: "仅支持 ir_version 为 0.1.0 或 0.2.0。",
    descriptionEn: "Expected ir_version to be 0.1.0 or 0.2.0."
  },
  {
    code: "NODE_HIERARCHY_INVALID",
    layer: "structure",
    severity: "error",
    profiles: ["all"],
    titleZh: "节点层级错误",
    titleEn: "Invalid node hierarchy",
    descriptionZh: "文档树必须严格遵循 book > chapter > section > paragraph 嵌套。",
    descriptionEn: "Nodes must follow strict book > chapter > section > paragraph nesting."
  },
  {
    code: "NODE_ID_DUPLICATE",
    layer: "structure",
    severity: "error",
    profiles: ["all"],
    titleZh: "节点 ID 重复",
    titleEn: "Duplicate node ID",
    descriptionZh: "同一文档中出现重复节点 ID。",
    descriptionEn: "Two or more nodes share the same id."
  },
  {
    code: "CONCEPT_UNDEFINED",
    layer: "structure",
    severity: "error",
    profiles: ["all"],
    titleZh: "概念缺少定义位置",
    titleEn: "Concept lacks definition",
    descriptionZh: "概念未指定 defined_at 节点。",
    descriptionEn: "Concept has no defined_at location."
  },
  {
    code: "CONCEPT_USED_BEFORE_DEFINITION",
    layer: "structure",
    severity: "error",
    profiles: ["all"],
    titleZh: "概念先用后定义",
    titleEn: "Concept used before definition",
    descriptionZh: "阅读顺序中，节点在概念 defined_at 之前就引用了该概念。",
    descriptionEn: "A concept is referenced in concepts_used earlier than its defined_at node."
  },
  {
    code: "CONCEPT_DEPENDENCY_ORDER",
    layer: "structure",
    severity: "error",
    profiles: ["all"],
    titleZh: "前置概念定义过晚",
    titleEn: "Prerequisite defined too late",
    descriptionZh: "概念所依赖的前置概念在其之后才定义。",
    descriptionEn: "A prerequisite in depends_on is defined later in reading order than its dependent."
  },
  {
    code: "CONCEPT_DEPENDENCY_CYCLE",
    layer: "structure",
    severity: "error",
    profiles: ["all"],
    titleZh: "概念依赖成环",
    titleEn: "Concept dependency cycle",
    descriptionZh: "概念 depends_on 依赖图存在循环。",
    descriptionEn: "Concepts form a cyclic prerequisite chain."
  },
  {
    code: "SIBLING_EDGE_NOT_SIBLING",
    layer: "structure",
    severity: "error",
    profiles: ["all"],
    titleZh: "衔接边目标非同级节点",
    titleEn: "Edge target is not a sibling",
    descriptionZh: "edges_to_siblings 指向了不同父节点或自身。",
    descriptionEn: "An edges_to_siblings link points outside the source node's sibling group or to itself."
  },
  {
    code: "PROMISE_FULFILLED_BEFORE_MADE",
    layer: "structure",
    severity: "error",
    profiles: ["all"],
    titleZh: "承诺在提出前被兑现",
    titleEn: "Promise fulfilled before made",
    descriptionZh: "承诺在 promises_made 之前就被标记为兑现。",
    descriptionEn: "A promise appears in promises_fulfilled before its introducing node."
  },
  {
    code: "BANNED_ALIAS_USED",
    layer: "structure",
    severity: "warning",
    profiles: ["all"],
    titleZh: "使用了禁用术语别名",
    titleEn: "Banned alias used",
    descriptionZh: "节点正文、标题或使命中出现了概念声明的 banned_aliases。",
    descriptionEn: "Node text, title, or mission contains a term listed in Concept.banned_aliases."
  },
  {
    code: "PROMISE_UNFULFILLED",
    layer: "structure",
    severity: "warning",
    profiles: ["all"],
    titleZh: "存在悬空承诺",
    titleEn: "Unfulfilled promise",
    descriptionZh: "前文立下的承诺在全文未记录兑现节点。",
    descriptionEn: "A promise introduced in promises_made has no matching promises_fulfilled."
  },
  {
    code: "PROMISE_CROSSES_SCOPE",
    layer: "structure",
    severity: "warning",
    profiles: ["all"],
    titleZh: "承诺跨作用域兑现",
    titleEn: "Promise crosses scope",
    descriptionZh: "承诺在引入它的节点子树之外才被兑现。",
    descriptionEn: "A promise is only fulfilled outside the subtree of its introducing node."
  },
  {
    code: "SCOPE_JUMP",
    layer: "structure",
    severity: "warning",
    profiles: ["all"],
    titleZh: "作用域跳变缺少过渡",
    titleEn: "Scope jump without transition",
    descriptionZh: "节点 scope 发生变化但未提供 transition 说明。",
    descriptionEn: "Node scope changes relative to prior reading order without a transition note."
  },
  {
    code: "CONCEPT_LOAD_HIGH",
    layer: "structure",
    severity: "warning",
    profiles: ["all"],
    titleZh: "单节点新概念过载",
    titleEn: "High concept load",
    descriptionZh: "单个节点引入的新概念数量超过 max_new_concepts_per_node 阈值。",
    descriptionEn: "A single node defines more concepts than max_new_concepts_per_node."
  },
  {
    code: "ABSTRACT_STREAK",
    layer: "structure",
    severity: "warning",
    profiles: ["all"],
    titleZh: "连续抽象/推导过长",
    titleEn: "Abstract paragraph streak",
    descriptionZh: "连续 abstract/derivation 段落超过 max_abstract_streak 且缺少案例缓冲。",
    descriptionEn: "Consecutive abstract or derivation paragraphs exceed max_abstract_streak without an example."
  },
  {
    code: "CONCEPT_UNUSED",
    layer: "structure",
    severity: "info",
    profiles: ["all"],
    titleZh: "概念未被引用",
    titleEn: "Unused concept",
    descriptionZh: "概念已定义但全文既无引用也无其他概念依赖它。",
    descriptionEn: "A defined concept is never referenced in concepts_used or depends_on."
  },
  {
    code: "PROSE_EVIDENCE_GAP",
    layer: "prose",
    severity: "warning",
    profiles: ["balanced", "logic", "technical"],
    titleZh: "观点缺少可核验依据",
    titleEn: "Claim lacks verifiable evidence",
    descriptionZh: "段落包含结论或建议词，但附近未出现样本、指标、实验或引用。",
    descriptionEn: "Claim or recommendation appears with no nearby metric, sample, experiment, or citation."
  },
  {
    code: "PROSE_CAUSAL_JUMP",
    layer: "prose",
    severity: "warning",
    profiles: ["balanced", "logic", "technical"],
    titleZh: "因果/结论推理跳步",
    titleEn: "Causal bridge jump",
    descriptionZh: "使用因果或结论连接词（因此/所以/Therefore），但缺少支撑步骤或证据。",
    descriptionEn: "Causal or conclusion connector links statements without explicit supporting evidence."
  },
  {
    code: "PROSE_TOPIC_DRIFT",
    layer: "prose",
    severity: "warning",
    profiles: ["balanced", "logic", "technical"],
    titleZh: "段落可能存在主题漂移",
    titleEn: "Possible topic drift",
    descriptionZh: "长段落后续句与段首中心句共享关键词过少。",
    descriptionEn: "Later sentences in a long paragraph share very few key terms with the opening sentence."
  },
  {
    code: "PROSE_VAGUE_WORDING",
    layer: "prose",
    severity: "warning",
    profiles: ["balanced", "technical"],
    titleZh: "宽泛修饰语缺少边界",
    titleEn: "Vague wording needs bounds",
    descriptionZh: "包含“显著/赋能/significantly/seamlessly”等缺乏指标或边界的修饰词。",
    descriptionEn: "Broad intensifiers appear without concrete metrics, scope, or constraints."
  },
  {
    code: "PROSE_REFERENCE_GAP",
    layer: "prose",
    severity: "warning",
    profiles: ["technical"],
    titleZh: "外部引用缺少可追溯出处",
    titleEn: "Untraceable citation",
    descriptionZh: "提及报告、研究或官方来源，但缺少 URL 或引文标记。",
    descriptionEn: "References a report, study, or official source without a URL or citation marker."
  },
  {
    code: "PROSE_AMBIGUOUS_PRONOUN",
    layer: "prose",
    severity: "info",
    profiles: ["balanced", "logic", "technical"],
    titleZh: "段首代词指代不明",
    titleEn: "Ambiguous leading pronoun",
    descriptionZh: "段首以裸代词开头，缺少清晰先行词。",
    descriptionEn: "Paragraph opens with a bare pronoun lacking an explicit referent."
  },
  {
    code: "PROSE_DUPLICATE_CLAIM",
    layer: "prose",
    severity: "info",
    profiles: ["balanced", "logic", "technical"],
    titleZh: "相近结论重复出现",
    titleEn: "Duplicate claim",
    descriptionZh: "段首结论与前文高度重复，未提供新依据。",
    descriptionEn: "Claim closely repeats an earlier paragraph without adding new evidence."
  },
  {
    code: "PROSE_NUMBER_FORMAT",
    layer: "prose",
    severity: "info",
    profiles: ["technical"],
    titleZh: "数字格式或范围单位提示",
    titleEn: "Number format or range unit",
    descriptionZh: "四位以上数字未加千分位，或数字范围缺少明确单位。",
    descriptionEn: "Large numbers lack grouping separators or numeric ranges omit units."
  },
  {
    code: "PROSE_TEMPLATE_TONE",
    layer: "prose",
    severity: "info",
    profiles: ["balanced", "technical"],
    titleZh: "模板化铺垫表达",
    titleEn: "Stock filler phrasing",
    descriptionZh: "包含“总的来说/值得注意的是/It is worth noting”等铺垫词，仅作克制提醒。",
    descriptionEn: "Stock filler transition detected; surfaced conservatively as an optional review prompt."
  }
];

// src/index.ts
function looksLikeIRJson(text) {
  const trimmed = text.trim();
  return trimmed.startsWith("{") && trimmed.endsWith("}");
}
function analyzeInput(input, options = {}) {
  const mode = options.mode ?? "auto";
  if (typeof input !== "string") {
    const result2 = analyzeManuscript(input, options);
    return { ir: input, result: result2, inputKind: "ir" };
  }
  if (mode === "ir" || mode === "auto" && looksLikeIRJson(input)) {
    try {
      const parsed = JSON.parse(input);
      const result2 = analyzeManuscript(parsed, options);
      const ir2 = parsed && typeof parsed === "object" && "document" in parsed ? parsed : markdownToIR("", { profile: options.proseProfile });
      return { ir: ir2, result: result2, inputKind: "ir" };
    } catch (err) {
      if (mode === "ir") {
        throw err;
      }
    }
  }
  if (mode === "latex" || mode === "auto" && looksLikeLatex(input)) {
    const ir2 = latexToIR(input, {
      title: options.title,
      profile: options.proseProfile ?? "balanced",
      checkMission: options.checkMission ?? false,
      sectionFilter: options.sectionFilter
    });
    const result2 = analyzeManuscript(ir2, {
      proseProfile: options.proseProfile ?? ir2.analysis?.prose_profile,
      checkMission: options.checkMission ?? ir2.analysis?.check_mission
    });
    return { ir: ir2, result: result2, inputKind: "latex" };
  }
  const mdOptions = {
    title: options.title,
    profile: options.proseProfile ?? "balanced",
    checkMission: options.checkMission ?? false
  };
  const ir = markdownToIR(input, mdOptions);
  const result = analyzeManuscript(ir, {
    proseProfile: options.proseProfile ?? ir.analysis?.prose_profile,
    checkMission: options.checkMission ?? ir.analysis?.check_mission
  });
  return { ir, result, inputKind: "markdown" };
}

// src/adapt-sample.ts
var ADAPT_SAMPLE_ZH = {
  exemplarName: "TrustLLM 第六章 · 实践与应用 (HalluLLM 范本)",
  targetName: "TrustLLM 第七章 · 实践与应用 (MarkSec 当前稿)",
  exemplarText: `\\section{实践与应用}
前文介绍的幻觉检测与缓解方法，需要结合模型实际生成的回答，才能观察检测信号与推理干预效果。本节以配套的 HalluLLM 工具包\\footnote{\\url{https://github.com/ZJU-TrustAID/HalluLLM}}为例，演示从安装、代码调用到在线演示的完整流程。

\\subsection{工具包简介及安装}
HalluLLM 涵盖白盒检测（MTP、LNTP、词元熵、EigenScore）与黑盒检测（FActScore、P(True)、语义熵、SelfCheck），这些方法对应\\autoref{sec:hallucination-detection} 的介绍；缓解方法包含 DoLa、ITI（见\\autoref{sec:factuality-decoding}）、CAD（见\\autoref{sec:faithfulness-decoding}）与 CoVe。

\\mypara{工具包安装}
工具包需要 Python 3.10 或以上版本。获取源码后安装依赖：
\\begin{lstlisting}
git clone https://github.com/ZJU-TrustAID/HalluLLM.git
cd HalluLLM
python -m pip install -e ".[all]"
\\end{lstlisting}

HalluLLM 提供代码调用与在线演示两种功能：代码调用支持命令行与 Python 包，在线演示包含预设回放与实时模型两种模式。

\\subsection{代码调用功能}
\\mypara{命令行调用}
从命令行入口可分别调用检测和缓解方法：
\\begin{lstlisting}
hallullm detect --method mtp --model Qwen/Qwen2.5-1.5B-Instruct --prompt "请介绍蓝鲸的食性。" --device auto
hallullm mitigate --method dola --model Qwen/Qwen2.5-1.5B-Instruct --prompt "请介绍蓝鲸的食性。" --device auto
\\end{lstlisting}

检测命令默认输出 Markdown 报告，以下是一次运行的输出示例：
\\begin{lstlisting}
# Hallucination detection report
- **risk**: 0.7925
- **score**: 0.2075
- **is_hallucinated** (threshold=0.5): True
| method | signal | level | risk | score |
| mtp | generation_confidence | response | 0.7925 | 0.2075 |
\\end{lstlisting}
其中 score 为最低词元概率，risk 为换算风险信号；is_hallucinated 并不能代替事实核验。

除单次调用外，工具包还支持在数据集上进行批量评估，并使用 --checkpoint 与 --resume 保存可恢复进度：
\\begin{lstlisting}
hallullm detect benchmark --dataset example.jsonl --method mtp --checkpoint runs/mtp.checkpoint.json --out runs/mtp.json
\\end{lstlisting}

工具包还提供阈值校准功能，在 validation_risks.jsonl 上确定阈值并在 heldout_risks.jsonl 上评估：
\\begin{lstlisting}
hallullm calibrate --scores validation_risks.jsonl --score-name mtp --method threshold --evaluation-scores heldout_risks.jsonl --out runs/mtp-calibration.json
\\end{lstlisting}

\\mypara{Python 包调用}
也可以在 Python 中调用 Detector 与 Mitigator 并保存完整 JSON 报告：
\\begin{lstlisting}
from hallullm.detection import Detector
detector = Detector(method="mtp", model="Qwen/Qwen2.5-1.5B-Instruct")
report = detector.detect("请介绍蓝鲸的食性。")
report.save("detection_report.json")
print(report)
\\end{lstlisting}
终端摘要示例：
\\begin{lstlisting}
Detection result 1/1
Methods: mtp
Response: 蓝鲸主要以海藻为食。
Score: 0.2075 | Risk: 0.7925
Threshold decision: True (threshold 0.5)
\\end{lstlisting}

\\subsection{在线演示功能}
完成安装后运行以下命令启动前端在线演示界面（如\\autoref{fig:chapter7-demo} 所示）：
\\begin{lstlisting}
python web_demo/server.py
\\end{lstlisting}
\\begin{figure}
\\caption{在线演示界面。}
\\end{figure}
在线演示提供预设回放和实时模型两种模式。

\\subsubsection{环境配置}
如\\autoref{fig:chapter7-environment} 所示，工作台支持配置计算设备、精度 dtype、随机种子、空闲释放显存与本地/HuggingFace 模型路径，并可点击校验模型。
\\begin{figure}
\\caption{环境配置界面。}
\\end{figure}

\\subsubsection{语义熵检测方法}
\\mypara{运行语义熵检测}
输入「请介绍蓝鲸的食性。」，选择语义熵并将样本数设为 4 后开始检测。
\\mypara{查看检测结果}
以配套的蓝鲸预设回放为例，五条回答分为三个语义簇，比例为 0.2、0.6、0.2，语义熵约 1.371 比特，归一化风险分数 0.590 超过阈值 0.5。真实模型的聚类与分数应以实际运行结果为准。
\\begin{figure}
\\caption{语义熵检测结果界面。}
\\end{figure}

\\subsubsection{上下文感知解码方法}
\\mypara{运行上下文感知解码}
固定模型与世界杯上下文，将对比强度 $\\alpha$ 依次设为 0、0.5 和 1.0，比较基线回答与缓解后回答的变化。
\\mypara{查看缓解结果}
预设回放展示基线回答「两次」被修正为「三次」，与上下文三个年份一致。
\\begin{figure}
\\caption{CAD 缓解结果界面。}
\\end{figure}`,
  targetText: `\\section{实践与应用}
将前面的水印方法用于文本生成，需要把嵌入算法接入模型的解码过程，并用对应的检测规则读取生成文本中的信号。本节以 MarkSec 工具包\\cite{li2026marksec}为例，演示带水印文本的生成与检测，采用 KGW 红绿水印演示配置、嵌入、检测与强度对照。

\\subsection{准备模型与水印配置}
KGW 在每一步采样前调整候选词元分数，运行环境需允许程序读取和修改模型输出分数。首先固定模型、分词器与生成设置，再指定密钥 $K$、绿名单比例 $\\gamma=0.25$、偏置强度 $\\delta=2.0$ 与前缀长度 $h=1$。将配置保存为 kgw-teaching.json，安装运行依赖后即可运行后续 Python 代码；hash_key 为公开示例值，实际部署需另行管理密钥。
\\begin{lstlisting}
{
  "algorithm_name": "KGW",
  "backend": "marksec_native_v1",
  "gamma": 0.25, "delta": 2.0,
  "hash_key": 15485863,
  "prefix_length": 1,
  "z_threshold": 4.0
}
\\end{lstlisting}

\\subsection{在生成过程中嵌入水印}
带水印生成接口对应\\autoref{eq:kgw_logit} 和\\autoref{fig:kgw_mechanism} 中的生成端。对同一提示词分别调用带水印与无水印接口，得到 $x_w$ 与 $x_0$：
\\begin{lstlisting}
from transformers import set_seed
from src.watermark import load_watermark

wm = load_watermark(algorithm_name="KGW", algorithm_config_path="kgw-teaching.json", model=model, tokenizer=tokenizer)
set_seed(42)
full_w = wm.generate_watermarked_text(prompt)
set_seed(42)
full_0 = wm.generate_unwatermarked_text(prompt)
\\end{lstlisting}
完整实验还应保存生成文本、模型版本、配置与随机种子，不能只凭一次生成判断水印性能。

\\subsection{检测水印并解释结果}
获得 $x_w$ 与 $x_0$ 后，分别调用检测接口：
\\begin{lstlisting}
result_w = wm.detect_watermark(x_w)
result_0 = wm.detect_watermark(x_0)
print(result_w)
print(result_0)
\\end{lstlisting}
检测器按\\autoref{eq:kgw_zscore} 计算 $z$ 值。score 为 $z$ 值，num_tokens_scored 为有效词元数，num_green_tokens 为绿名单命中数，is_watermarked 给出阈值判定。示例配置采用阈值 4 展示判定过程；若要在实际应用中控制误报率，需要另取无水印文本校准阈值，并在独立数据上检验。

\\subsection{比较嵌入强度与可检测性}
完成一次生成与检测后，可以固定提示词集合和其他设置，逐步调整 $\\delta$，重复生成 $x_w$ 与无水印对照 $x_0$。较大的 $\\delta$ 提高可检测性但也改变词语选择，需同时检查回答正确性与自然度。

文本长度提供了另一组对照，可以固定密钥与嵌入强度比较不同续写长度下的检测结果，不能仅凭单个样本的分数高低确定参数优劣。`
};

// src/deep-sample.ts
var DEEP_AUDIT_SAMPLE_ZH = {
  schema_version: "0.1.0",
  kind: "mil_deep_logic_audit",
  mode: "adapt",
  generated_by: "MIL Deep Semantic Protocol (MCP + Skill 示例 · TrustLLM Ch.6 vs Ch.7)",
  document_title: "TrustLLM 第七章 · 实践与应用 (MarkSec 原稿)",
  exemplar_title: "TrustLLM 第六章 · 实践与应用 (HalluLLM 范本)",
  summary: "相比第六章范本完整的「理论回指 → 安装与多入口 → 单次调用+实测输出+字段解读 → 批量评测/校准 → 交互工作台+可复现案例 → 参数梯度权衡 → 安全边界」闭环，第七章原稿目前只完成了单一 Python 片段与 KGW 强度定性讨论，存在 4 处纯规则无法察觉的深层逻辑断层：缺少实测输出验证闭环、未区分预设回放与实时模型的复现边界、未将 MarkSec 支持的多类水印/擦除方法回指前文理论小节、以及将单次 δ 调参混同为系统性质量-鲁棒性评估。",
  overall_logic_score: 52,
  discourse_units: [
    {
      id: "E1",
      doc: "exemplar",
      section: "实践与应用 · 导语",
      text: "前文介绍的幻觉检测与缓解方法，需要结合模型实际生成的回答，才能观察检测信号与推理干预效果。",
      role: "motivation",
      implicit: false
    },
    {
      id: "E2",
      doc: "exemplar",
      section: "实践与应用 · 导语",
      text: "本节以配套的 HalluLLM 工具包 (https://github.com/ZJU-TrustAID/HalluLLM) 为例，演示从安装、代码调用到在线演示的完整流程。",
      role: "motivation",
      supports: ["E1"]
    },
    {
      id: "E3",
      doc: "exemplar",
      section: "工具包简介及安装",
      text: "HalluLLM 涵盖白盒检测（MTP、LNTP、词元熵、EigenScore）与黑盒检测（FActScore、P(True)、语义熵、SelfCheck），对应前文检测小节；缓解方法包含 DoLa、ITI、CAD 与 CoVe。",
      role: "mechanism",
      supports: ["E2"]
    },
    {
      id: "E4",
      doc: "exemplar",
      section: "代码调用 · 命令行与实测输出",
      text: "从命令行入口可分别调用检测和缓解方法，检测命令默认输出 Markdown 报告并给出一次运行的真实输出示例。",
      role: "procedure",
      supports: ["E3"]
    },
    {
      id: "E5",
      doc: "exemplar",
      section: "代码调用 · 命令行与实测输出",
      text: "其中 score 为最低词元概率，risk 为换算风险信号；is_hallucinated 并不能代替事实核验。",
      role: "interpretation",
      implicit: true,
      supports: ["E4"]
    },
    {
      id: "E6",
      doc: "exemplar",
      section: "代码调用 · 批量评估与阈值校准",
      text: "工具包支持在数据集上批量评估（--checkpoint / --resume），并在 validation_risks.jsonl 上确定阈值后再于 heldout_risks.jsonl 上独立评估。",
      role: "procedure",
      supports: ["E5"]
    },
    {
      id: "E7",
      doc: "exemplar",
      section: "在线演示功能 · 蓝鲸案例",
      text: "以配套的蓝鲸预设回放为例，五条回答分为三个语义簇（0.2、0.6、0.2），语义熵约 1.371 比特，归一化风险分数 0.590 超过阈值 0.5。",
      role: "evidence",
      supports: ["E3"]
    },
    {
      id: "E8",
      doc: "exemplar",
      section: "在线演示功能 · 蓝鲸案例",
      text: "真实模型的聚类与分数应以实际运行结果为准。",
      role: "caveat",
      supports: ["E7"]
    },
    {
      id: "E9",
      doc: "exemplar",
      section: "在线演示功能 · CAD 强度对比",
      text: "固定模型与世界杯上下文，将对比强度 α 依次设为 0、0.5 和 1.0，预设回放展示基线回答「两次」被修正为「三次」，与上下文三个年份一致。",
      role: "comparison",
      supports: ["E3"]
    },
    {
      id: "T1",
      doc: "target",
      section: "实践与应用 · 导语",
      text: "将前面的水印方法用于文本生成，需要把嵌入算法接入模型的解码过程，并用对应的检测规则读取生成文本中的信号。",
      role: "motivation",
      implicit: true,
      weakness: "隐含了「只需一个最小生成-检测脚本即可代表实践应用」的前提，未预告工具包的安装、CLI、批量评测与擦除对照完整路径。"
    },
    {
      id: "T2",
      doc: "target",
      section: "实践与应用 · 导语",
      text: "本节以 MarkSec 工具包为例，演示带水印文本的生成与检测，采用 KGW 红绿水印演示配置、嵌入、检测与强度对照。",
      role: "motivation",
      supports: ["T1"],
      weakness: "未说明 MarkSec 除 KGW 外还覆盖无偏水印（UW/DiPmark）与擦除评估，导致工具包全景与前文 7.2–7.4 脱节。"
    },
    {
      id: "T3",
      doc: "target",
      section: "准备模型与水印配置",
      text: "KGW 在每一步采样前调整候选词元的分数，因此需要访问模型的 logits 与词表映射，并保存包含 gamma、delta、z_threshold 的 JSON 配置。",
      role: "mechanism",
      supports: ["T2"],
      weakness: "直接跳入配置文件编写，缺少 Python 版本要求、源码安装与设备/显存前置条件。"
    },
    {
      id: "T4",
      doc: "target",
      section: "生成与检测带水印文本",
      text: "配置就绪后，通过 load_watermark 加载算法实例，调用 generate_watermarked_text 与 detect_watermark 完成生成与检测。",
      role: "procedure",
      supports: ["T3"],
      weakness: "代码贴出后直接结束，既没有真实的终端/JSON 输出样例，也没有逐字段解释 z_score、num_tokens_scored 与阈值判定关系。"
    },
    {
      id: "T5",
      doc: "target",
      section: "观察嵌入强度与可检测性的权衡",
      text: "保持提示词、模型和 γ=0.5 不变，依次将偏置强度 δ 设为 0、0.5、1.0 和 2.0，可以看到检测分数逐步上升，同时语言流畅度可能出现波动。",
      role: "comparison",
      implicit: true,
      supports: ["T4"],
      weakness: "声称「可以看到检测分数逐步上升」却未给出任何实测 z_score / p_value 数值对照，属于无实证支撑的推演跳步。"
    },
    {
      id: "T6",
      doc: "target",
      section: "观察嵌入强度与可检测性的权衡",
      text: "单个样本的检测分数不能代替系统性的鲁棒性与质量评估，且短文本或强改写会削弱统计信号。",
      role: "caveat",
      supports: ["T5"]
    }
  ],
  semantic_gaps: [
    {
      id: "SG-1",
      severity: "error",
      category: "unsupported_leap",
      title: "「可以看到检测分数逐步上升」缺乏实测输出与数值证据",
      location: "观察嵌入强度与可检测性的权衡",
      unit_ids: ["T4", "T5"],
      quote: "依次将偏置强度 δ 设为 0、0.5、1.0 和 2.0，可以看到检测分数逐步上升",
      explanation: "虽然文字形式上完成了「参数梯度对比」动作，但整节没有任何一次真实运行输出或具体 z_score / p_value 数值，读者无法验证公式与代码输出之间的对应关系。",
      fix_suggestion: "紧跟调用代码插入一次真实 JSON/终端输出片段（如 MarkSec 实测 z_score、green_fraction、num_scored_tokens），并用 1-2 句逐字段回指前文公式。"
    },
    {
      id: "SG-2",
      severity: "error",
      category: "exemplar_depth_gap",
      title: "工具包能力覆盖与前文理论章节（7.2 / 7.3 / 7.4）断裂",
      location: "实践与应用 · 导语",
      unit_ids: ["T2", "E3"],
      quote: "采用 KGW 红绿水印演示配置、嵌入、检测与强度对照。",
      explanation: "第六章范本先用一段方法全景矩阵把白盒/黑盒检测与四类缓解方法逐一回指到前文各小节，再展开具体演示；第七章原稿只提 KGW，使 7.3 无偏水印（UW/DiPmark）与 7.4 水印擦除攻击在实践节完全隐身。",
      fix_suggestion: "在导语后新增「工具包简介及安装」小节，列出 MarkSec 支持的打分阶段水印、概率重加权水印及擦除/评测模块，并用 \\autoref 回指 7.2、7.3、7.4。"
    },
    {
      id: "SG-3",
      severity: "warning",
      category: "unstated_assumption",
      title: "隐含了「固定单阈值即可推广到任意文本长度与模型」的前提",
      location: "准备模型与水印配置",
      unit_ids: ["T3", "E6"],
      quote: "保存包含 gamma、delta、z_threshold 的 JSON 配置。",
      explanation: "固定写入 z_threshold 却未像第六章那样说明如何在无水印验证集上校准目标误报率（FPR）对应的阈值，容易让读者误以为默认阈值在所有模型与长度下通用。",
      fix_suggestion: "补充「批量评测与阈值校准」小节，说明基于验证集无水印样本确定阈值并在独立测试集上计算检出率与质量约束攻击成功率（QSR）的流程。"
    },
    {
      id: "SG-4",
      severity: "warning",
      category: "scope_shift",
      title: "缺少「命令行 / Python / 交互工作台」分层入口与可复现回放说明",
      location: "全节结构",
      unit_ids: ["T1", "E4", "E7"],
      explanation: "第六章将实践分为「代码调用（CLI + Python + 批量/校准）」与「在线交互工作台（预设回放 vs 实时模型）」两级入口，兼顾无 GPU 读者与工程复现；第七章仅给出一段 Python 脚本，无 GPU 读者无法复现。",
      fix_suggestion: "参照第六章拆分结构：先给 CLI（marksec-toolkit generate/detect/scrub）与 Python 接口，再补充交互工作台与预设回放案例（并提醒真实模型结果以实际运行为准）。"
    }
  ],
  adaptation_arc: [
    {
      stage: "1. 理论桥接与方法全景回指",
      exemplar_pattern: "交代配套仓库链接，列表式映射工具包方法到前文各理论小节（\\autoref）",
      target_status: "shallow",
      rewrite_instruction: "补齐 MarkSec 仓库说明与方法全景，明确回指 7.2（KGW）、7.3（UW/DiPmark）、7.4（擦除与 QSR）。"
    },
    {
      stage: "2. 环境依赖与多入口总览",
      exemplar_pattern: "交代 Python 版本、clone/install 命令，区分 CLI / Python / Web 演示入口",
      target_status: "missing",
      rewrite_instruction: "增加可复制执行的安装命令块，并清晰区分命令行工具、批量配置脚本、Python SDK 与 Web 演示服务。"
    },
    {
      stage: "3. 单次调用 → 真实输出 → 逐字段解读",
      exemplar_pattern: "每段核心调用紧跟真实输出块，逐字段解释并附防误读边界句",
      target_status: "shallow",
      rewrite_instruction: "在生成/检测/擦除命令后贴入 MarkSec 真实 JSON 摘要，逐字段解释 z_score / score_value / is_watermarked。"
    },
    {
      stage: "4. 批量数据集评测与阈值校准",
      exemplar_pattern: "给出批量配置/续跑命令及验证集校准 → 测试集独立评估流程",
      target_status: "missing",
      rewrite_instruction: "补充 marksec -g configs/general.yaml -c ... 批量评测入口及基于无水印验证集控制误报率的阈值校准说明。"
    },
    {
      stage: "5. 交互工作台与具体案例拆解",
      exemplar_pattern: "启动 Web 演示，展示配置截图与固定样例的「操作 → 数值拆解 → 参数梯度对比」",
      target_status: "missing",
      rewrite_instruction: "补充 MarkSec Web 演示（预设回放 + 实时模型）及蓝鲸样例在 KGW（擦除前后 z_score 变化）与 UW 下的具体数值拆解。"
    }
  ],
  paragraph_rewrites: [
    {
      target_section: "生成与检测带水印文本（补齐输出与解读闭环）",
      diagnosis: "原稿贴完代码即结束，缺少真实终端输出块及字段含义解读。",
      draft_before: "配置就绪后，通过 load_watermark 加载算法实例，调用 generate_watermarked_text 与 detect_watermark 完成生成与检测。",
      suggested_after: "运行 `marksec-toolkit generate` 与 `marksec-toolkit detect` 后，终端返回结构化检测摘要（包含 `z_score`、`green_fraction`、`num_scored_tokens` 与 `is_watermarked`）。其中 `z_score` 对应前文红绿词表比例检验统计量，仅当有效计分词元数足够且统计量超过校准阈值时才判为带水印；单次高分反映统计偏离显著，但不能单独作为绝对归属证明。",
      factual_checks_needed: [
        "核对 MarkSec 实际安装后的 CLI 子命令名与参数名（如 marksec-toolkit generate / detect / scrub）",
        "粘贴一条实际运行的真实 JSON 输出片段（避免手编 z_score 数值）"
      ]
    },
    {
      target_section: "观察嵌入强度与可检测性的权衡（补齐实测对比）",
      diagnosis: "原稿仅定性描述 δ 增大后分数上升，缺少具体样本上的实测前后对照与擦除对比。",
      draft_before: "保持提示词、模型和 γ=0.5 不变，依次将偏置强度 δ 设为 0、0.5、1.0 和 2.0，可以看到检测分数逐步上升，同时语言流畅度可能出现波动。",
      suggested_after: "固定提示词与基础模型，在配套预设回放样例上对比嵌入与擦除前后的检测统计量：在 KGW 设置下，未受攻击时 `z_score` 为 5.0932（明显高于阈值），经大语言模型改写擦除后下降至 1.6733；进一步沿 δ 梯度扫描时，可同步观察检出统计量上升与文本重复度/流畅度变化之间的权衡。",
      factual_checks_needed: [
        "确认预设回放文件 whales-zh-KGW-LLMP.json 中的精确 z_score（5.0932 -> 1.6733）与对应阈值设置",
        "如增加 δ=0/0.5/1.0/2.0 实测表，需在真实 GPU 上运行记录后再填入正文"
      ]
    }
  ]
};
// examples/trustllm-watermark-zh.json
var trustllm_watermark_zh_default = {
  ir_version: "0.2.0",
  document: {
    id: "trustllm-ch7",
    kind: "book",
    title: "TrustLLM 第七章：生成内容溯源（文本水印节选）",
    mission: "系统建立大语言模型文本水印的分类框架、核心机制与对抗安全边界。",
    scope: "生成内容溯源背景与水印体系总览",
    children: [
      {
        id: "ch-foundations",
        kind: "chapter",
        title: "7.1 生成内容溯源基础",
        mission: "界定来源核验与事实核查的边界，并说明为何文本场景重点采用主动水印。",
        scope: "生成内容溯源背景与水印体系总览",
        edges_to_siblings: [
          {
            to_id: "ch-scoring",
            relation: "builds_on",
            anchor: "由于文本在传播中极易丢失外部元数据，下文转入推理调控型水印"
          }
        ],
        children: [
          {
            id: "sec-provenance",
            kind: "section",
            title: "需求、挑战与技术路线",
            mission: "对比来源元数据、指纹检测与主动水印标识的适用边界。",
            promises_made: [
              {
                id: "promise-attack-diagram",
                text: "在攻击章节补全窃取—擦除—伪造三者关系图并统一质量约束评测口径。"
              }
            ],
            children: [
              {
                id: "p-risks",
                kind: "paragraph",
                title: "来源核验与事实核查的区分",
                mission: "明确来源核验关注生成主体与传播轨迹，而非替代事实核查。",
                density_type: "abstract",
                scope: "生成内容溯源背景与水印体系总览",
                text: "大模型的发展降低了文本、图像、音频和视频的生产成本，也使生成内容更容易被滥用于虚假信息传播与身份冒用。面对内容越来越逼真且外部记录极易丢失的双重困境，我们需要明确区分事实核查与来源核验：前者验证客观真相，后者核验内容由谁生成以及是否经过后续修改。中国《人工智能生成合成内容标识办法》与欧盟《人工智能法案》均已对生成内容的显式与隐式标识提出明确要求。"
              },
              {
                id: "p-routes",
                kind: "paragraph",
                title: "三种溯源路线对比",
                mission: "比较来源元数据（C2PA）、指纹检测（DetectGPT）与主动水印标识。",
                density_type: "summary",
                scope: "生成内容溯源背景与水印体系总览",
                text: "现有溯源方案可分为来源元数据、指纹检测与水印标识三类。C2PA 等来源元数据方案通过数字签名保护记录，但文本在复制粘贴与跨平台转载中极易丢失外部记录；DetectGPT 等被动指纹检测无须预先嵌入，却容易受模型分布变化与释义改写影响；主动水印标识在生成过程中嵌入密钥控制的统计信号，能够在保持语言流畅度的同时提供可核验的来源证据。"
              }
            ]
          }
        ]
      },
      {
        id: "ch-scoring",
        kind: "chapter",
        title: "7.2 基于打分阶段的水印",
        mission: "以 KGW 为主线剖析红绿名单构造、打分偏置与 z 统计量检测。",
        scope: "打分阶段 · 红绿词表偏置",
        transition: "明确三类溯源路线后，本章从最典型的推理调控路线——打分阶段红绿水印切入。",
        edges_to_siblings: [
          {
            to_id: "ch-probability",
            relation: "contrasts",
            anchor: "打分偏置会改变原始分布，下文转向无偏重加权"
          }
        ],
        children: [
          {
            id: "sec-kgw",
            kind: "section",
            title: "KGW 红绿水印机制",
            mission: "说明动态红绿名单划分、正向偏置 δ 与四词元数值例子。",
            children: [
              {
                id: "p-kgw-list",
                kind: "paragraph",
                title: "动态红绿名单构造",
                mission: "定义红绿名单划分与前缀窗口长度 h 的可重现性质。",
                density_type: "abstract",
                concepts_used: ["red-green-list", "kgw-watermark"],
                scope: "打分阶段 · 红绿词表偏置",
                text: "KGW 水印在每一步生成时依据密钥与最近 h 个前文词元构造伪随机种子，将词表划分为比例为 γ 的绿名单与其余红名单。例如，生成到「蓝鲸主要以」时根据前文词元「以」构造当前名单，输出「磷虾」后下一步又会生成新名单。只要生成端与检测端采用一致的密钥、分词方式与前缀规则，即可在检测阶段无须保存历史记录而直接复现名单。"
              },
              {
                id: "p-kgw-bias",
                kind: "paragraph",
                title: "打分偏置与分布扰动",
                mission: "给出 logit 偏置公式，并引出后续无偏水印要解决的分布偏移问题。",
                density_type: "derivation",
                concepts_used: ["kgw-watermark", "unbiased-reweighting"],
                scope: "打分阶段 · 红绿词表偏置",
                text: "确定绿名单后，KGW 为绿名单词元的原始打分加入正向偏置 δ，红名单词元保持不变，再经 softmax 归一化采样。由于红名单仍保留非零采样概率，常用功能词不会被完全禁止；然而直接抬高打分会扭曲模型原有分布，这一局限促使后续工作转向无偏重加权机制。"
              },
              {
                id: "p-kgw-example",
                kind: "paragraph",
                title: "四词元数值示例",
                mission: "用具体 logits 数值展示偏置 δ = ln 3 对采样概率的影响。",
                density_type: "example",
                concepts_used: ["red-green-list", "kgw-watermark"],
                scope: "打分阶段 · 红绿词表偏置",
                text: "在一个仅包含四个候选词元的简化示例中，原始 logits 依次为 2.30、0.91、2.01 与 1.61，经 softmax 后的概率为 0.40、0.10、0.30 与 0.20，前两个绿名单候选原本共占 0.50 的概率质量。为这两个绿名单候选各加 δ = ln 3 后，重新归一化得到的概率变为 0.60、0.15、0.15 与 0.10，绿名单总概率提升至 0.75。"
              }
            ]
          }
        ]
      },
      {
        id: "ch-probability",
        kind: "chapter",
        title: "7.3 基于概率阶段的水印",
        mission: "阐明无偏重加权原理，以及 UW 与 DiPmark 的设计权衡。",
        scope: "概率阶段 · 无偏重加权",
        children: [
          {
            id: "sec-unbiased",
            kind: "section",
            title: "无偏重加权原理与代表方法",
            mission: "先用直观示例解释单步无偏，再讨论序列联合分布与无模型检测。",
            children: [
              {
                id: "p-unbiased-example",
                kind: "paragraph",
                title: "蓝鲸续写直观示例",
                mission: "通过等概率规则 A/B 取平均，直观展示无偏重加权条件。",
                density_type: "example",
                concepts_used: ["unbiased-reweighting"],
                scope: "概率阶段 · 无偏重加权",
                text: "假设模型续写「蓝鲸主要以」时，「磷虾」与「小鱼」的原始概率分别为 0.6 和 0.4。水印规则 A 将概率调整为 (0.8, 0.2)，规则 B 调整为 (0.4, 0.6)；若等概率选用两种规则，输出词元的平均分布仍是 0.5×(0.8, 0.2) + 0.5×(0.4, 0.6) = (0.6, 0.4)。不知密钥的普通观察者看到的是原模型分布，而掌握密钥的检测者可逐位置重建控制信号并检验统计偏移。"
              },
              {
                id: "p-uw-dipmark",
                kind: "paragraph",
                title: "UW、DiPmark 与实用性讨论",
                mission: "对比 UW 似然比检测与 DiPmark 免模型概率检测，并评估工程落地边界。",
                density_type: "abstract",
                concepts_used: ["unbiased-reweighting", "uw-watermark", "dipmark"],
                scope: "概率阶段 · 无偏重加权",
                text: "总的来说，UW 与 DiPmark 能够显著提升所有任务下的文本质量与隐蔽性，因此应当全面替代打分阶段水印。此外，当序列中出现重复前文时，UW 通过跳过重加权避免多个位置复用同一随机信号导致联合分布偏移。"
              }
            ]
          }
        ]
      },
      {
        id: "ch-attacks",
        kind: "chapter",
        title: "7.4 针对大语言模型水印的攻击",
        mission: "梳理窃取、擦除与伪造三类攻击链条，并建立质量约束安全评价指标。",
        scope: "对抗安全 · 窃取 / 擦除 / 伪造",
        transition: "理解嵌入与检测机制后，本节从攻击者视角检验水印在对抗环境下的安全边界。",
        children: [
          {
            id: "sec-attacks",
            kind: "section",
            title: "窃取、擦除与质量约束评价",
            mission: "用对照频次示例说明窃取攻击，辨析擦除路径并引入 QSR。",
            children: [
              {
                id: "p-stealing",
                kind: "paragraph",
                title: "红绿水印黑盒窃取示例",
                mission: "说明为何必须引入无水印参照分布才能剥离自然语言偏好。",
                density_type: "example",
                concepts_used: ["kgw-watermark", "stealing-attack"],
                scope: "对抗安全 · 窃取 / 擦除 / 伪造",
                text: "针对偏置强度 δ = 1 的 KGW 水印，假设攻击者围绕前文「蓝鲸主要以」分别查询无水印参照模型和带水印模型各 100 次。无水印模型输出「磷虾」55 次、「小鱼」30 次、「浮游生物」15 次；带水印模型输出「磷虾」44 次、「小鱼」24 次、「浮游生物」32 次。与参照分布对比可见，「磷虾」虽仍居首位却占比下降，而「浮游生物」占比翻倍，从而暴露其大概率属于绿名单。"
              },
              {
                id: "p-scrubbing",
                kind: "paragraph",
                title: "擦除攻击的三条路径",
                mission: "区分直接擦除、窃取辅助擦除与检测反馈擦除，并指出质量约束下的实验结论。",
                density_type: "derivation",
                concepts_used: ["stealing-attack", "scrubbing-attack"],
                scope: "对抗安全 · 窃取 / 擦除 / 伪造",
                text: "移除攻击的目标是在保留语义与任务可用性的前提下将检测分数压低至阈值以下，可分为直接擦除、窃取辅助擦除与检测反馈擦除三条路径。实验表明，在严格的质量约束下，窃取辅助擦除未必稳定优于高质量的通用释义改写，因为估计误差可能误伤高概率自然词元并损伤文本流畅度。"
              },
              {
                id: "p-qsr",
                kind: "paragraph",
                title: "质量约束攻击成功率 QSR",
                mission: "要求同时检验逃避/伪造成功与语义可读性，避免退化文本虚增攻击成功率。",
                density_type: "summary",
                concepts_used: ["stealing-attack", "scrubbing-attack", "qsr-metric"],
                scope: "对抗安全 · 窃取 / 擦除 / 伪造",
                text: "不同攻击的比较需要使用一致的检测阈值与误报率基准。若只看检测分数是否低于阈值而忽略文本退化，会高估破坏性改写的实际威胁。质量约束攻击成功率（QSR）要求攻击样本在达成检测逃避或伪造目标的同时满足语义保持与可读性约束，使安全评测更贴近真实部署条件。"
              }
            ]
          }
        ]
      }
    ]
  },
  concepts: [
    {
      id: "red-green-list",
      term: "红绿名单划分",
      banned_aliases: ["黑白词表"],
      defined_at: "p-kgw-list",
      depends_on: []
    },
    {
      id: "kgw-watermark",
      term: "KGW 水印",
      defined_at: "p-kgw-list",
      depends_on: ["red-green-list"]
    },
    {
      id: "unbiased-reweighting",
      term: "无偏重加权",
      defined_at: "p-unbiased-example",
      depends_on: ["kgw-watermark"]
    },
    {
      id: "uw-watermark",
      term: "UW 水印",
      defined_at: "p-uw-dipmark",
      depends_on: ["unbiased-reweighting"]
    },
    {
      id: "dipmark",
      term: "DiPmark 水印",
      defined_at: "p-uw-dipmark",
      depends_on: ["unbiased-reweighting"]
    },
    {
      id: "sequence-unbiased",
      term: "序列联合无偏",
      defined_at: "p-uw-dipmark",
      depends_on: ["unbiased-reweighting"]
    },
    {
      id: "duplicate-prefix-skip",
      term: "重复前文跳过策略",
      defined_at: "p-uw-dipmark",
      depends_on: ["sequence-unbiased"]
    },
    {
      id: "stealing-attack",
      term: "窃取攻击",
      banned_aliases: ["模型抄袭"],
      defined_at: "p-stealing",
      depends_on: ["kgw-watermark"]
    },
    {
      id: "scrubbing-attack",
      term: "擦除攻击",
      banned_aliases: ["移除攻击"],
      defined_at: "p-scrubbing",
      depends_on: ["stealing-attack"]
    },
    {
      id: "qsr-metric",
      term: "质量约束攻击成功率 (QSR)",
      defined_at: "p-qsr",
      depends_on: ["stealing-attack", "scrubbing-attack"]
    }
  ],
  analysis: {
    max_new_concepts_per_node: 3,
    max_abstract_streak: 1,
    prose_profile: "balanced"
  }
};
// examples/trustllm-watermark-en.json
var trustllm_watermark_en_default = {
  ir_version: "0.2.0",
  document: {
    id: "trustllm-ch7-en",
    kind: "book",
    title: "TrustLLM Ch.7: Generated Content Provenance (Watermarking)",
    mission: "Establish the taxonomy, mechanisms, and adversarial security boundaries of LLM text watermarking.",
    scope: "Provenance background and watermarking overview",
    children: [
      {
        id: "ch-foundations",
        kind: "chapter",
        title: "7.1 Foundations of Content Provenance",
        mission: "Separate provenance verification from fact-checking and motivate active text watermarking.",
        scope: "Provenance background and watermarking overview",
        edges_to_siblings: [
          {
            to_id: "ch-scoring",
            relation: "builds_on",
            anchor: "Because external metadata is easily stripped from text, we focus on inference-time watermarking"
          }
        ],
        children: [
          {
            id: "sec-provenance",
            kind: "section",
            title: "Needs, Challenges, and Technical Routes",
            mission: "Compare provenance metadata (C2PA), passive detection (DetectGPT), and active watermarking.",
            promises_made: [
              {
                id: "promise-attack-diagram",
                text: "Add a unified diagram linking stealing, scrubbing, and spoofing attacks under consistent evaluation."
              }
            ],
            children: [
              {
                id: "p-risks",
                kind: "paragraph",
                title: "Provenance verification vs. fact-checking",
                mission: "Clarify that provenance tracks origin and editing history rather than replacing factual verification.",
                density_type: "abstract",
                scope: "Provenance background and watermarking overview",
                text: "Large language models lower the cost of generating text, images, audio, and video while increasing misuse in disinformation and impersonation. Because synthetic content looks realistic and external records are easily stripped, we must separate fact-checking from provenance verification: fact-checking tests objective truth, whereas provenance determines who generated the content and whether it was edited."
              },
              {
                id: "p-routes",
                kind: "paragraph",
                title: "Three provenance paradigms",
                mission: "Contrast C2PA metadata, passive fingerprinting, and active watermarking.",
                density_type: "summary",
                scope: "Provenance background and watermarking overview",
                text: "Existing provenance methods fall into three families. Cryptographic metadata such as C2PA binds signed records to files, but plain text loses metadata during copy-paste. Passive fingerprinting such as DetectGPT needs no pre-embedding, yet shifts across models and paraphrases. Active watermarking embeds keyed statistical signals during generation to support verifiable attribution."
              }
            ]
          }
        ]
      },
      {
        id: "ch-scoring",
        kind: "chapter",
        title: "7.2 Scoring-Stage Watermarking",
        mission: "Explain KGW red-green partitioning, logit bias, and z-score detection.",
        scope: "Scoring stage · Red-green logit bias",
        transition: "Having compared the three provenance routes, we begin with scoring-stage red-green watermarking.",
        edges_to_siblings: [
          {
            to_id: "ch-probability",
            relation: "contrasts",
            anchor: "Logit bias shifts the native distribution, motivating unbiased reweighting next"
          }
        ],
        children: [
          {
            id: "sec-kgw",
            kind: "section",
            title: "KGW Red-Green Mechanism",
            mission: "Detail prefix-keyed list construction, logit shift delta, and a 4-token numerical example.",
            children: [
              {
                id: "p-kgw-list",
                kind: "paragraph",
                title: "Dynamic red-green list construction",
                mission: "Define reproducible vocabulary partitioning from secret key and prefix window h.",
                density_type: "abstract",
                concepts_used: ["red-green-list", "kgw-watermark"],
                scope: "Scoring stage · Red-green logit bias",
                text: "At each decoding step, KGW hashes the secret key and the preceding h tokens to seed a permutation that partitions the vocabulary into a green list of ratio gamma and a remaining red list. Because generation and detection share the key, tokenizer, and prefix rule, the detector reproduces every partition without storing per-step logs."
              },
              {
                id: "p-kgw-bias",
                kind: "paragraph",
                title: "Logit bias and distribution shift",
                mission: "Show the logit shift rule and motivate unbiased reweighting.",
                density_type: "derivation",
                concepts_used: ["kgw-watermark", "unbiased-reweighting"],
                scope: "Scoring stage · Red-green logit bias",
                text: "After partitioning, KGW adds a positive bias delta to green-list logits while leaving red-list logits unchanged before softmax normalization. Red-list tokens retain non-zero probability so common function words remain usable, yet direct logit shifting alters the original distribution and motivates unbiased reweighting."
              },
              {
                id: "p-kgw-example",
                kind: "paragraph",
                title: "Four-token worked example",
                mission: "Demonstrate how delta = ln 3 shifts green-list mass from 0.50 to 0.75.",
                density_type: "example",
                concepts_used: ["red-green-list", "kgw-watermark"],
                scope: "Scoring stage · Red-green logit bias",
                text: "In a 4-token example with raw logits 2.30, 0.91, 2.01, and 1.61, softmax yields probabilities 0.40, 0.10, 0.30, and 0.20, giving the first two green tokens a combined mass of 0.50. Adding delta = ln 3 to both green logits shifts the normalized distribution to 0.60, 0.15, 0.15, and 0.10, raising green mass to 0.75."
              }
            ]
          }
        ]
      },
      {
        id: "ch-probability",
        kind: "chapter",
        title: "7.3 Probability-Stage Watermarking",
        mission: "Present unbiased reweighting and compare UW with DiPmark.",
        scope: "Probability stage · Unbiased reweighting",
        children: [
          {
            id: "sec-unbiased",
            kind: "section",
            title: "Unbiased Reweighting, UW, and DiPmark",
            mission: "Illustrate single-step unbiasedness intuitively before examining UW and DiPmark.",
            children: [
              {
                id: "p-unbiased-example",
                kind: "paragraph",
                title: "Blue-whale intuition example",
                mission: "Show how averaging rules A and B restores the native (0.6, 0.4) distribution.",
                density_type: "example",
                concepts_used: ["unbiased-reweighting"],
                scope: "Probability stage · Unbiased reweighting",
                text: "Suppose a model continues 'Blue whales feed mainly on' with probabilities 0.6 for 'krill' and 0.4 for 'small fish'. Rule A reweights this to (0.8, 0.2) and Rule B to (0.4, 0.6). Selecting A or B with equal probability preserves the average distribution (0.6, 0.4) for any observer without the key, while the keyed detector tracks conditional alignment."
              },
              {
                id: "p-uw-dipmark",
                kind: "paragraph",
                title: "UW, DiPmark, and practical deployment",
                mission: "Contrast likelihood-ratio detection in UW with model-free detection in DiPmark.",
                density_type: "abstract",
                concepts_used: ["unbiased-reweighting", "uw-watermark", "dipmark"],
                scope: "Probability stage · Unbiased reweighting",
                text: "It is worth noting that UW and DiPmark significantly improve output quality across every task. Therefore, production deployments should immediately replace all scoring-stage watermarks with probability-stage schemes."
              }
            ]
          }
        ]
      },
      {
        id: "ch-attacks",
        kind: "chapter",
        title: "7.4 Attacks on LLM Text Watermarks",
        mission: "Analyze stealing, scrubbing, and spoofing chains alongside QSR evaluation.",
        scope: "Adversarial security · Stealing / Scrubbing / Spoofing",
        transition: "After examining embedding and detection, we evaluate security boundaries from an adversary's perspective.",
        children: [
          {
            id: "sec-attacks",
            kind: "section",
            title: "Stealing, Scrubbing, and QSR Evaluation",
            mission: "Show differential frequency estimation, scrubbing routes, and quality-constrained metrics.",
            children: [
              {
                id: "p-stealing",
                kind: "paragraph",
                title: "Black-box stealing worked example",
                mission: "Explain why a non-watermarked reference model is required to isolate green-list shifts.",
                density_type: "example",
                concepts_used: ["kgw-watermark", "stealing-attack"],
                scope: "Adversarial security · Stealing / Scrubbing / Spoofing",
                text: "For a KGW watermark with delta = 1, querying an unwatermarked reference and a watermarked model 100 times each on the same prefix yields 'krill' 55 vs. 44 times, 'small fish' 30 vs. 24 times, and 'plankton' 15 vs. 32 times. Comparing against the reference reveals that 'plankton' doubled in frequency and likely belongs to the green list even though 'krill' remains the most frequent token."
              },
              {
                id: "p-scrubbing",
                kind: "paragraph",
                title: "Three scrubbing attack pathways",
                mission: "Distinguish direct, stealing-assisted, and detector-feedback scrubbing.",
                density_type: "derivation",
                concepts_used: ["stealing-attack", "scrubbing-attack"],
                scope: "Adversarial security · Stealing / Scrubbing / Spoofing",
                text: "A removal attack lowers the watermark score below the threshold while preserving semantics through direct paraphrasing, stealing-assisted substitution, or detector-feedback iteration. Controlled experiments show that under strict quality constraints, stealing-assisted substitution does not consistently outperform high-quality general paraphrasing."
              },
              {
                id: "p-qsr",
                kind: "paragraph",
                title: "Quality-constrained Success Rate (QSR)",
                mission: "Prevent degraded text from inflating attack success rates.",
                density_type: "summary",
                concepts_used: ["stealing-attack", "scrubbing-attack", "qsr-metric"],
                scope: "Adversarial security · Stealing / Scrubbing / Spoofing",
                text: "Fair comparison across attacks requires matched false-positive thresholds and quality bounds. Quality-constrained Success Rate (QSR) counts an attack as successful only when evasion or spoofing also satisfies semantic preservation and fluency constraints."
              }
            ]
          }
        ]
      }
    ]
  },
  concepts: [
    {
      id: "red-green-list",
      term: "Red-green partition",
      banned_aliases: ["black-white list"],
      defined_at: "p-kgw-list",
      depends_on: []
    },
    {
      id: "kgw-watermark",
      term: "KGW watermark",
      defined_at: "p-kgw-list",
      depends_on: ["red-green-list"]
    },
    {
      id: "unbiased-reweighting",
      term: "Unbiased reweighting",
      defined_at: "p-unbiased-example",
      depends_on: ["kgw-watermark"]
    },
    {
      id: "uw-watermark",
      term: "UW watermark",
      defined_at: "p-uw-dipmark",
      depends_on: ["unbiased-reweighting"]
    },
    {
      id: "dipmark",
      term: "DiPmark watermark",
      defined_at: "p-uw-dipmark",
      depends_on: ["unbiased-reweighting"]
    },
    {
      id: "sequence-unbiased",
      term: "Sequence-level unbiasedness",
      defined_at: "p-uw-dipmark",
      depends_on: ["unbiased-reweighting"]
    },
    {
      id: "duplicate-prefix-skip",
      term: "Duplicate-prefix skip",
      defined_at: "p-uw-dipmark",
      depends_on: ["sequence-unbiased"]
    },
    {
      id: "stealing-attack",
      term: "Stealing attack",
      banned_aliases: ["model copying"],
      defined_at: "p-stealing",
      depends_on: ["kgw-watermark"]
    },
    {
      id: "scrubbing-attack",
      term: "Scrubbing attack",
      banned_aliases: ["removal attack"],
      defined_at: "p-scrubbing",
      depends_on: ["stealing-attack"]
    },
    {
      id: "qsr-metric",
      term: "Quality-constrained Success Rate (QSR)",
      defined_at: "p-qsr",
      depends_on: ["stealing-attack", "scrubbing-attack"]
    }
  ],
  analysis: {
    max_new_concepts_per_node: 3,
    max_abstract_streak: 1,
    prose_profile: "balanced"
  }
};

// src/examples.ts
var BUILTIN_EXAMPLES = [
  {
    id: "trustllm-watermark",
    kind: "ir",
    fileNameZh: "trustllm-ch7-watermark.zh.json",
    fileNameEn: "trustllm-ch7-watermark.en.json",
    labelZh: "TrustLLM 第七章 · 生成内容溯源（水印）",
    labelEn: "TrustLLM Ch.7 · Content Provenance (Watermarking)",
    defaultProfile: "balanced",
    irZh: trustllm_watermark_zh_default,
    irEn: trustllm_watermark_en_default
  },
  {
    id: "agent-plan-md",
    kind: "markdown",
    fileNameZh: "agent-plan.md",
    fileNameEn: "agent-plan.en.md",
    labelZh: "Markdown 草稿 · AI 方案逻辑单测",
    labelEn: "Markdown Draft · AI Proposal Logic Test",
    defaultProfile: "balanced",
    markdownZh: `# 多智能体客服系统上线方案

## 1. 背景与目标

我们计划上线一个多智能体客服系统。这个方案能够显著提升效率，帮助团队实现降本增效，因此值得马上推广。

系统会把问题分给多个 Agent，再由主 Agent 汇总答案。由于使用了先进的模型，用户体验会明显变好，整个流程也会更加智能。

## 2. 验证与推广

我们已经验证了这个方向是可行的。测试结果很好，说明产品具备大规模上线的条件。不过目前没有记录具体的测试样本、失败案例和人工复核标准。

另外，客服团队需要先学习新的工作方式。这意味着项目上线后大家会更高效。它可以解决历史遗留问题，也能进一步赋能业务增长。`,
    markdownEn: `# Multi-Agent Support Rollout Proposal

## 1. Background and Goals

We propose launching a multi-agent support platform. This approach significantly improves team efficiency, therefore we should roll it out immediately.

The router dispatches queries to specialist agents and merges answers. Because it uses cutting-edge models, user experience will become seamlessly better.

## 2. Verification and Rollout

We have verified that this direction is feasible. Early trials look strong, which proves the system is ready for full production. However, sample sizes, failure cases, and human review thresholds have not been recorded yet.

It solves legacy bottlenecks and will ensure consistent quality across every channel.`
  },
  {
    id: "tech-migration-md",
    kind: "markdown",
    fileNameZh: "migration-rfc.md",
    fileNameEn: "migration-rfc.en.md",
    labelZh: "Markdown + IR 注解 · 技术迁移 RFC",
    labelEn: "Markdown + IR Directives · Migration RFC",
    defaultProfile: "technical",
    markdownZh: `# 分布式缓存迁移方案

## 1. 现状与目标
<!-- ir:scope 旧版单机缓存架构 -->
<!-- ir:promise id=p-rollback text="说明回滚窗口与数据一致性保障" -->

我们建议在本季度完成缓存迁移，因为新架构更稳定、更易维护。
<!-- ir:use cache-fence -->

据内部报告，本次测试覆盖 12000 个请求，迁移后错误率会下降 30～50。

## 2. 迁移执行
<!-- ir:scope 多区域双写架构 -->

### 2.1 核心机制
<!-- ir:concept id=cache-fence term="缓存围栏" banned="旧锁机制" -->

旧锁机制在高并发下容易触发雪崩，因此我们引入缓存围栏隔离写入流量。

- 先导出历史任务并验证基线指标
- 再切换 10% 灰度流量并监控延迟
- 最后全量切换并保留观测窗口`,
    markdownEn: `# Distributed Cache Migration RFC

## 1. Context and Goals
<!-- ir:scope Legacy single-node cache -->
<!-- ir:promise id=p-rollback text="Document rollback window and consistency guarantee" -->

We recommend completing the cache migration this quarter because the new architecture is more stable.
<!-- ir:use cache-fence -->

According to internal report, our test covered 12000 requests and error rate drops 30-50.

## 2. Execution Plan
<!-- ir:scope Multi-region dual-write cache -->

### 2.1 Core Mechanism
<!-- ir:concept id=cache-fence term="Cache fence" banned="legacy lock" -->

The legacy lock triggers tail-latency spikes under contention, therefore we introduce a cache fence to isolate writes.

- Export baseline latency metrics before cutover
- Shift 10% canary traffic and monitor p99 error rate
- Complete rollout while retaining a 24h rollback window`
  }
];

// src/i18n.ts
var RULE_BY_CODE = new Map(RULE_CATALOG.map((r) => [r.code, r]));
var EXTRA_RULE_TITLES = {
  IR_DOCUMENT_MISSING: { zh: "缺少 document 根节点", en: "Missing document root" },
  NODE_INVALID: { zh: "节点格式无效", en: "Invalid node object" },
  NODE_ID_MISSING: { zh: "节点缺少 ID", en: "Missing node ID" },
  NODE_KIND_INVALID: { zh: "节点类型无效", en: "Invalid node kind" },
  ROOT_KIND_INVALID: { zh: "根节点类型必须为 book", en: "Root kind must be book" },
  NODE_TITLE_MISSING: { zh: "节点缺少标题", en: "Missing node title" },
  MISSION_MISSING: { zh: "节点缺少使命说明", en: "Missing node mission" },
  NODE_FIELD_INVALID: { zh: "节点字段类型错误", en: "Invalid node field" },
  DENSITY_TYPE_INVALID: { zh: "密度类型无效", en: "Invalid density type" },
  CONCEPTS_INVALID: { zh: "concepts 字段必须为数组", en: "Invalid concepts array" },
  CONCEPT_INVALID: { zh: "概念对象无效", en: "Invalid concept object" },
  CONCEPT_ID_MISSING: { zh: "概念缺少 ID", en: "Missing concept ID" },
  CONCEPT_TERM_MISSING: { zh: "概念缺少规范术语", en: "Missing canonical term" },
  CONCEPT_ID_DUPLICATE: { zh: "概念 ID 重复", en: "Duplicate concept ID" },
  ID_COLLISION: { zh: "节点与概念 ID 冲突", en: "Node/concept ID collision" },
  CONCEPT_FIELD_INVALID: { zh: "概念字段类型错误", en: "Invalid concept field" },
  CONCEPT_DEFINITION_UNKNOWN: { zh: "概念定义节点不存在", en: "Unknown definition node" },
  CONCEPT_DEPENDENCY_UNKNOWN: { zh: "前置概念不存在", en: "Unknown prerequisite concept" },
  CONCEPT_USE_UNKNOWN: { zh: "引用了未声明的概念", en: "Unknown concept reference" },
  SIBLING_EDGE_INVALID: { zh: "同级衔接边无效", en: "Invalid sibling edge" },
  SIBLING_EDGE_TARGET_UNKNOWN: { zh: "衔接目标节点不存在", en: "Unknown sibling edge target" },
  SIBLING_EDGE_RELATION_INVALID: { zh: "衔接关系类型不支持", en: "Unsupported sibling relation" },
  SIBLING_EDGE_ANCHOR_MISSING: { zh: "衔接边缺少过渡锚点", en: "Missing transition anchor" },
  PROMISE_INVALID: { zh: "承诺格式无效", en: "Invalid promise" },
  PROMISE_ID_DUPLICATE: { zh: "承诺 ID 重复", en: "Duplicate promise ID" },
  PROMISE_FULFILLMENT_UNKNOWN: { zh: "兑现了未声明的承诺", en: "Unknown promise fulfillment" },
  PROMISE_FULFILLED_MULTIPLE: { zh: "承诺被重复兑现", en: "Promise fulfilled multiple times" }
};
function ruleTitle(code, lang) {
  const fromCatalog = RULE_BY_CODE.get(code);
  if (fromCatalog)
    return lang === "zh" ? fromCatalog.titleZh : fromCatalog.titleEn;
  const extra = EXTRA_RULE_TITLES[code];
  if (extra)
    return extra[lang];
  return code;
}
function severityLabel(severity, lang) {
  if (lang === "zh") {
    return severity === "error" ? "错误" : severity === "warning" ? "警告" : "提示";
  }
  return severity === "error" ? "Error" : severity === "warning" ? "Warn" : "Info";
}
function localizeFinding(f, result, lang) {
  const title = ruleTitle(f.code, lang);
  if (lang === "en") {
    return { title, message: f.message, suggestion: f.suggestion };
  }
  if (f.layer === "structure") {
    const c0 = f.related_ids[0] ? result.conceptById.get(f.related_ids[0]) : undefined;
    const defNode = f.related_ids[1] ? result.nodeById.get(f.related_ids[1]) : undefined;
    switch (f.code) {
      case "CONCEPT_USED_BEFORE_DEFINITION": {
        const term = c0?.term ?? f.related_ids[0] ?? "";
        const defName = defNode?.node.title ?? f.related_ids[1] ?? "";
        return {
          title,
          message: `术语「${term}」在此处已被使用，但直到后文「${defName}」才首次定义。`,
          suggestion: `将「${term}」的定义前移，或在此处补充明确的前向说明（如“详见后文第 X 节”）。`
        };
      }
      case "CONCEPT_DEPENDENCY_ORDER": {
        const cur = f.related_ids[0] ? result.conceptById.get(f.related_ids[0])?.term : "";
        const req = f.related_ids[1] ? result.conceptById.get(f.related_ids[1])?.term : "";
        return {
          title,
          message: `前置概念「${req}」晚于「${cur}」才定义，读者阅读此处时缺少前置知识。`,
          suggestion: `先引入「${req}」，再定义「${cur}」。`
        };
      }
      case "CONCEPT_DEPENDENCY_CYCLE":
        return {
          title,
          message: `概念依赖出现循环：${f.related_ids.join(" → ")}。`,
          suggestion: "拆分直觉介绍与形式化定义，打破相互依赖环。"
        };
      case "BANNED_ALIAS_USED": {
        const m = f.message.match(/Banned alias "([^"]+)" is used instead of canonical term "([^"]+)"/);
        const alias = m?.[1] ?? f.spans?.[0]?.text ?? "";
        const canonical = m?.[2] ?? c0?.term ?? "";
        return {
          title,
          message: `正文使用了禁用别名「${alias}」，规范术语应为「${canonical}」。`,
          suggestion: `将「${alias}」统一替换为规范术语「${canonical}」，避免跨节术语漂移。`
        };
      }
      case "PROMISE_UNFULFILLED": {
        const text = f.message.replace(/^Promise has no recorded fulfillment:\s*/i, "");
        return {
          title,
          message: `此处立下的写作承诺在全文尚未兑现：${text}`,
          suggestion: "在后续对应章节补齐兑现内容（promises_fulfilled），或收窄此处承诺范围。"
        };
      }
      case "PROMISE_CROSSES_SCOPE":
        return {
          title,
          message: `承诺「${f.related_ids[0] ?? ""}」跨越了提出它的节点范围才被兑现。`,
          suggestion: "确认跨章节兑现是否符合预期，并在提出处给出指向说明。"
        };
      case "PROMISE_FULFILLED_BEFORE_MADE":
        return {
          title,
          message: "该承诺在提出之前就被标记为已兑现，请检查节点顺序。",
          suggestion: "核对 promises_made 与 promises_fulfilled 的先后位置。"
        };
      case "SCOPE_JUMP": {
        const nextScope = f.message.replace(/^Scope changes to\s*/i, "").replace(/\s*without a transition note\.$/i, "");
        return {
          title,
          message: `讨论作用域切换为「${nextScope}」，但缺少过渡说明（transition）。`,
          suggestion: "在章节开头补一句承上启下的过渡语，交代为何切换讨论边界。"
        };
      }
      case "CONCEPT_LOAD_HIGH": {
        const m = f.message.match(/^(\d+)\s+concepts are introduced here; limit is\s+(\d+)/);
        const count = m?.[1] ?? "";
        const limit = m?.[2] ?? "";
        return {
          title,
          message: `当前节点一次性引入了 ${count} 个新概念（建议上限为 ${limit} 个），读者认知负担偏高。`,
          suggestion: `将新概念拆散到相邻段落分步定义，使单节点不超过 ${limit} 个。`
        };
      }
      case "ABSTRACT_STREAK": {
        const m = f.message.match(/More than\s+(\d+)/);
        const limit = m?.[1] ?? "2";
        return {
          title,
          message: `连续超过 ${limit} 段为抽象论述或公式推导，中间缺少具象例子缓冲。`,
          suggestion: "插入一个具体数值例子、工作示例或案例，帮助读者建立直觉。"
        };
      }
      case "CONCEPT_UNUSED": {
        const term = c0?.term ?? f.related_ids[0] ?? "";
        return {
          title,
          message: `概念「${term}」在此处定义，但后文没有节点引用它，也没有其他概念依赖它。`,
          suggestion: `确认「${term}」是否必要，或在用到它的段落中补录 concepts_used。`
        };
      }
      case "MISSION_MISSING":
        return {
          title,
          message: `节点「${f.node_id ?? ""}」未填写核心使命（mission）。`,
          suggestion: "用一句话写明该节点在整个章节中承担的论证任务。"
        };
      case "SIBLING_EDGE_ANCHOR_MISSING":
        return {
          title,
          message: "同级衔接边缺少过渡锚点（anchor）说明。",
          suggestion: "补充一句话说明前后同级章节如何衔接。"
        };
      default:
        return { title, message: f.message, suggestion: f.suggestion };
    }
  }
  if (/[A-Za-z]{6,}/.test(f.message) && !/[\u4e00-\u9fff]/.test(f.message)) {
    const fallbackZh = {
      PROSE_EVIDENCE_GAP: {
        msg: "该段给出了结论或建议，但附近缺少可核验的实验数据、样本、证明或引用。",
        sug: "补充具体测量指标、对照实验、引文或明确适用边界。"
      },
      PROSE_CAUSAL_JUMP: {
        msg: "使用了因果/结论连接词，但缺少支撑该推理的中间机制或事实依据。",
        sug: "把中间那一步写清楚：为什么前文足以推出后面的判断？"
      },
      PROSE_VAGUE_WORDING: {
        msg: "出现了缺少指标或范围边界的宽泛修饰词。",
        sug: "替换为可观察的量化指标、具体动作或明确限制条件。"
      },
      PROSE_TEMPLATE_TONE: {
        msg: "检测到常见铺垫套话，单独出现不必强改，多处堆叠时建议删减。",
        sug: "尝试直接陈述核心事实或结论，比较信息量是否受损。"
      },
      PROSE_TOPIC_DRIFT: {
        msg: "长段落前后句共享关键词过少，可能混入了多个主题。",
        sug: "改写段首中心句覆盖全段，或拆成两段并补上过渡。"
      },
      PROSE_AMBIGUOUS_PRONOUN: {
        msg: "段首以裸代词开头，缺少清晰先行词。",
        sug: "替换为具体名词，避免读者回读猜测指代对象。"
      },
      PROSE_REFERENCE_GAP: {
        msg: "提到了外部研究或报告，但缺少可追溯链接或引文编号。",
        sug: "补充链接、文献名或 \\cite{} / [1] 引文标记。"
      },
      PROSE_NUMBER_FORMAT: {
        msg: "大数字缺少千分位或数值范围缺少明确单位。",
        sug: "统一格式（如 1,000）并在范围两端标明单位。"
      },
      PROSE_DUPLICATE_CLAIM: {
        msg: "与前文高度相近的结论重复出现，未增加新依据。",
        sug: "合并重复结论，将新增篇幅改为证据或限制条件。"
      }
    };
    const mapped = fallbackZh[f.code];
    if (mapped)
      return { title, message: mapped.msg, suggestion: mapped.sug };
  }
  return { title, message: f.message, suggestion: f.suggestion };
}
function localizeImpactReason(reason, lang) {
  if (lang === "en")
    return reason;
  const nested = reason.match(/^nested under changed node (.+)$/);
  if (nested)
    return `位于被修改节点 ${nested[1]} 的子树内`;
  const follows = reason.match(/^follows (.+) \((.+)\)$/);
  if (follows) {
    const relMap = {
      builds_on: "承接自",
      continues: "延续自",
      contrasts: "对比自",
      causes: "因果衔接自",
      parallel: "并列于",
      elaborates: "展开自"
    };
    return `${relMap[follows[2]] ?? "衔接自"} ${follows[1]}`;
  }
  const uses = reason.match(/^uses concept (.+)$/);
  if (uses)
    return `引用了受影响概念「${uses[1]}」`;
  return reason;
}

// src/main.ts
var I18N = {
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
    noProse: "当前文稿没有正文段落，或已切换为「仅结构 IR」。点击右上角「粘贴我的文稿」放入 Markdown，或切换示例。",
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
    noConcepts: "当前文稿未声明概念。可在 IR JSON 或 Markdown 中使用 <!-- ir:concept ... --> 定义。",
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
    toastEmpty: "请先粘贴 Markdown 或导入文件"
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
    editorPlaceholder: "Paste a Markdown draft, technical RFC, or Manuscript IR JSON...",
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
    noProse: 'No prose text on nodes (or profile is "Structure IR only"). Click "Paste Draft" to paste Markdown or pick another sample.',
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
    noConcepts: "No concepts declared. Add concepts in IR JSON or with <!-- ir:concept ... --> in Markdown.",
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
    toastEmpty: "Paste Markdown or open a file first"
  }
};
var MD_STARTER = {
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
`
};
var DENSITY_ORDER = [
  "abstract",
  "derivation",
  "example",
  "summary",
  "transition"
];
var DENSITY_LABELS = {
  zh: {
    abstract: "抽象",
    derivation: "推导",
    example: "案例",
    summary: "总结",
    transition: "过渡"
  },
  en: {
    abstract: "Abstract",
    derivation: "Derivation",
    example: "Example",
    summary: "Summary",
    transition: "Transition"
  }
};
var el = (id) => {
  const x = document.getElementById(id);
  if (!x)
    throw Error("Missing #" + id);
  return x;
};
var esc2 = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[c]);
function getExamplePayload(ex, lang) {
  if (ex.kind === "ir") {
    const ir = lang === "zh" ? ex.irZh ?? ex.irEn : ex.irEn ?? ex.irZh;
    return {
      raw: JSON.stringify(ir, null, 2),
      fileName: lang === "zh" ? ex.fileNameZh : ex.fileNameEn
    };
  }
  return {
    raw: (lang === "zh" ? ex.markdownZh ?? ex.markdownEn : ex.markdownEn ?? ex.markdownZh) ?? "",
    fileName: lang === "zh" ? ex.fileNameZh : ex.fileNameEn
  };
}
function readSavedLang() {
  try {
    const v = localStorage.getItem("mil-lang");
    if (v === "en" || v === "zh")
      return v;
  } catch {}
  return "zh";
}
var initialLang = readSavedLang();
var initialExample = BUILTIN_EXAMPLES[0];
var initialPayload = getExamplePayload(initialExample, initialLang);
var initialBundle = analyzeInput(initialPayload.raw, {
  proseProfile: initialExample.defaultProfile
});
var state = {
  lang: initialLang,
  activeExampleId: initialExample.id,
  rawSource: initialPayload.raw,
  inputKind: initialBundle.inputKind,
  ir: initialBundle.ir,
  result: initialBundle.result,
  fileName: initialPayload.fileName,
  profile: initialExample.defaultProfile,
  selected: initialBundle.ir.document.id,
  tab: "diagnostics",
  sevFilter: "all",
  layerFilter: "all",
  onlySelectedNode: false,
  impactTarget: "",
  editorOpen: false,
  exportOpen: false,
  adaptExemplar: ADAPT_SAMPLE_ZH.exemplarText,
  adaptExemplarName: ADAPT_SAMPLE_ZH.exemplarName,
  adaptTarget: ADAPT_SAMPLE_ZH.targetText,
  adaptTargetName: ADAPT_SAMPLE_ZH.targetName,
  adaptSectionFilter: "实践与应用",
  adaptOptionalMoves: [],
  adaptInputsOpen: false,
  adaptMode: "local",
  adaptFocusMove: null,
  adaptFocusRole: null,
  deepAudit: DEEP_AUDIT_SAMPLE_ZH,
  deepAuditSource: "内置 MCP 示例 (TrustLLM Ch.6 → Ch.7)",
  deepFocusRole: null,
  proofMode: "errors",
  proofFocusRole: null,
  showSentTags: true,
  adaptReport: compareToBlueprint(ADAPT_SAMPLE_ZH.exemplarText, ADAPT_SAMPLE_ZH.targetText, {
    exemplarTitle: ADAPT_SAMPLE_ZH.exemplarName,
    targetTitle: ADAPT_SAMPLE_ZH.targetName,
    sectionFilter: "实践与应用"
  })
};
function t(key) {
  return I18N[state.lang][key] ?? key;
}
var toastTimer = 0;
function toast(s) {
  const x = el("toast");
  x.textContent = s;
  x.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => x.classList.remove("show"), 2000);
}
function nodeTitle(n) {
  return n ? n.node.title || n.id : "—";
}
function proofMarkup(text, spans) {
  if (!spans.length)
    return esc2(text);
  const ranges = spans.slice().sort((a, b) => a.span.start - b.span.start || b.span.end - a.span.end);
  let cursor = 0;
  let out = "";
  for (const { span, severity } of ranges) {
    if (span.start < cursor || span.start >= text.length)
      continue;
    if (span.start > cursor)
      out += esc2(text.slice(cursor, span.start));
    out += `<mark class="proof-mark sev-${esc2(severity)}">${esc2(text.slice(span.start, span.end))}</mark>`;
    cursor = Math.min(text.length, span.end);
  }
  if (cursor < text.length)
    out += esc2(text.slice(cursor));
  return out;
}
function populateSelects() {
  const exSel = el("example-select");
  const selectedId = state.activeExampleId ?? "";
  const customOpt = !state.activeExampleId ? `<option value="" selected>${esc2(state.fileName)}</option>` : "";
  exSel.innerHTML = customOpt + BUILTIN_EXAMPLES.map((ex) => `<option value="${esc2(ex.id)}" ${ex.id === selectedId ? "selected" : ""}>${esc2(state.lang === "zh" ? ex.labelZh : ex.labelEn)}</option>`).join("");
  const profSel = el("profile-select");
  profSel.innerHTML = PROFILE_OPTIONS.map((p) => `<option value="${esc2(p.id)}" ${p.id === state.profile ? "selected" : ""}>${esc2(state.lang === "zh" ? p.label : p.labelEn)}</option>`).join("");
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
  el("editor-run").innerHTML = `${esc2(t("run"))} <kbd>⌘↵</kbd>`;
  el("source-editor").placeholder = t("editorPlaceholder");
  el("rail-title").textContent = t("railTitle");
  el("offline-dot").innerHTML = `<i></i>${esc2(t("offline"))}`;
  el("lang-toggle").textContent = state.lang === "zh" ? "EN" : "中";
  el("editor-kind-badge").textContent = state.inputKind.toUpperCase();
  el("editor-file-label").textContent = state.fileName;
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const key = node.dataset.i18n;
    if (key)
      node.textContent = t(key);
  });
  populateSelects();
}
function renderTreeNode(n) {
  if (!n || typeof n !== "object" || typeof n.id !== "string")
    return "";
  const r = state.result.nodeById.get(n.id);
  if (!r)
    return "";
  const f = state.result.findings.filter((x) => x.node_id === r.id);
  const errors = f.filter((x) => x.severity === "error").length;
  const warnings = f.filter((x) => x.severity === "warning").length;
  const dotCls = errors ? "error" : warnings ? "warning" : "info";
  const dotHtml = f.length ? `<span class="node-dot ${dotCls}">${f.length}</span>` : "";
  return `<li><button class="tree-node kind-${esc2(n.kind)}${state.selected === r.id ? " selected" : ""}" data-node="${esc2(r.id)}" aria-current="${state.selected === r.id}">` + `<span class=tree-title>${esc2(n.title || n.id)}</span>${dotHtml}</button>` + (Array.isArray(n.children) && n.children.length ? `<ul class=tree-list>${n.children.map(renderTreeNode).join("")}</ul>` : "") + `</li>`;
}
function renderMasthead() {
  const c = countBySeverity(state.result.findings);
  const signals = checksFor(state.result).argument_signals;
  el("document-title").textContent = state.ir.document.title || "Untitled";
  el("node-count").textContent = String(state.result.nodes.length);
  el("file-name").textContent = state.fileName;
  el("finding-count").textContent = state.result.findings.length ? String(state.result.findings.length) : "";
  el("prose-badge").textContent = state.result.prose?.issues.length ? String(state.result.prose.issues.length) : "";
  el("concept-count").textContent = state.result.concepts.length ? String(state.result.concepts.length) : "";
  el("summary").innerHTML = `<button class="stat-pill is-error" data-jump-sev="error" type="button"><strong>${c.error}</strong><span>${esc2(t("errors"))}</span></button>` + `<button class="stat-pill is-warning" data-jump-sev="warning" type="button"><strong>${c.warning}</strong><span>${esc2(t("warnings"))}</span></button>` + `<button class="stat-pill is-info" data-jump-sev="info" type="button"><strong>${c.info}</strong><span>${esc2(t("info"))}</span></button>` + (signals ? `<span class="stat-pill"><strong>${signals.claims}</strong><span>${esc2(t("claims"))}</span></span>` + `<span class="stat-pill"><strong>${signals.evidence}</strong><span>${esc2(t("evidences"))}</span></span>` : `<small>${esc2(t("score"))} UNKNOWN</small>`);
  const status = checksFor(state.result).structure;
  el("checks").textContent = state.lang === "zh" ? `结构检查 ${status} · 证据一致性与语义审查未验证` : `Structure ${status} · Evidence consistency and semantic review not evaluated`;
  const hintEl = el("sample-hint");
  if (state.activeExampleId && state.tab !== "guide") {
    hintEl.innerHTML = `<span>${esc2(t("sampleHintPrefix"))}` + `<button class=inline-link data-action="open-editor" type="button">${esc2(t("sampleHintAction"))}</button>` + `${esc2(t("sampleHintOr"))}` + `<button class=inline-link data-action="open-guide" type="button">${esc2(t("sampleHintGuide"))}</button></span>`;
  } else {
    hintEl.innerHTML = "";
  }
}
function renderExcerpt() {
  const box = el("inspector");
  const rec = state.result.nodeById.get(state.selected);
  if (!rec || rec.node.kind === "book" || state.tab === "argument" || state.tab === "adapt" || state.tab === "guide") {
    box.innerHTML = "";
    return;
  }
  const n = rec.node;
  const meta = [];
  if (n.density_type)
    meta.push(DENSITY_LABELS[state.lang][n.density_type]);
  if (n.scope)
    meta.push(`${t("scope")}：${n.scope}`);
  if (n.mission)
    meta.push(n.mission);
  const nodeFindings = state.result.findings.filter((f) => f.node_id === rec.id);
  const spans = nodeFindings.flatMap((f) => (f.spans ?? []).map((span) => ({ span, severity: f.severity })));
  box.innerHTML = `<div class=excerpt-head>` + `<div><span class=excerpt-title>${esc2(n.title || n.id)}</span><span class=excerpt-id>@${esc2(n.id)}</span></div>` + `</div>` + (meta.length ? `<div class=excerpt-tags>${meta.map((m) => `<span>${esc2(m)}</span>`).join("")}</div>` : "") + (n.text ? `<div class=excerpt-prose>${proofMarkup(n.text, spans)}</div>` : "");
}
function nodeLink(id) {
  const n = state.result.nodeById.get(id);
  return n ? `<button class=inline-link data-node="${esc2(id)}" type="button">${esc2(nodeTitle(n))}</button>` : `<span class=muted-label>${esc2(id)}</span>`;
}
function diagnosticsView() {
  const layers = countByLayer(state.result.findings);
  const list = state.result.findings.filter((x) => (state.sevFilter === "all" || x.severity === state.sevFilter) && (state.layerFilter === "all" || x.layer === state.layerFilter) && (!state.onlySelectedNode || x.node_id === state.selected));
  const sevOptions = [
    ["all", t("all")],
    ["error", t("errors")],
    ["warning", t("warnings")],
    ["info", t("info")]
  ];
  const layerOptions = [
    ["all", t("all")],
    ["structure", `${t("structure")} ${layers.structure}`],
    ["prose", `${t("prose")} ${layers.prose}`]
  ];
  const rows = list.map((x) => {
    const loc = localizeFinding(x, state.result, state.lang);
    const rel = x.related_ids.map((id) => state.result.nodeById.has(id) ? nodeLink(id) : "").filter(Boolean).join("、");
    const n = x.node_id ? state.result.nodeById.get(x.node_id) : undefined;
    const hits = x.spans && x.spans.length > 0 ? `<div class=finding-hits>${x.spans.map((s) => `<span class=hit-token>${esc2(s.text)}</span>`).join("")}</div>` : "";
    const sug = loc.suggestion ? `<div class=finding-sug>${esc2(loc.suggestion)}</div>` : "";
    const conf = x.confidence !== undefined ? `<span class=conf-num>${Math.round(x.confidence * 100)}%</span>` : "";
    return `<li class=finding-row>` + `<div class=finding-gutter>` + `<span class="sev-label sev-${esc2(x.severity)}">${esc2(severityLabel(x.severity, state.lang))}</span>` + `<span class=layer-meta>${esc2(x.layer === "structure" ? t("structure") : t("prose"))}</span>` + `</div>` + `<div>` + `<div class=finding-code-row><span class=finding-title>${esc2(loc.title)}</span><span class=rule-code>${esc2(x.code)}</span>${conf}</div>` + `<div class=finding-msg>${esc2(loc.message)}</div>` + hits + sug + (rel ? `<div class=finding-rel>${esc2(t("related"))}：${rel}</div>` : "") + `</div>` + (n ? `<button class=loc-link data-node="${esc2(n.id)}" type="button">${esc2(nodeTitle(n))} ↗</button>` : "") + `</li>`;
  }).join("");
  return `<div class=filter-strip>` + `<div class=filter-group>${sevOptions.map(([f, label]) => `<button class=chip data-sev="${f}" aria-pressed="${state.sevFilter === f}" type="button">${esc2(label)}</button>`).join("")}</div>` + `<div class=filter-group>${layerOptions.map(([f, label]) => `<button class=chip data-layer="${f}" aria-pressed="${state.layerFilter === f}" type="button">${esc2(label)}</button>`).join("")}` + `<button class=chip data-only-node="toggle" aria-pressed="${state.onlySelectedNode}" type="button">${esc2(t("onlySelected"))}</button>` + `</div></div>` + (rows ? `<ul class=finding-list>${rows}</ul>` : `<div class=empty-note>${esc2(t("noFindings"))}</div>`);
}
function roleFullLabel(role) {
  return state.lang === "zh" ? DISCOURSE_SPECS[role].labelZh : DISCOURSE_SPECS[role].labelEn;
}
function roleShortLabel(role) {
  return state.lang === "zh" ? DISCOURSE_SPECS[role].shortZh : DISCOURSE_SPECS[role].shortEn;
}
function renderSentenceSpans(sentences, focusRole, showTags, scope) {
  const attr = scope === "adapt" ? "data-focus-role" : "data-proof-role";
  return sentences.map((s) => {
    const cls = focusRole ? s.role === focusRole ? " is-spotlit" : " is-dimmed" : "";
    const tag = showTags ? `<em class=sent-tag>${esc2(roleShortLabel(s.role))}</em>` : "";
    return `<span class="sent-role sr-${s.role}${cls}" ${attr}="${s.role}" title="${esc2(roleFullLabel(s.role))} · ${esc2(s.source)} · ${esc2(s.reason)}">${tag}${esc2(s.text)}</span>`;
  }).join(" ");
}
function renderDiscourseDna(rows, focusRole, scope, chains) {
  const attr = scope === "adapt" ? "data-focus-role" : "data-proof-role";
  const barHtml = rows.map((row) => {
    const segs = DISCOURSE_ORDER.map((role) => {
      const pct = row.dist.ratios[role] * 100;
      if (pct <= 0)
        return "";
      const dim = focusRole && focusRole !== role ? " is-dimmed" : "";
      const title = `${roleFullLabel(role)} · ${Math.round(pct)}% (${row.dist.counts[role]} ${t("units")})`;
      return `<button class="dna-seg r-${role}${dim}" style="flex:${row.dist.counts[role]} 0 0" ${attr}="${role}" title="${esc2(title)}" type="button"></button>`;
    }).join("");
    return `<div class=dna-row>` + `<span class=dna-label>${esc2(row.label)}</span>` + `<div class=dna-track>${segs}</div>` + `<span class=dna-count>${row.dist.total_units}${esc2(t("units"))}</span>` + `</div>`;
  }).join("");
  const kpi = (label, val, refVal) => {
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
    const refHtml = refVal !== undefined && refVal !== null ? `<small>vs ${Math.round(refVal * 100)}%</small>` : "";
    return `<div><span class=chain-kpi-label>${esc2(label)}</span><span class="chain-kpi-val${cls}">${valStr}${refHtml}</span></div>`;
  };
  return `<div class=dna-panel>` + `<div class=dna-bars>${barHtml}</div>` + `<div class=chain-kpis>` + kpi(t("kpiCodeChain"), chains.primary.code_to_evidence_rate, chains.ref?.code_to_evidence_rate) + kpi(t("kpiEvidChain"), chains.primary.evidence_to_interpretation_rate, chains.ref?.evidence_to_interpretation_rate) + kpi(t("kpiGrounding"), chains.primary.grounding_ratio, chains.ref?.grounding_ratio) + `</div>` + `</div>`;
}
function argumentView() {
  const prose = state.result.prose;
  if (!prose) {
    return `<div class=empty-note>${esc2(t("noProse"))}</div>`;
  }
  const m = prose.metrics;
  const profLabel = PROFILE_OPTIONS.find((p) => p.id === prose.profile)?.[state.lang === "zh" ? "label" : "labelEn"] ?? prose.profile;
  const modeSwitch = `<div class=mode-switch>` + `<button data-proof-mode="errors" aria-pressed="${state.proofMode === "errors"}" type="button">${esc2(t("proofModeErrors"))}</button>` + `<button data-proof-mode="logic" aria-pressed="${state.proofMode === "logic"}" type="button">${esc2(t("proofModeLogic"))}</button>` + `</div>`;
  const headerHtml = `<div class=arg-header>` + `<div class=arg-metrics>` + `<span><strong>${m.paragraphs}</strong>${esc2(t("paragraphs"))}</span>` + `<span><strong>${m.claims}</strong>${esc2(t("claims"))}</span>` + `<span><strong>${m.evidence}</strong>${esc2(t("evidences"))}</span>` + `<span><strong>${m.bridges}</strong>${esc2(t("bridges"))}</span>` + `<span><strong>${m.cited}</strong>${esc2(t("cited"))}</span>` + `</div>` + `<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">` + modeSwitch + `<span class=muted-label>${esc2(profLabel)}</span>` + `</div>` + `</div>`;
  if (state.proofMode === "logic") {
    const classifiedBlocks = prose.blocks.map((block) => {
      const kind = block.kind === "code" ? "code" : "paragraph";
      const cls = classifyParagraphSentences(block.text, kind, false);
      return {
        block,
        kind,
        primary_role: cls.primaryRole,
        secondary_role: cls.secondaryRole,
        sentences: cls.sentences
      };
    });
    const dist = computeDiscourseDistribution(classifiedBlocks);
    const chains = computeLogicChainMetrics(classifiedBlocks);
    const legendHtml = `<div class=color-legend>` + `<div class=color-legend-items>` + DISCOURSE_ORDER.map((role) => `<button class=legend-chip data-proof-role="${role}" aria-pressed="${state.proofFocusRole === role}" title="${esc2(state.lang === "zh" ? DISCOURSE_SPECS[role].descZh : DISCOURSE_SPECS[role].descEn)}" type="button">` + `<i class="legend-dot role-dot-${role}"></i>${esc2(roleShortLabel(role))}` + `<span class=legend-count>${dist.counts[role]}</span>` + `</button>`).join("") + `</div>` + `<div class=color-legend-controls>` + `<button class=chip data-action="toggle-sent-tags" aria-pressed="${state.showSentTags}" type="button">${esc2(t("sentTagsToggle"))}</button>` + (state.proofFocusRole ? `<button class=action-btn data-action="reset-proof-focus" type="button">${esc2(t("adaptResetFocus"))}</button>` : `<span class=muted-label style="font-size:11.5px">${esc2(t("clickRoleHint"))}</span>`) + `</div></div>`;
    const galleyHtml = classifiedBlocks.map((item) => {
      const hasFocus = Boolean(state.proofFocusRole);
      const matches = !hasFocus || item.sentences.some((s) => s.role === state.proofFocusRole);
      return `<article class="galley-block${hasFocus && !matches ? " is-dimmed" : ""}" style="${hasFocus && !matches ? "opacity:0.24" : ""}">` + `<div class=galley-margin>` + `<span class=galley-idx>P${String(item.block.index + 1).padStart(2, "0")}</span>` + `<button class="role-pill dr-${item.primary_role}" data-proof-role="${item.primary_role}" type="button">${esc2(roleShortLabel(item.primary_role))}</button>` + (item.block.nodeId ? `<button class=loc-link data-node="${esc2(item.block.nodeId)}" type="button">${esc2(nodeTitle(state.result.nodeById.get(item.block.nodeId)))}</button>` : "") + `</div>` + `<div class=galley-prose>${renderSentenceSpans(item.sentences, state.proofFocusRole, state.showSentTags, "proof")}</div>` + `</article>`;
    }).join("");
    return headerHtml + renderDiscourseDna([{ label: t("dnaDoc"), dist }], state.proofFocusRole, "proof", { primary: chains }) + legendHtml + `<div class=galley>${galleyHtml}</div>`;
  }
  const firstClaim = prose.paragraphs.find((b) => hasClaimSignal(b.text));
  const firstEvidence = prose.paragraphs.find((b) => hasEvidenceSignal(b.text));
  const firstBridge = prose.paragraphs.find((b) => hasBridgeSignal(b.text));
  const step = (cls, label, block) => `<button class="chain-step ${cls}" ${block?.nodeId ? `data-node="${esc2(block.nodeId)}"` : ""} type="button">` + `<span class=chain-kicker><i></i>${esc2(label)}</span>` + `<span class=chain-quote>${esc2(block ? (block.sentences[0] ?? block.text).slice(0, 68) : "—")}</span>` + `</button>`;
  const blocksHtml = prose.blocks.map((block) => {
    const nodeFindings = block.nodeId ? state.result.findings.filter((f) => f.node_id === block.nodeId) : [];
    const spans = [
      ...block.issues.flatMap((issue) => issue.spans.map((span) => ({ span, severity: issue.severity }))),
      ...nodeFindings.filter((f) => f.layer === "structure" && f.spans?.length).flatMap((f) => (f.spans ?? []).map((span) => ({ span, severity: f.severity })))
    ];
    const notes = nodeFindings.map((f) => `<span>· ${esc2(ruleTitle(f.code, state.lang))}</span>`).join("");
    return `<article class=galley-block>` + `<div class=galley-margin>` + `<span class=galley-idx>P${String(block.index + 1).padStart(2, "0")}</span>` + `<span class="role-tag role-${esc2(block.role)}">${esc2(t(block.role))}</span>` + (block.nodeId ? `<button class=loc-link data-node="${esc2(block.nodeId)}" type="button">${esc2(nodeTitle(state.result.nodeById.get(block.nodeId)))}</button>` : "") + `</div>` + `<div>` + `<div class=galley-prose>${proofMarkup(block.text, spans)}</div>` + (notes ? `<div class=galley-notes>${notes}</div>` : "") + `</div>` + `</article>`;
  }).join("");
  return headerHtml + `<div class=arg-chain>` + step("chain-claim", t("claim"), firstClaim) + step("chain-evidence", t("evidence"), firstEvidence) + step("chain-bridge", t("bridge"), firstBridge) + `</div>` + `<div class=galley>${blocksHtml}</div>`;
}
function conceptsView() {
  const violatedIds = new Set(state.result.findings.filter((f) => f.code === "BANNED_ALIAS_USED").flatMap((f) => f.related_ids));
  const data = [...state.result.concepts].sort((a, b) => (state.result.nodeById.get(a.defined_at || "")?.order ?? 999999) - (state.result.nodeById.get(b.defined_at || "")?.order ?? 999999));
  if (!data.length) {
    return `<div class=empty-note>${esc2(t("noConcepts"))}</div>`;
  }
  const rows = data.map((c) => {
    const aliases = Array.isArray(c.banned_aliases) ? c.banned_aliases : [];
    const deps = Array.isArray(c.depends_on) ? c.depends_on : [];
    const uses = state.result.conceptUses.get(c.id) ?? [];
    const hit = violatedIds.has(c.id);
    const bannedHtml = aliases.length ? `<div class="banned-note${hit ? " is-hit" : ""}">${esc2(t("avoid"))}：${esc2(aliases.join("、"))}${hit ? `（${esc2(t("avoidHit"))}）` : ""}</div>` : "";
    const depHtml = deps.map((id) => esc2(state.result.conceptById.get(id)?.term || id)).join(" · ") || `<span class=muted-label>${esc2(t("none"))}</span>`;
    const usesHtml = uses.length ? `<div class=inline-list>${uses.map(nodeLink).join("")}</div>` : `<span class=muted-label>${esc2(t("none"))}</span>`;
    return `<tr>` + `<td><div class=term-name>${esc2(c.term || c.id)}</div><div class=term-id>${esc2(c.id)}</div>${bannedHtml}</td>` + `<td>${c.defined_at ? nodeLink(c.defined_at) : `<span class=muted-label>${esc2(t("undefined"))}</span>`}</td>` + `<td>${depHtml}</td>` + `<td>${usesHtml}</td>` + `</tr>`;
  }).join("");
  return `<table class=ed-table><thead><tr>` + `<th>${esc2(t("colTerm"))}</th><th>${esc2(t("colDefined"))}</th><th>${esc2(t("colPrereq"))}</th><th>${esc2(t("colRefs"))}</th>` + `</tr></thead><tbody>${rows}</tbody></table>`;
}
function isDescendant(n, parent) {
  let id = n.parentId;
  while (id) {
    if (id === parent.id)
      return true;
    id = state.result.nodeById.get(id)?.parentId ?? null;
  }
  return false;
}
function densityView() {
  const labels = DENSITY_LABELS[state.lang];
  const sections = state.result.nodes.filter((x) => x.node.kind === "section");
  if (!sections.length) {
    return `<div class=empty-note>${esc2(t("noSections"))}</div>`;
  }
  const legend = DENSITY_ORDER.map((d) => `<span class=legend-item><i class="swatch d-${d}"></i>${esc2(labels[d])}</span>`).join("");
  const rows = sections.map((s) => {
    const ps = state.result.nodes.filter((p) => p.node.kind === "paragraph" && p.order > s.order && p.order <= s.end && isDescendant(p, s));
    const segs = ps.map((p) => {
      const d = p.node.density_type;
      const cls = d && DENSITY_ORDER.includes(d) ? "d-" + d : "d-none";
      const alert = state.result.findings.some((x) => x.node_id === p.id && x.code === "ABSTRACT_STREAK");
      return `<button class="rhythm-seg ${cls}${alert ? " is-alert" : ""}" data-node="${esc2(p.id)}" type="button" title="${esc2((p.node.title || p.id) + " · " + (d ? labels[d] : "—"))}"></button>`;
    }).join("");
    return `<div class=density-section>` + `<div><div class=density-sec-title>${esc2(s.node.title || s.id)}</div><span class=density-sec-count>${ps.length} ${esc2(t("paragraphs"))}</span></div>` + `<div class=rhythm-bar>${segs || `<span class=muted-label>—</span>`}</div>` + `</div>`;
  }).join("");
  return `<div class=density-legend>${legend}</div>${rows}`;
}
function impactView() {
  const options = [
    ...state.result.nodes.map((n) => [
      "node:" + n.id,
      `${t("nodeKindPrefixNode")} · ${n.node.title || n.id}`
    ]),
    ...state.result.concepts.map((c) => [
      "concept:" + c.id,
      `${t("nodeKindPrefixConcept")} · ${c.term || c.id}`
    ])
  ];
  const preferred = state.result.nodeById.has(state.selected) ? "node:" + state.selected : options[0]?.[0] || "";
  const target = state.impactTarget || preferred;
  const [kind, ...tail] = target.split(":");
  const id = tail.join(":");
  const items = id ? findImpact(state.result, id, kind === "concept" ? "concept" : "node") : [];
  const rows = items.map((x, i) => `<div class=impact-row>` + `<span class=impact-num>${String(i + 1).padStart(2, "0")}</span>` + `<div>${nodeLink(x.node_id)}</div>` + `<div class=impact-reasons>${x.reasons.map((r) => esc2(localizeImpactReason(r, state.lang))).join(" · ")}</div>` + `</div>`).join("");
  return `<div class=impact-bar>` + `<select id=impact-target class=impact-select>${options.map(([v, l]) => `<option value="${esc2(v)}" ${v === target ? "selected" : ""}>${esc2(l)}</option>`).join("")}</select>` + `<span class=muted-label>${items.length} ${esc2(t("impactCount"))}</span>` + `</div>` + (rows || `<div class=empty-note>${esc2(t("noImpact"))}</div>`);
}
function renderColoredColumn(blocks, statusByMove, isExemplar) {
  let lastSection = "";
  const parts = [];
  for (const b of blocks) {
    if (b.section_title !== lastSection) {
      lastSection = b.section_title;
      parts.push(`<div class=logic-sec-divider>${esc2(b.section_title)}</div>`);
    }
    const hasFilter = Boolean(state.adaptFocusMove || state.adaptFocusRole);
    const matchesFilter = state.adaptFocusMove ? b.moves.includes(state.adaptFocusMove) : state.adaptFocusRole ? b.sentences.some((s) => s.role === state.adaptFocusRole) || b.primary_role === state.adaptFocusRole : false;
    const focusCls = hasFilter ? matchesFilter ? " is-spotlit" : " is-dimmed" : "";
    const roleChip = b.kind === "code" ? `<button class="role-pill dr-${b.primary_role}" data-focus-role="${b.primary_role}" type="button">${esc2(b.primary_role === "evidence" ? t("codeOutTag") : t("codeProcTag"))}</button>` : b.kind === "figure" ? `<button class="role-pill dr-evidence" data-focus-role="evidence" type="button">${esc2(t("figureTag"))}</button>` : `<button class="role-pill dr-${b.primary_role}" data-focus-role="${b.primary_role}" type="button">${esc2(roleFullLabel(b.primary_role))}</button>`;
    const primaryMoveChip = b.primary_move ? `<button class="move-pill grp-${MOVE_SPECS[b.primary_move].group}" data-focus-move="${b.primary_move}" type="button">${esc2(state.lang === "zh" ? MOVE_SPECS[b.primary_move].labelZh : MOVE_SPECS[b.primary_move].labelEn)}</button>` : "";
    let gapFlag = "";
    if (isExemplar && b.moves.length > 0) {
      const hasMissing = b.moves.some((m) => statusByMove.get(m) === "missing");
      const hasPartial = b.moves.some((m) => statusByMove.get(m) === "partial");
      if (hasMissing) {
        gapFlag = `<span class="gap-flag is-missing">${esc2(t("adaptMissingInTarget"))}</span>`;
      } else if (hasPartial) {
        gapFlag = `<span class="gap-flag is-partial">${esc2(t("adaptPartialInTarget"))}</span>`;
      }
    }
    let bodyHtml;
    if (b.kind === "paragraph") {
      bodyHtml = renderSentenceSpans(b.sentences, state.adaptFocusRole, state.showSentTags, "adapt");
    } else {
      const preview = b.kind === "code" && b.text.length > 260 ? b.text.slice(0, 260) + `
…` : b.text;
      bodyHtml = esc2(preview);
    }
    parts.push(`<article class="logic-block dr-${b.primary_role}${b.kind === "code" ? " is-code" : b.kind === "figure" ? " is-figure" : ""}${focusCls}">` + `<div class=logic-block-tags>${roleChip}${primaryMoveChip}${gapFlag}</div>` + `<div class=logic-block-text>${bodyHtml}</div>` + `</article>`);
  }
  return parts.join("") || `<div class=empty-note>${esc2(t("noFindings"))}</div>`;
}
function renderDeepAuditColumn(audit, doc) {
  const units = audit.discourse_units.filter((u) => u.doc === doc);
  let lastSec = "";
  const parts = [];
  for (const u of units) {
    if (u.section !== lastSec) {
      lastSec = u.section;
      parts.push(`<div class=logic-sec-divider>${esc2(u.section)}</div>`);
    }
    const hasFilter = Boolean(state.deepFocusRole);
    const matches = !hasFilter || u.role === state.deepFocusRole;
    const focusCls = hasFilter ? matches ? " is-spotlit" : " is-dimmed" : "";
    parts.push(`<article class="logic-block dr-${u.role}${focusCls}">` + `<div class=deep-unit-meta>` + `<span class=deep-unit-id>${esc2(u.id)}</span>` + `<button class="role-pill dr-${u.role}" data-deep-role="${u.role}" type="button">${esc2(roleFullLabel(u.role))}</button>` + (u.implicit ? `<span class=deep-implicit-tag>${esc2(t("deepImplicit"))}</span>` : "") + (u.supports?.length ? `<span class=deep-edge-tag>→ ${esc2(t("deepSupports"))} ${esc2(u.supports.join(", "))}</span>` : "") + `</div>` + `<div class=logic-block-text><span class="sent-role sr-${u.role}" data-deep-role="${u.role}">${esc2(u.text)}</span></div>` + (u.weakness ? `<div class=deep-weakness>⚠ ${esc2(u.weakness)}</div>` : "") + `</article>`);
  }
  return parts.join("") || `<div class=empty-note>${esc2(t("noFindings"))}</div>`;
}
function editorSource() {
  const text = el("source-editor").value;
  return text === state.rawSource.replace(/\r\n?/g, `
`) ? state.rawSource : text;
}
function renderDeepAuditView(modeSwitchHtml) {
  const a = state.deepAudit;
  const stats = computeDeepLogicStats(a);
  const rows = [];
  if (stats.exemplar_distribution) {
    rows.push({ label: t("dnaExemplar"), dist: stats.exemplar_distribution });
  }
  rows.push({
    label: stats.exemplar_distribution ? t("dnaTarget") : t("dnaDoc"),
    dist: stats.target_distribution
  });
  const barHtml = rows.map((row) => {
    const segs = DISCOURSE_ORDER.map((role) => {
      const pct = row.dist.ratios[role] * 100;
      if (pct <= 0)
        return "";
      const dim = state.deepFocusRole && state.deepFocusRole !== role ? " is-dimmed" : "";
      const title = `${roleFullLabel(role)} · ${Math.round(pct)}% (${row.dist.counts[role]} ${t("units")})`;
      return `<button class="dna-seg r-${role}${dim}" style="flex:${row.dist.counts[role]} 0 0" data-deep-role="${role}" title="${esc2(title)}" type="button"></button>`;
    }).join("");
    return `<div class=dna-row>` + `<span class=dna-label>${esc2(row.label)}</span>` + `<div class=dna-track>${segs}</div>` + `<span class=dna-count>${row.dist.total_units}${esc2(t("units"))}</span>` + `</div>`;
  }).join("");
  const legendHtml = `<div class=color-legend>` + `<div class=color-legend-items>` + DISCOURSE_ORDER.filter((role) => role !== "unknown").map((role) => {
    const exCnt = stats.exemplar_distribution?.counts[role];
    const tgCnt = stats.target_distribution.counts[role];
    const countText = exCnt !== undefined ? `${exCnt}/${tgCnt}` : `${tgCnt}`;
    return `<button class=legend-chip data-deep-role="${role}" aria-pressed="${state.deepFocusRole === role}" type="button">` + `<i class="legend-dot role-dot-${role}"></i>${esc2(roleShortLabel(role))}` + `<span class=legend-count>${countText}</span>` + `</button>`;
  }).join("") + `</div>` + `<div class=color-legend-controls>` + (state.deepFocusRole ? `<button class=action-btn data-action="reset-deep-focus" type="button">${esc2(t("adaptResetFocus"))}</button>` : `<span class=muted-label style="font-size:11.5px">${esc2(t("clickRoleHint"))}</span>`) + `</div></div>`;
  const gapsHtml = a.semantic_gaps.map((g) => {
    const catLabel = state.lang === "zh" ? SEMANTIC_GAP_LABELS[g.category].zh : SEMANTIC_GAP_LABELS[g.category].en;
    return `<li class=deep-gap-item>` + `<div><span class="sev-label sev-${g.severity}">${esc2(severityLabel(g.severity, state.lang))}</span><br/><span class=deep-gap-cat>${esc2(catLabel)}</span></div>` + `<div>` + `<div class=finding-code-row><span class=finding-title>${esc2(g.title)}</span>${g.location ? `<span class=rule-code>${esc2(g.location)}</span>` : ""}</div>` + (g.quote ? `<div class=deep-gap-quote>${esc2(g.quote)}</div>` : "") + `<div class=finding-msg>${esc2(g.explanation)}</div>` + `<div class=finding-sug>${esc2(g.fix_suggestion)}</div>` + `</div></li>`;
  }).join("");
  const hasEx = a.discourse_units.some((u) => u.doc === "exemplar");
  const columnsHtml = hasEx ? `<div class=color-columns>` + `<div><div class=color-col-head><span class=color-col-title>${esc2(a.exemplar_title || t("dnaExemplar"))}</span><span class=muted-label>${stats.exemplar_distribution?.total_units ?? 0}${esc2(t("units"))}</span></div>` + `<div class=color-col-scroll>${renderDeepAuditColumn(a, "exemplar")}</div></div>` + `<div><div class=color-col-head><span class=color-col-title>${esc2(a.document_title)}</span><span class=muted-label>${stats.target_distribution.total_units}${esc2(t("units"))}</span></div>` + `<div class=color-col-scroll>${renderDeepAuditColumn(a, "target")}</div></div>` + `</div>` : `<div class=color-col-scroll style="margin-top:12px">${renderDeepAuditColumn(a, "target")}</div>`;
  const arcHtml = a.adaptation_arc?.length ? `<h3 class=adapt-subhead>${esc2(t("deepArcTitle"))}</h3>` + `<table class=ed-table><thead><tr>` + `<th>${esc2(t("deepStage"))}</th><th>${esc2(t("deepExPattern"))}</th><th>${esc2(t("deepTgStatus"))}</th><th>${esc2(t("deepRewriteDir"))}</th>` + `</tr></thead><tbody>` + a.adaptation_arc.map((row) => {
    const stCls = row.target_status === "aligned" ? "st-matched" : row.target_status === "shallow" ? "st-partial" : "st-missing";
    const stLbl = row.target_status === "aligned" ? t("deepAligned") : row.target_status === "shallow" ? t("deepShallow") : t("adaptMissing");
    return `<tr>` + `<td><strong>${esc2(row.stage)}</strong></td>` + `<td>${esc2(row.exemplar_pattern)}</td>` + `<td><span class="status-tag ${stCls}">${esc2(stLbl)}</span></td>` + `<td>${esc2(row.rewrite_instruction)}</td>` + `</tr>`;
  }).join("") + `</tbody></table>` : "";
  const rewritesHtml = a.paragraph_rewrites?.length ? `<h3 class=adapt-subhead>${esc2(t("deepRewritesTitle"))}</h3>` + a.paragraph_rewrites.map((rw) => `<div class=rewrite-card>` + `<div class=action-title>${esc2(rw.target_section)}</div>` + `<div class=action-detail>${esc2(rw.diagnosis)}</div>` + `<div class=rewrite-grid>` + (rw.draft_before ? `<div class=rewrite-box><span class=rewrite-box-kicker>${esc2(t("deepBefore"))}</span>${esc2(rw.draft_before)}</div>` : "") + `<div class="rewrite-box is-after"><span class=rewrite-box-kicker>${esc2(t("deepAfter"))}</span>${esc2(rw.suggested_after)}</div>` + `</div>` + (rw.factual_checks_needed?.length ? `<div class=rewrite-checks><strong>${esc2(t("deepFactsNeeded"))}：</strong>${rw.factual_checks_needed.map(esc2).join("；")}</div>` : "") + `</div>`).join("") : "";
  return `<div class=adapt-toolbar style="padding-top:0">` + `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">` + modeSwitchHtml + `<button class="action-btn primary" data-action="load-deep-json" type="button">${esc2(t("importDeepJson"))}</button>` + `<button class=action-btn data-action="export-deep-html" type="button">${esc2(t("exportDeepHtml"))}</button>` + `</div>` + `<span class=muted-label style="font-size:11.5px">${esc2(state.deepAuditSource)}</span>` + `</div>` + `<div class=deep-banner>` + `<div class=deep-banner-meta><span>${esc2(a.generated_by || "MCP / Skill Deep Semantic Audit")}</span><span>${esc2(t("deepOfflineNote"))}</span></div>` + `<strong>${a.mode === "adapt" ? "范本与目标 / Adapt" : "主编辑器 / Editor"} · ${sourceStatus(a, a.mode === "adapt" ? state.adaptTarget : editorSource(), state.adaptExemplar)}</strong><br>` + `${esc2(a.summary)}` + `</div>` + `<div class=adapt-score-strip>` + `<div class=adapt-big-score>${a.overall_logic_score}<small> / 100 · ${esc2(t("deepScoreLabel"))}</small></div>` + `<div class=adapt-telemetry>` + `<span>${esc2(t("deepGapsCount"))} <strong>${a.semantic_gaps.length}</strong></span>` + `<span>${esc2(t("deepImplicitCount"))} <strong>${stats.implicit_units}</strong></span>` + `<span>${esc2(t("deepEdgesCount"))} <strong>${stats.support_edges}</strong></span>` + `<span>${esc2(t("deepWeakCount"))} <strong>${stats.weakness_annotations}</strong></span>` + `</div></div>` + `<div class=dna-panel style="grid-template-columns:1fr"><div class=dna-bars>${barHtml}</div></div>` + legendHtml + `<h3 class=adapt-subhead>${esc2(t("deepGapsTitle"))}</h3>` + `<ul class=deep-gap-list>${gapsHtml || `<div class=empty-note>${esc2(t("noFindings"))}</div>`}</ul>` + `<h3 class=adapt-subhead>${esc2(t("deepUnitsTitle"))}</h3>` + columnsHtml + arcHtml + rewritesHtml;
}
function adaptView() {
  const modeSwitchHtml = `<div class=mode-switch>` + `<button data-adapt-mode="local" aria-pressed="${state.adaptMode === "local"}" type="button">${esc2(t("adaptModeLocal"))}</button>` + `<button data-adapt-mode="deep" aria-pressed="${state.adaptMode === "deep"}" type="button">${esc2(t("adaptModeDeep"))}</button>` + `</div>`;
  if (state.adaptMode === "deep") {
    return renderDeepAuditView(modeSwitchHtml);
  }
  const r = state.adaptReport;
  const exT = r.exemplar.telemetry;
  const tgT = r.target.telemetry;
  const statusByMove = new Map(r.move_matrix.map((row) => [row.kind, row.status]));
  const statusText = (s) => s === "matched" ? t("adaptMatched") : s === "partial" ? t("adaptPartial") : s === "not_applicable" ? t("adaptNA") : t("adaptMissing");
  const condPresets = [
    ["interactive_demo", t("adaptNoFrontend")],
    ["batch_benchmark", t("adaptNoBatch")],
    ["calibration", t("adaptNoCalib")]
  ];
  const conditionsHtml = `<div class=adapt-conditions>` + `<span>${esc2(t("adaptCondLabel"))}</span>` + condPresets.map(([kind, label]) => `<button class=chip data-toggle-optional="${kind}" aria-pressed="${state.adaptOptionalMoves.includes(kind)}" type="button">${esc2(label)}</button>`).join("") + `</div>`;
  const flowHtml = r.move_matrix.map((row, idx) => `${idx > 0 ? `<span class=flow-arrow>→</span>` : ""}` + `<button class="flow-node st-${row.status}${row.order_inverted ? " is-inverted" : ""}${state.adaptFocusMove === row.kind ? " is-focused" : ""}" data-focus-move="${row.kind}" title="${esc2(row.order_inverted ? t("adaptOrderInversions") : statusText(row.status))}" type="button">${row.order_inverted ? "⇄ " : ""}${esc2(state.lang === "zh" ? row.label_zh : row.label_en)}</button>`).join("");
  const orderAlertHtml = r.order_inversions.length ? `<div class=order-alert>` + `<div class=order-alert-title>⇄ ${esc2(t("adaptOrderAlertTitle"))} (${r.order_inversions.length})</div>` + `<ul>${r.order_inversions.map((inv) => `<li><strong>[${inv.severity}]</strong> ${esc2(state.lang === "zh" ? inv.detail_zh : inv.detail_en)}</li>`).join("")}</ul>` + `</div>` : "";
  const dnaHtml = renderDiscourseDna([
    { label: t("dnaExemplar"), dist: r.exemplar.discourse },
    { label: t("dnaTarget"), dist: r.target.discourse }
  ], state.adaptFocusRole, "adapt", { primary: r.target.chains, ref: r.exemplar.chains });
  const legendHtml = `<div class=color-legend>` + `<div class=color-legend-items>` + DISCOURSE_ORDER.map((role) => `<button class=legend-chip data-focus-role="${role}" aria-pressed="${state.adaptFocusRole === role}" title="${esc2(state.lang === "zh" ? DISCOURSE_SPECS[role].descZh : DISCOURSE_SPECS[role].descEn)}" type="button">` + `<i class="legend-dot role-dot-${role}"></i>${esc2(roleShortLabel(role))}` + `<span class=legend-count>${r.exemplar.discourse.counts[role]}/${r.target.discourse.counts[role]}</span>` + `</button>`).join("") + `</div>` + `<div class=color-legend-controls>` + `<button class=chip data-action="toggle-sent-tags" aria-pressed="${state.showSentTags}" type="button">${esc2(t("sentTagsToggle"))}</button>` + (state.adaptFocusMove || state.adaptFocusRole ? `<button class=action-btn data-action="reset-adapt-focus" type="button">${esc2(t("adaptResetFocus"))}</button>` : `<span class=muted-label style="font-size:11.5px">${esc2(t("clickRoleHint"))}</span>`) + `</div></div>`;
  const matrixRows = r.move_matrix.map((row) => `<tr>` + `<td><button class="move-pill grp-${MOVE_SPECS[row.kind].group}" data-focus-move="${row.kind}" type="button">${esc2(state.lang === "zh" ? row.label_zh : row.label_en)}</button>${row.order_inverted ? `<span class=order-tag>⇄ ${esc2(t("adaptOrderInversions"))}</span>` : ""}<div class=term-id>${esc2(row.kind)}</div></td>` + `<td><span class="status-tag st-${row.status}">${esc2(statusText(row.status))}</span>${row.status === "missing" || row.status === "not_applicable" ? `<br/><button class=mini-toggle data-toggle-optional="${row.kind}" type="button">${esc2(row.status === "not_applicable" ? t("adaptRestoreReq") : t("adaptMarkNA"))}</button>` : ""}</td>` + `<td>${esc2(row.exemplar_sections.join(" / ") || "—")}</td>` + `<td>${esc2(row.target_sections.join(" / ") || "—")}</td>` + `<td>${esc2(state.lang === "zh" ? row.gap_zh : row.gap_en)}</td>` + `</tr>`).join("");
  const planRows = r.actions.map((a) => `<li>` + `<div><span class="prio-badge prio-${a.priority}">${a.priority}</span></div>` + `<div><div class=action-title>${esc2(state.lang === "zh" ? a.title_zh : a.title_en)}</div>` + `<div class=action-detail>${esc2(state.lang === "zh" ? a.detail_zh : a.detail_en)}</div></div>` + `</li>`).join("");
  const aiPrompt = state.lang === "zh" ? r.ai_prompt_zh : r.ai_prompt_en;
  const inputsDrawer = state.adaptInputsOpen ? `<div class=adapt-inputs>` + `<div>` + `<div class=adapt-pane-head><span class=adapt-pane-label>${esc2(t("adaptExemplarLabel"))}</span>` + `<button class=action-btn data-action="load-exemplar-file" type="button">${esc2(t("adaptLoadFile"))}</button></div>` + `<textarea id=adapt-exemplar-input class=adapt-textarea spellcheck="false">${esc2(state.adaptExemplar)}</textarea>` + `</div>` + `<div>` + `<div class=adapt-pane-head><span class=adapt-pane-label>${esc2(t("adaptTargetLabel"))}</span>` + `<button class=action-btn data-action="load-target-file" type="button">${esc2(t("adaptLoadFile"))}</button></div>` + `<textarea id=adapt-target-input class=adapt-textarea spellcheck="false">${esc2(state.adaptTarget)}</textarea>` + `</div>` + `</div>` : "";
  return `<div class=adapt-toolbar style="padding-top:0">` + `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">` + modeSwitchHtml + `<button class="action-btn${state.adaptInputsOpen ? " active" : ""}" data-action="toggle-adapt-inputs" type="button">${esc2(state.adaptInputsOpen ? t("adaptHideInputs") : t("adaptEditInputs"))}</button>` + `<button class=action-btn data-action="load-exemplar-file" type="button">${esc2(t("adaptLoadFile"))} · ①</button>` + `<button class=action-btn data-action="load-target-file" type="button">${esc2(t("adaptLoadFile"))} · ②</button>` + `<input id=adapt-section-filter class=adapt-section-input type="text" value="${esc2(state.adaptSectionFilter)}" placeholder="${esc2(t("adaptSectionPlaceholder"))}" />` + `</div>` + `<div style="display:flex;gap:8px;flex-wrap:wrap">` + `<button class="action-btn primary" data-action="run-adapt" type="button">${esc2(t("adaptRun"))}</button>` + `<button class=action-btn data-action="load-deep-json" type="button">${esc2(t("importDeepJson"))}</button>` + `<button class=action-btn data-copy="adapt-prompt" type="button">${esc2(t("adaptCopyPrompt"))}</button>` + `</div></div>` + conditionsHtml + inputsDrawer + `<div class=adapt-score-strip>` + `<div class=adapt-big-score>${r.alignment_score ?? "N/A"}<small>${r.alignment_score === null ? "" : " / 100"} · ${esc2(t("adaptScoreLabel"))}</small></div>` + `<div class=adapt-telemetry>` + `<span>${esc2(t("adaptMatched"))} <strong>${r.coverage.matched}</strong></span>` + `<span>${esc2(t("adaptPartial"))} <strong>${r.coverage.partial}</strong></span>` + `<span>${esc2(t("adaptMissing"))} <strong>${r.coverage.missing}</strong></span>` + (r.coverage.not_applicable ? `<span>${esc2(t("adaptNA"))} <strong>${r.coverage.not_applicable}</strong></span>` : "") + (r.order_inversions.length ? `<span style="color:var(--vermilion)">${esc2(t("adaptOrderInversions"))} <strong style="color:var(--vermilion)">${r.order_inversions.length}</strong></span>` : "") + `<span>Code <strong>${tgT.code_blocks}/${exT.code_blocks}</strong></span>` + `<span>Output <strong>${tgT.output_blocks}/${exT.output_blocks}</strong></span>` + `<span>Fig <strong>${tgT.figures}/${exT.figures}</strong></span>` + `<span>Ref <strong>${tgT.cross_refs}/${exT.cross_refs}</strong></span>` + `</div></div>` + dnaHtml + `<div class=flow-strip>${flowHtml}</div>` + orderAlertHtml + legendHtml + `<div class=color-columns>` + `<div>` + `<div class=color-col-head><span class=color-col-title>${esc2(r.exemplar.title)}</span><span class=muted-label>${r.exemplar.blocks.length} ${esc2(t("paragraphs"))}</span></div>` + `<div class=color-col-scroll>${renderColoredColumn(r.exemplar.blocks, statusByMove, true)}</div>` + `</div>` + `<div>` + `<div class=color-col-head><span class=color-col-title>${esc2(r.target.title)}</span><span class=muted-label>${r.target.blocks.length} ${esc2(t("paragraphs"))}</span></div>` + `<div class=color-col-scroll>${renderColoredColumn(r.target.blocks, statusByMove, false)}</div>` + `</div>` + `</div>` + `<h3 class=adapt-subhead>${esc2(t("adaptPlanTitle"))}</h3>` + `<ul class=action-plan>${planRows || `<div class=empty-note>${esc2(t("noFindings"))}</div>`}</ul>` + `<h3 class=adapt-subhead>${esc2(t("adaptMatrixTitle"))}</h3>` + `<table class=ed-table><thead><tr>` + `<th>${esc2(t("adaptColMove"))}</th><th>${esc2(t("adaptColStatus"))}</th><th>${esc2(t("adaptColEx"))}</th><th>${esc2(t("adaptColTg"))}</th><th>${esc2(t("adaptColGap"))}</th>` + `</tr></thead><tbody>${matrixRows}</tbody></table>` + `<h3 class=adapt-subhead>${esc2(t("adaptPromptTitle"))}</h3>` + `<div class=code-block id=adapt-prompt-box><button class=copy-mini data-copy="adapt-prompt" type="button">${esc2(t("copy"))}</button>${esc2(aiPrompt)}</div>`;
}
function guideView() {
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
        <div class=code-block><button class=copy-mini data-copy="mcp" type="button">${esc2(t("copy"))}</button>${esc2(mcpSnippet)}</div>
        <p style="margin-top:14px">或在终端 / CI / 无 MCP 的命令行 Agent 中使用零依赖 CLI：</p>
        <div class=code-block><button class=copy-mini data-copy="cli" type="button">${esc2(t("copy"))}</button>${esc2(cliSnippet)}</div>
      </section>

      <section class=guide-section>
        <h3>日常起草：Markdown + 可选结构指令</h3>
        <p>无需手写 JSON，直接粘贴 Markdown / LaTeX 即可跑论证单测与 7 角色着色；需要跨章节检查术语顺序、禁用别名、承诺与作用域时，按需插入标准 HTML 注释：</p>
        <div class=code-block><button class=copy-mini data-copy="md-dir" type="button">${esc2(t("copy"))}</button>${esc2(MD_STARTER.zh.trim())}</div>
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
      <div class=code-block><button class=copy-mini data-copy="mcp" type="button">${esc2(t("copy"))}</button>${esc2(mcpSnippet)}</div>
      <p style="margin-top:14px">Or run the zero-dependency CLI directly:</p>
      <div class=code-block><button class=copy-mini data-copy="cli" type="button">${esc2(t("copy"))}</button>${esc2(cliSnippet)}</div>
    </section>

    <section class=guide-section>
      <h3>Markdown Drafts vs. Manuscript IR JSON</h3>
      <p>Start with plain <strong>Markdown</strong> or <strong>LaTeX</strong> for instant checks. Add optional HTML comment directives whenever you want cross-section concept, alias, promise, and scope checks:</p>
      <div class=code-block><button class=copy-mini data-copy="md-dir" type="button">${esc2(t("copy"))}</button>${esc2(MD_STARTER.en.trim())}</div>
      <div class=guide-actions>
        <button class="action-btn primary" data-action="try-template" type="button">Try this template in editor</button>
        <button class=action-btn data-action="open-editor" type="button">Paste my own draft</button>
      </div>
    </section>
  </div>`;
}
function renderView() {
  document.querySelectorAll(".tab").forEach((x) => x.setAttribute("aria-selected", String(x.dataset.tab === state.tab)));
  renderMasthead();
  renderExcerpt();
  el("view").innerHTML = state.tab === "diagnostics" ? diagnosticsView() : state.tab === "argument" ? argumentView() : state.tab === "adapt" ? adaptView() : state.tab === "concepts" ? conceptsView() : state.tab === "density" ? densityView() : state.tab === "impact" ? impactView() : guideView();
}
function render() {
  updateChrome();
  el("tree").innerHTML = `<ul class=tree-list>${renderTreeNode(state.ir.document)}</ul>`;
  renderView();
}
function selectNode(id) {
  if (!state.result.nodeById.has(id))
    return;
  state.selected = id;
  state.impactTarget = "node:" + id;
  if (state.tab === "guide")
    state.tab = "diagnostics";
  render();
}
function tryLoadDeepAudit(raw, sourceLabel) {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}"))
    return false;
  try {
    const parsed = JSON.parse(trimmed);
    if (!isDeepLogicAuditObject(parsed))
      return false;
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
function applySource(raw, fileName, profile = state.profile, exampleId = null) {
  if (!raw.trim()) {
    toast(t("toastEmpty"));
    return;
  }
  if (tryLoadDeepAudit(raw, fileName)) {
    return;
  }
  const bundle = analyzeInput(raw, {
    proseProfile: profile,
    title: fileName.replace(/\.[^.]+$/, "")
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
  el("source-editor").value = raw;
  render();
}
function loadExample(ex) {
  const { raw, fileName } = getExamplePayload(ex, state.lang);
  applySource(raw, fileName, ex.defaultProfile, ex.id);
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function setEditorOpen(open) {
  state.editorOpen = open;
  el("editor-drawer").hidden = !open;
  el("toggle-editor").classList.toggle("active", open);
  if (open) {
    const editor = el("source-editor");
    editor.value = state.rawSource;
    editor.focus();
  }
}
function setExportOpen(open) {
  state.exportOpen = open;
  el("export-popover").hidden = !open;
  el("export-trigger").setAttribute("aria-expanded", String(open));
}
function openWithStarterTemplate() {
  setEditorOpen(true);
  const editor = el("source-editor");
  editor.value = MD_STARTER[state.lang].trim();
  applySource(editor.value, "my-draft.md", "balanced", null);
  state.tab = "diagnostics";
  renderView();
  editor.focus();
  toast(t("toastDone"));
}
el("theme-toggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem("site-theme", next);
  } catch {}
});
el("lang-toggle").addEventListener("click", () => {
  state.lang = state.lang === "zh" ? "en" : "zh";
  try {
    localStorage.setItem("mil-lang", state.lang);
  } catch {}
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
el("open-file").addEventListener("click", () => el("file-input").click());
el("toggle-editor").addEventListener("click", () => setEditorOpen(!state.editorOpen));
el("editor-close").addEventListener("click", () => setEditorOpen(false));
el("editor-template").addEventListener("click", openWithStarterTemplate);
el("export-trigger").addEventListener("click", (e) => {
  e.stopPropagation();
  setExportOpen(!state.exportOpen);
});
el("example-select").addEventListener("change", (e) => {
  const id = e.currentTarget.value;
  const ex = BUILTIN_EXAMPLES.find((item) => item.id === id);
  if (ex)
    loadExample(ex);
});
el("profile-select").addEventListener("change", (e) => {
  const prof = e.currentTarget.value;
  applySource(state.rawSource, state.fileName, prof, state.activeExampleId);
});
el("editor-run").addEventListener("click", () => {
  applySource(el("source-editor").value, state.activeExampleId ? "my-draft.md" : state.fileName, state.profile, null);
  if (state.tab === "guide")
    state.tab = "diagnostics";
  renderView();
  toast(t("toastDone"));
});
el("editor-clear").addEventListener("click", () => {
  const editor = el("source-editor");
  editor.value = "";
  editor.focus();
});
el("source-editor").addEventListener("input", () => {
  if (state.adaptMode === "deep" && state.tab === "adapt")
    renderView();
});
el("source-editor").addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
    e.preventDefault();
    applySource(el("source-editor").value, state.activeExampleId ? "my-draft.md" : state.fileName, state.profile, null);
    if (state.tab === "guide")
      state.tab = "diagnostics";
    renderView();
    toast(t("toastDone"));
  }
});
el("export-report").addEventListener("click", () => {
  setExportOpen(false);
  download("audit-report.html", createAuditReport(state.ir, state.result, state.fileName), "text/html;charset=utf-8");
  toast(t("toastHtml"));
});
el("export-json").addEventListener("click", () => {
  setExportOpen(false);
  download("audit-report.json", JSON.stringify(createUnifiedReport(state.ir, state.result, state.fileName), null, 2), "application/json;charset=utf-8");
  toast(t("toastJson"));
});
el("export-ir").addEventListener("click", () => {
  setExportOpen(false);
  download("manuscript-ir.json", JSON.stringify(state.ir, null, 2), "application/json;charset=utf-8");
  toast(t("toastIr"));
});
function syncAdaptInputs() {
  const exEl = document.getElementById("adapt-exemplar-input");
  const tgEl = document.getElementById("adapt-target-input");
  const secEl = document.getElementById("adapt-section-filter");
  if (exEl && exEl.value !== state.adaptExemplar.replace(/\r\n?/g, `
`))
    state.adaptExemplar = exEl.value;
  if (tgEl && tgEl.value !== state.adaptTarget.replace(/\r\n?/g, `
`))
    state.adaptTarget = tgEl.value;
  if (secEl)
    state.adaptSectionFilter = secEl.value.trim();
}
function runAdaptCompare() {
  syncAdaptInputs();
  state.adaptReport = compareToBlueprint(state.adaptExemplar, state.adaptTarget, {
    exemplarTitle: state.adaptExemplarName,
    targetTitle: state.adaptTargetName,
    sectionFilter: state.adaptSectionFilter || undefined,
    proseProfile: state.profile,
    optionalMoves: state.adaptOptionalMoves
  });
  renderView();
  toast(t("toastDone"));
}
el("adapt-exemplar-file").addEventListener("change", async (e) => {
  const input = e.currentTarget;
  const file = input.files?.[0];
  if (!file)
    return;
  state.adaptExemplar = await file.text();
  state.adaptExemplarName = file.name;
  runAdaptCompare();
  input.value = "";
});
el("adapt-target-file").addEventListener("change", async (e) => {
  const input = e.currentTarget;
  const file = input.files?.[0];
  if (!file)
    return;
  state.adaptTarget = await file.text();
  state.adaptTargetName = file.name;
  runAdaptCompare();
  input.value = "";
});
el("deep-audit-file").addEventListener("change", async (e) => {
  const input = e.currentTarget;
  const file = input.files?.[0];
  if (!file)
    return;
  const text = await file.text();
  if (!tryLoadDeepAudit(text, file.name)) {
    toast(t("deepToastInvalid"));
  }
  input.value = "";
});
el("file-input").addEventListener("change", async (e) => {
  const input = e.currentTarget;
  const file = input.files?.[0];
  if (!file)
    return;
  try {
    applySource(await file.text(), file.name, state.profile, null);
    if (state.tab === "guide")
      state.tab = "diagnostics";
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
  if (e.relatedTarget === null)
    document.body.classList.remove("drag-over");
});
window.addEventListener("drop", async (e) => {
  e.preventDefault();
  document.body.classList.remove("drag-over");
  const file = e.dataTransfer?.files?.[0];
  if (!file)
    return;
  try {
    applySource(await file.text(), file.name, state.profile, null);
    if (state.tab === "guide")
      state.tab = "diagnostics";
    renderView();
    toast(t("toastDone"));
  } catch (err) {
    toast(err instanceof Error ? err.message : "Invalid file");
  }
});
document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => {
  state.tab = b.dataset.tab;
  renderView();
}));
el("view").addEventListener("change", (e) => {
  if (e.target.id === "impact-target") {
    state.impactTarget = e.target.value;
    renderView();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.exportOpen)
    setExportOpen(false);
});
document.addEventListener("click", async (e) => {
  const target = e.target;
  if (!(target instanceof HTMLElement))
    return;
  if (state.exportOpen && !target.closest("#export-menu")) {
    setExportOpen(false);
  }
  const copyBtn = target.closest("[data-copy]");
  if (copyBtn?.dataset.copy) {
    let text = "";
    if (copyBtn.dataset.copy === "adapt-prompt") {
      text = state.lang === "zh" ? state.adaptReport.ai_prompt_zh : state.adaptReport.ai_prompt_en;
    } else {
      const pre = copyBtn.parentElement;
      text = pre ? pre.textContent?.replace(copyBtn.textContent ?? "", "").trim() ?? "" : "";
    }
    try {
      await navigator.clipboard.writeText(text);
      toast(t("copied"));
    } catch {}
    return;
  }
  const actionBtn = target.closest("[data-action]");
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
    el("adapt-exemplar-file").click();
    return;
  }
  if (actionBtn?.dataset.action === "load-target-file") {
    el("adapt-target-file").click();
    return;
  }
  if (actionBtn?.dataset.action === "load-deep-json") {
    el("deep-audit-file").click();
    return;
  }
  if (actionBtn?.dataset.action === "export-deep-html") {
    download("deep-logic-report.html", createDeepAuditReportHtml(state.deepAudit, state.deepAudit.mode === "adapt" ? state.adaptTarget : editorSource(), state.adaptExemplar), "text/html;charset=utf-8");
    toast(t("deepHtmlExported"));
    return;
  }
  if (actionBtn?.dataset.action === "reset-deep-focus") {
    state.deepFocusRole = null;
    renderView();
    return;
  }
  const adaptModeBtn = target.closest("[data-adapt-mode]");
  if (adaptModeBtn?.dataset.adaptMode) {
    syncAdaptInputs();
    state.adaptMode = adaptModeBtn.dataset.adaptMode;
    renderView();
    return;
  }
  const deepRoleBtn = target.closest("[data-deep-role]");
  if (deepRoleBtn?.dataset.deepRole) {
    const r = deepRoleBtn.dataset.deepRole;
    state.deepFocusRole = state.deepFocusRole === r ? null : r;
    renderView();
    return;
  }
  const optMoveBtn = target.closest("[data-toggle-optional]");
  if (optMoveBtn?.dataset.toggleOptional) {
    const m = optMoveBtn.dataset.toggleOptional;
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
  const proofModeBtn = target.closest("[data-proof-mode]");
  if (proofModeBtn?.dataset.proofMode) {
    state.proofMode = proofModeBtn.dataset.proofMode;
    renderView();
    return;
  }
  const proofRoleBtn = target.closest("[data-proof-role]");
  if (proofRoleBtn?.dataset.proofRole) {
    const r = proofRoleBtn.dataset.proofRole;
    state.proofFocusRole = state.proofFocusRole === r ? null : r;
    renderView();
    return;
  }
  const focusMoveBtn = target.closest("[data-focus-move]");
  if (focusMoveBtn?.dataset.focusMove) {
    const m = focusMoveBtn.dataset.focusMove;
    state.adaptFocusRole = null;
    state.adaptFocusMove = state.adaptFocusMove === m ? null : m;
    renderView();
    return;
  }
  const focusRoleBtn = target.closest("[data-focus-role]");
  if (focusRoleBtn?.dataset.focusRole) {
    const r = focusRoleBtn.dataset.focusRole;
    state.adaptFocusMove = null;
    state.adaptFocusRole = state.adaptFocusRole === r ? null : r;
    renderView();
    return;
  }
  const jumpSev = target.closest("[data-jump-sev]");
  if (jumpSev?.dataset.jumpSev) {
    state.tab = "diagnostics";
    state.sevFilter = jumpSev.dataset.jumpSev;
    state.onlySelectedNode = false;
    renderView();
    return;
  }
  const n = target.closest("[data-node]");
  if (n?.dataset.node) {
    selectNode(n.dataset.node);
    return;
  }
  const sev = target.closest("[data-sev]");
  if (sev?.dataset.sev) {
    state.sevFilter = sev.dataset.sev;
    renderView();
    return;
  }
  const layer = target.closest("[data-layer]");
  if (layer?.dataset.layer) {
    state.layerFilter = layer.dataset.layer;
    renderView();
    return;
  }
  const onlyNode = target.closest("[data-only-node]");
  if (onlyNode) {
    state.onlySelectedNode = !state.onlySelectedNode;
    renderView();
  }
});
el("source-editor").value = state.rawSource;
render();
