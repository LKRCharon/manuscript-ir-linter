import {
  classifyParagraphSentences,
  computeDiscourseDistribution,
  computeLogicChainMetrics,
  type ColoredSentence,
  type DiscourseDistribution,
  type DiscourseRole,
  type LogicChainMetrics,
} from "./discourse";
import {
  analyzeManuscript,
  countBySeverity,
  type AnalysisResult,
  type DensityType,
  type ManuscriptIR,
  type NodeRecord,
} from "./engine";
import {
  extractLatexSection,
  inspectLatexSignals,
  latexToIR,
  looksLikeLatex,
} from "./latex";
import { markdownToIR } from "./markdown";
import type { ProseProfile } from "./prose";

export type MoveKind =
  | "overview"
  | "taxonomy_map"
  | "setup_install"
  | "dual_entry"
  | "cli_walkthrough"
  | "output_example"
  | "batch_benchmark"
  | "calibration"
  | "python_api"
  | "interactive_demo"
  | "case_study"
  | "ablation_compare"
  | "caveat_boundary";

export interface MoveSpec {
  kind: MoveKind;
  group: "frame" | "exec" | "evidence" | "demo" | "caveat";
  labelZh: string;
  labelEn: string;
  roleZh: string;
  roleEn: string;
  priority: "P0" | "P1" | "P2";
}

export const MOVE_SPECS: Record<MoveKind, MoveSpec> = {
  overview: {
    kind: "overview",
    group: "frame",
    labelZh: "导语与流程预告",
    labelEn: "Opening & Workflow Preview",
    roleZh: "承接前文理论，给出配套工具包链接并预告本节完整操作路径。",
    roleEn: "Bridge prior theory to practice, link the companion toolkit, and preview the end-to-end flow.",
    priority: "P0",
  },
  taxonomy_map: {
    kind: "taxonomy_map",
    group: "frame",
    labelZh: "方法全景与前文回指",
    labelEn: "Method Map & Back-References",
    roleZh: "列出工具包支持的方法矩阵，并用交叉引用逐一回指前文对应章节。",
    roleEn: "Summarize supported methods and cross-reference each back to earlier theory sections.",
    priority: "P1",
  },
  setup_install: {
    kind: "setup_install",
    group: "exec",
    labelZh: "环境依赖与安装命令",
    labelEn: "Environment & Installation",
    roleZh: "交代运行时/版本要求，给出可直接复制执行的 clone/install 与配置步骤。",
    roleEn: "Specify runtime versions and provide copy-ready installation and setup commands.",
    priority: "P0",
  },
  dual_entry: {
    kind: "dual_entry",
    group: "frame",
    labelZh: "多入口使用模式总览",
    labelEn: "Usage Modes Overview",
    roleZh: "区分不同入口（如命令行 / Python 包 / 在线演示或预设回放 vs 实时模型）及其适用场景。",
    roleEn: "Contrast entrypoints (CLI, SDK, Web demo; preset replay vs. live model) and when to use each.",
    priority: "P1",
  },
  cli_walkthrough: {
    kind: "cli_walkthrough",
    group: "exec",
    labelZh: "命令行单次调用",
    labelEn: "CLI Single-Run Walkthrough",
    roleZh: "提供带真实模型与设备参数的命令行示例，演示最小可复现单次运行。",
    roleEn: "Provide a minimal reproducible CLI invocation with concrete model, prompt, and device flags.",
    priority: "P0",
  },
  output_example: {
    kind: "output_example",
    group: "evidence",
    labelZh: "真实输出示例与字段解读",
    labelEn: "Output Sample & Field Explanation",
    roleZh: "紧跟调用代码展示真实输出片段，并逐字段对应到前文公式与判定逻辑。",
    roleEn: "Show concrete terminal/program output immediately after code and map every field to theory.",
    priority: "P0",
  },
  batch_benchmark: {
    kind: "batch_benchmark",
    group: "evidence",
    labelZh: "批量数据集评测与续跑",
    labelEn: "Batch Benchmark & Checkpointing",
    roleZh: "从单次演示扩展到数据集批量评测，说明输入格式、汇总报告与断点续跑。",
    roleEn: "Scale from single-example runs to dataset benchmarking with schema, report export, and resume checkpoints.",
    priority: "P1",
  },
  calibration: {
    kind: "calibration",
    group: "evidence",
    labelZh: "阈值校准与独立验证",
    labelEn: "Threshold Calibration & Validation",
    roleZh: "用可执行命令或代码演示如何基于验证集校准阈值并在独立测试集上应用。",
    roleEn: "Demonstrate executable threshold calibration on validation data and held-out evaluation.",
    priority: "P0",
  },
  python_api: {
    kind: "python_api",
    group: "exec",
    labelZh: "Python / SDK 接口调用",
    labelEn: "Python / SDK API Usage",
    roleZh: "展示核心类/函数的最小完整调用、结果落盘（JSON）与摘要输出。",
    roleEn: "Show idiomatic Python/SDK calls, saving full JSON reports, and inspecting summaries.",
    priority: "P0",
  },
  interactive_demo: {
    kind: "interactive_demo",
    group: "demo",
    labelZh: "交互式 / 在线演示工作台",
    labelEn: "Interactive / Web Demo Walkthrough",
    roleZh: "给出启动方式、界面截图与环境配置指引（设备、精度、种子、模型路径与显存释放）。",
    roleEn: "Cover launch command, UI screenshots, and workspace configuration (device, seed, model path, memory).",
    priority: "P1",
  },
  case_study: {
    kind: "case_study",
    group: "demo",
    labelZh: "具体案例（运行 + 结果拆解）",
    labelEn: "Concrete Case Study (Run + Interpret)",
    roleZh: "用固定输入样例按「操作步骤 → 数值/过程拆解」两段式展开，让读者复现计算链路。",
    roleEn: "Walk through concrete inputs in a Run → Interpret structure with step-by-step numeric breakdown.",
    priority: "P1",
  },
  ablation_compare: {
    kind: "ablation_compare",
    group: "demo",
    labelZh: "参数梯度对比与权衡分析",
    labelEn: "Parameter Sweep & Trade-off Comparison",
    roleZh: "固定其他变量，沿具体参数梯度（如 α / δ / 长度）对比输出质量与检测信号。",
    roleEn: "Hold other variables fixed and sweep key parameters (e.g., alpha, delta, length) to compare trade-offs.",
    priority: "P1",
  },
  caveat_boundary: {
    kind: "caveat_boundary",
    group: "caveat",
    labelZh: "安全边界与防误读说明",
    labelEn: "Scope Caveats & Safety Boundaries",
    roleZh: "显式提醒统计信号不等于绝对证明、单样本/教学回放不能代替系统评估。",
    roleEn: "Explicitly clarify that statistical signals are not absolute proof and single samples are not benchmarks.",
    priority: "P2",
  },
};

export interface DetectedMove {
  kind: MoveKind;
  order: number;
  node_ids: string[];
  sections: string[];
  backed_by_code: boolean;
  backed_by_figure: boolean;
  backed_by_ref: boolean;
  backed_by_numbers: boolean;
  evidence_count: number;
}

export interface StructuralTelemetry {
  sections: number;
  subsections: number;
  paragraphs: number;
  code_blocks: number;
  output_blocks: number;
  figures: number;
  cross_refs: number;
  urls_or_footnotes: number;
  density_counts: Record<DensityType, number>;
  example_ratio: number;
  max_abstract_run: number;
}

export interface BlueprintSectionItem {
  id: string;
  kind: string;
  title: string;
  paragraphs: number;
  code_blocks: number;
  figures: number;
  moves: MoveKind[];
}

export interface AnnotatedBlock {
  id: string;
  section_title: string;
  title: string;
  kind: "paragraph" | "code" | "figure";
  text: string;
  moves: MoveKind[];
  primary_move: MoveKind | null;
  primary_role: DiscourseRole;
  secondary_role: DiscourseRole | null;
  sentences: ColoredSentence[];
  density: DensityType | null;
}

export interface LogicBlueprint {
  version: "0.3.0";
  title: string;
  source_kind: "latex" | "markdown" | "ir";
  telemetry: StructuralTelemetry;
  discourse: DiscourseDistribution;
  chains: LogicChainMetrics;
  outline: BlueprintSectionItem[];
  blocks: AnnotatedBlock[];
  moves: DetectedMove[];
  move_sequence: MoveKind[];
}

export type AlignmentStatus =
  | "matched"
  | "partial"
  | "missing"
  | "not_applicable";

export interface OrderInversion {
  earlier_in_exemplar: MoveKind;
  later_in_exemplar: MoveKind;
  exemplar_sections: [string, string];
  target_sections: [string, string];
  severity: "P0" | "P1" | "P2";
  detail_zh: string;
  detail_en: string;
}

export interface MoveAlignmentRow {
  kind: MoveKind;
  priority: "P0" | "P1" | "P2";
  label_zh: string;
  label_en: string;
  status: AlignmentStatus;
  order_inverted?: boolean;
  exemplar_sections: string[];
  target_sections: string[];
  exemplar_backing: string[];
  target_backing: string[];
  gap_zh: string;
  gap_en: string;
}

export interface AdaptationAction {
  priority: "P0" | "P1" | "P2";
  kind: MoveKind | "rhythm" | "cross_ref" | "lint" | "chain" | "order";
  title_zh: string;
  title_en: string;
  detail_zh: string;
  detail_en: string;
  exemplar_ref?: string;
}

export interface AdaptationReport {
  version: "0.3.0";
  alignment_score: number | null;
  exemplar: LogicBlueprint;
  target: LogicBlueprint;
  optional_moves: MoveKind[];
  order_inversions: OrderInversion[];
  coverage: {
    total_exemplar_moves: number;
    applicable_moves: number;
    matched: number;
    partial: number;
    missing: number;
    not_applicable: number;
  };
  move_matrix: MoveAlignmentRow[];
  actions: AdaptationAction[];
  target_lint_summary: {
    errors: number;
    warnings: number;
    info: number;
    prose_score: number | null;
  };
  ai_prompt_zh: string;
  ai_prompt_en: string;
}

export interface ExtractBlueprintOptions {
  title?: string;
  sectionFilter?: string;
  proseProfile?: ProseProfile;
}

function parseToIR(
  source: string | ManuscriptIR,
  options: ExtractBlueprintOptions = {},
): { ir: ManuscriptIR; sourceKind: "latex" | "markdown" | "ir"; rawText: string } {
  if (typeof source !== "string") {
    return { ir: source, sourceKind: "ir", rawText: JSON.stringify(source) };
  }
  const trimmed = source.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed) as ManuscriptIR;
      if (parsed && typeof parsed === "object" && "document" in parsed) {
        return { ir: parsed, sourceKind: "ir", rawText: trimmed };
      }
    } catch {
      // fall through
    }
  }
  if (looksLikeLatex(trimmed)) {
    const sliced = options.sectionFilter
      ? (extractLatexSection(trimmed, options.sectionFilter) ?? trimmed)
      : trimmed;
    const ir = latexToIR(sliced, {
      title: options.title,
      profile: options.proseProfile ?? "balanced",
    });
    return { ir, sourceKind: "latex", rawText: sliced };
  }
  const ir = markdownToIR(trimmed, {
    title: options.title,
    profile: options.proseProfile ?? "balanced",
  });
  return { ir, sourceKind: "markdown", rawText: trimmed };
}

function isOutputCodeBlock(text: string): boolean {
  const clean = text.replace(/^```[\w-]*\n?|\n?```$/g, "").trim();
  if (!clean) return false;
  if (
    /^(?:git |python |pip |npm |bun |node |vllm |sglang |uv |pytest |curl |cd |from |import |def |class )/m.test(
      clean,
    ) ||
    /^\s*[a-zA-Z_]\w*\s*=\s*\w+\(/m.test(clean)
  ) {
    return false;
  }
  // Reject configuration JSON (e.g., algorithm_name / backend / hash_key)
  if (/"(?:algorithm_name|backend|hash_key)"/.test(clean)) return false;
  return (
    /(?:^#\s+.*report|^\s*-\s*\*\*(?:risk|score)|^\s*(?:Detection result|Mitigation method|Baseline response|Watermarked:|Scrubbed:|Score:|Threshold decision|Processed prompts:|KV cache utilization:)|Serving Benchmark Result|\|\s*method\s*\|)/im.test(
      clean,
    ) ||
    /"(?:z_score|is_watermarked|is_hallucinated|green_fraction|num_scored_tokens|score_kind)"/.test(
      clean,
    )
  );
}

function isCliCodeBlock(text: string): boolean {
  const clean = text.replace(/^```[\w-]*\n?|\n?```$/g, "").trim();
  return /(?:^\s*(?:git clone|pip install|python -m pip|python |vllm |sglang |manuscript-ir-linter |bun |npm |node )|^\s*--[a-z]+)/m.test(
    clean,
  );
}

function isPythonCodeBlock(text: string): boolean {
  const clean = text.replace(/^```[\w-]*\n?|\n?```$/g, "").trim();
  return /(?:^\s*(?:from |import |def |class )|\.detect\(|\.mitigate\(|\.generate_|\bDetector\(|\bMitigator\(|\bload_watermark\()/m.test(
    clean,
  );
}

function detectMovesForNode(
  rec: NodeRecord,
  sectionTitle: string,
  indexInDoc: number,
): MoveKind[] {
  const isSectionHeading = rec.node.kind !== "paragraph";
  const ownTitle = rec.node.title ?? "";
  const text = rec.node.text ?? "";
  // Only match sectionTitle when scoring section headings themselves;
  // for paragraphs/code/figures, match ownTitle (if it's a sub-lead like "↳ ...") + text
  // so every paragraph inside a section doesn't inherit noisy section-heading tags.
  const scopeText = isSectionHeading
    ? `${sectionTitle}\n${ownTitle}\n${text}`
    : `${ownTitle.includes("↳") || ownTitle.startsWith("图示") ? ownTitle : ""}\n${text}`;
  const isCode = rec.node.block_kind === "code";
  const isFigure =
    rec.node.block_kind === "quote" &&
    (ownTitle.startsWith("图示") || text.startsWith("[图示]"));
  const moves = new Set<MoveKind>();

  // Opening roadmap/preview paragraph: keep strictly as overview (plus taxonomy_map if it explicitly cites >=2 sections)
  if (
    !isSectionHeading &&
    !isCode &&
    !isFigure &&
    indexInDoc <= 2 &&
    /(?:本节|本章|前文|以下|下文).*(?:为例|演示|介绍|围绕|聚焦|展开|完整流程|overview|intro)/i.test(
      text,
    )
  ) {
    moves.add("overview");
    if ((text.match(/\[ref:sec:[^\]]+\]/g)?.length ?? 0) >= 2) {
      moves.add("taxonomy_map");
    }
    return [...moves];
  }

  if (
    indexInDoc <= 2 &&
    /(?:本节|本章|前文|为例|演示|overview|intro|导语)/i.test(scopeText)
  ) {
    moves.add("overview");
  }
  if (
    !isCode &&
    (/(?:涵盖|方法包括|对应\s*\[ref:|原理见\s*\[ref:|工具包简介|支持.*方法|taxonomy|supported methods)/i.test(
      scopeText,
    ) ||
      (scopeText.match(/\[ref:sec:[^\]]+\]/g)?.length ?? 0) >= 2)
  ) {
    moves.add("taxonomy_map");
  }
  if (
    isCode
      ? /(?:git clone|pip install|python -m pip|npm install|bun install)/i.test(text)
      : /(?:安装|Python\s*3\.|git clone|pip install|运行依赖|安装依赖|配置文件|保存为.*\.json|install|requirements)/i.test(
          scopeText,
        )
  ) {
    moves.add("setup_install");
  }
  if (
    !isCode &&
    /(?:两种功能|两种调用方式|两种模式|预设回放|实时模型|命令行调用.*Python|CLI.*SDK|dual mode)/i.test(
      scopeText,
    )
  ) {
    moves.add("dual_entry");
  }
  if (
    isCode
      ? isCliCodeBlock(text) &&
        !/(?:git clone|pip install|web_demo|server\.py|benchmark|calibrate|-g\s+\S+\.ya?ml)/i.test(
          text,
        )
      : /(?:命令行调用|命令行入口|CLI\s*调用|终端运行|vllm serve|vllm bench|sglang\.launch_server)/i.test(
          scopeText,
        )
  ) {
    moves.add("cli_walkthrough");
  }
  if (
    (isCode && isOutputCodeBlock(text)) ||
    (!isCode &&
      /(?:输出示例|摘要展示|字段.*对应|score.*为|num_tokens_scored|is_watermarked|is_hallucinated|查看.*结果|解释结果)/i.test(
        scopeText,
      ))
  ) {
    moves.add("output_example");
  }
  if (
    /(?:批量评估|批量评测|数据集.*批量|配置驱动.*批量|benchmark|--dataset|--checkpoint|--resume|逐题对照|jsonl|-g\s+\S+\.ya?ml\s+[\s\S]*?-c\s+)/i.test(
      scopeText,
    )
  ) {
    moves.add("batch_benchmark");
  }
  if (
    isCode
      ? /(?:calibrate|--calibrator|CalibrationBundle)/i.test(text)
      : /(?:校准|calibrate|calibrator|CalibrationBundle|验证数据|validation_risks|heldout|控制误报率.*阈值)/i.test(
          scopeText,
        )
  ) {
    moves.add("calibration");
  }
  if (
    isCode
      ? isPythonCodeBlock(text)
      : /(?:Python\s*包调用|Python\s*代码|Python\s*程序)/i.test(scopeText)
  ) {
    moves.add("python_api");
  }
  if (
    (!moves.has("dual_entry") &&
      /(?:在线演示|web_demo|server\.py|前端.*界面|浏览器访问|环境配置界面|工作台|空闲释放|释放显存|校验模型|交互演示)/i.test(
        scopeText,
      )) ||
    (moves.has("dual_entry") &&
      /(?:web_demo|server\.py|前端.*界面|浏览器访问|环境配置界面|工作台|释放显存)/i.test(
        scopeText,
      )) ||
    (isFigure && /(?:演示|界面|配置|结果)/i.test(scopeText))
  ) {
    moves.add("interactive_demo");
  }
  if (
    /(?:以下使用.*为例|以配套的.*(?:预设回放|样例|案例)为例|运行.*检测|运行.*解码|查看检测结果|查看缓解结果|蓝鲸.*食性|世界杯|预设回放为例)/i.test(
      scopeText,
    ) ||
    (ownTitle.includes("↳") && !/环境配置/.test(ownTitle))
  ) {
    moves.add("case_study");
  }
  if (
    /(?:依次将.*设为|比较嵌入强度|逐步调整|参数.*对比|不同续写长度|对比实验|sensitivity|sweep|0[、,]\s*0\.5)/i.test(
      scopeText,
    )
  ) {
    moves.add("ablation_compare");
  }
  if (
    /(?:并不能代替|不能据此判断|不能只凭一次|不能仅凭单个|应以实际运行结果为准|不等于.*证明|局限|安全边界|另行管理|caveat|not proof)/i.test(
      scopeText,
    )
  ) {
    moves.add("caveat_boundary");
  }

  return [...moves];
}

export function extractLogicBlueprint(
  source: string | ManuscriptIR,
  options: ExtractBlueprintOptions = {},
): LogicBlueprint {
  const { ir, sourceKind, rawText } = parseToIR(source, options);
  const analysis = analyzeManuscript(ir, {
    proseProfile: "off",
    checkMission: false,
  });

  const latexSig = sourceKind === "latex" ? inspectLatexSignals(rawText) : null;
  const densityCounts: Record<DensityType, number> = {
    abstract: 0,
    derivation: 0,
    example: 0,
    summary: 0,
    transition: 0,
  };

  let paragraphs = 0;
  let codeBlocks = 0;
  let outputBlocks = 0;
  let figures = 0;
  let crossRefs = 0;
  let urlsOrFootnotes = 0;
  let maxAbstractRun = 0;
  let currentAbstractRun = 0;

  const moveMap = new Map<MoveKind, DetectedMove>();
  const annotatedBlocks: AnnotatedBlock[] = [];
  let moveOrder = 0;

  const outline: BlueprintSectionItem[] = [];
  const sectionNodes = analysis.nodes.filter(
    (n) => n.node.kind === "section" || n.node.kind === "chapter",
  );

  // Build parent section title lookup
  const sectionTitleOf = (rec: NodeRecord): string => {
    let p = rec.parentId ? analysis.nodeById.get(rec.parentId) : undefined;
    while (p) {
      // A Markdown paragraph directly under a chapter gets a synthetic
      // section for the IR. Keep its visible chapter title in review packets.
      if (sourceKind === "markdown" && p.node.kind === "section" &&
          p.node.line_start === undefined && p.parentId) {
        const chapter = analysis.nodeById.get(p.parentId)?.node;
        if (chapter?.kind === "chapter" && chapter.line_start !== undefined && chapter.title)
          return chapter.title;
      }
      if (p.node.kind === "section" || p.node.kind === "chapter") {
        return p.node.title || p.id;
      }
      p = p.parentId ? analysis.nodeById.get(p.parentId) : undefined;
    }
    return ir.document.title;
  };

  const sectionMoveBuckets = new Map<
    string,
    { paragraphs: number; code: number; figures: number; moves: Set<MoveKind> }
  >();
  for (const s of sectionNodes) {
    sectionMoveBuckets.set(s.id, {
      paragraphs: 0,
      code: 0,
      figures: 0,
      moves: new Set(),
    });
  }

  let paraOrder = 0;
  for (const rec of analysis.nodes) {
    if (rec.node.kind !== "paragraph") continue;
    paraOrder += 1;
    const text = rec.node.text ?? "";
    const isCode = rec.node.block_kind === "code";
    const isFigure =
      rec.node.block_kind === "quote" &&
      (rec.node.title?.startsWith("图示") || text.startsWith("[图示]"));

    if (isCode) {
      codeBlocks += 1;
      if (isOutputCodeBlock(text)) outputBlocks += 1;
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
        if (currentAbstractRun > maxAbstractRun) maxAbstractRun = currentAbstractRun;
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
    const parentBucket = rec.parentId
      ? sectionMoveBuckets.get(rec.parentId)
      : undefined;
    if (parentBucket) {
      if (isCode) parentBucket.code += 1;
      else if (isFigure) parentBucket.figures += 1;
      else parentBucket.paragraphs += 1;
    }

    const detected = detectMovesForNode(rec, secTitle, paraOrder);
    const blockKind: "paragraph" | "code" | "figure" = isCode
      ? "code"
      : isFigure
        ? "figure"
        : "paragraph";
    const cleanBlockText = isCode
      ? text.replace(/^```[\w-]*\n?|\n?```$/g, "").trim()
      : text;
    const classified = classifyParagraphSentences(
      cleanBlockText,
      blockKind,
      isCode && isOutputCodeBlock(text),
    );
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
      density: rec.node.density_type ?? null,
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
          evidence_count: 1,
        });
      } else {
        existing.node_ids.push(rec.id);
        if (!existing.sections.includes(secTitle)) existing.sections.push(secTitle);
        if (isCode) existing.backed_by_code = true;
        if (isFigure) existing.backed_by_figure = true;
        if (refHits > 0) existing.backed_by_ref = true;
        if (hasNums) existing.backed_by_numbers = true;
        existing.evidence_count += 1;
      }
    }
  }

  for (const s of sectionNodes) {
    const b = sectionMoveBuckets.get(s.id)!;
    // Also detect moves from section headings themselves (e.g., "工具包简介及安装", "在线演示功能")
    const headingMoves = detectMovesForNode(s, s.node.title, 99);
    for (const hm of headingMoves) b.moves.add(hm);
    outline.push({
      id: s.id,
      kind: s.node.kind,
      title: s.node.title || s.id,
      paragraphs: b.paragraphs,
      code_blocks: b.code,
      figures: b.figures,
      moves: [...b.moves],
    });
  }

  // Upgrade figure backing for interactive_demo / case_study when their section contains figures
  for (const m of moveMap.values()) {
    for (const secItem of outline) {
      if (m.sections.includes(secItem.title)) {
        if (
          secItem.figures > 0 &&
          (m.kind === "interactive_demo" || m.kind === "case_study")
        ) {
          m.backed_by_figure = true;
        }
      }
    }
  }

  const totalTagged = Object.values(densityCounts).reduce((a, b) => a + b, 0);
  const exampleRatio =
    totalTagged > 0 ? Number((densityCounts.example / totalTagged).toFixed(2)) : 0;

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
      urls_or_footnotes: Math.max(
        urlsOrFootnotes,
        (latexSig?.footnotes ?? 0) + (latexSig?.urls ?? 0),
      ),
      density_counts: densityCounts,
      example_ratio: exampleRatio,
      max_abstract_run: maxAbstractRun,
    },
    discourse,
    chains,
    outline,
    blocks: annotatedBlocks,
    moves,
    move_sequence: moves.map((m) => m.kind),
  };
}

function backingTags(m?: DetectedMove): string[] {
  if (!m) return [];
  const tags: string[] = [];
  if (m.backed_by_code) tags.push("code");
  if (m.backed_by_figure) tags.push("figure");
  if (m.backed_by_ref) tags.push("ref");
  if (m.backed_by_numbers) tags.push("numbers");
  return tags;
}

const STRUCTURAL_PRECEDENCE_RULES: Array<{
  earlier: MoveKind;
  later: MoveKind;
  severity: "P0" | "P1";
}> = [
  // Core editorial rule: programmatic invocation (CLI / Python SDK) before interactive frontend demo
  { earlier: "cli_walkthrough", later: "interactive_demo", severity: "P0" },
  { earlier: "python_api", later: "interactive_demo", severity: "P0" },
  { earlier: "cli_walkthrough", later: "case_study", severity: "P1" },
  { earlier: "python_api", later: "case_study", severity: "P1" },
  // Setup/install must precede usage & experiments
  { earlier: "setup_install", later: "cli_walkthrough", severity: "P1" },
  { earlier: "setup_install", later: "python_api", severity: "P1" },
  { earlier: "setup_install", later: "batch_benchmark", severity: "P1" },
  { earlier: "setup_install", later: "calibration", severity: "P1" },
  { earlier: "setup_install", later: "interactive_demo", severity: "P1" },
  // Framing / taxonomy / mode overview must precede detailed walkthroughs
  { earlier: "overview", later: "setup_install", severity: "P1" },
  { earlier: "overview", later: "cli_walkthrough", severity: "P1" },
  { earlier: "overview", later: "interactive_demo", severity: "P1" },
  { earlier: "taxonomy_map", later: "cli_walkthrough", severity: "P1" },
  { earlier: "taxonomy_map", later: "interactive_demo", severity: "P1" },
  { earlier: "dual_entry", later: "cli_walkthrough", severity: "P1" },
  { earlier: "dual_entry", later: "python_api", severity: "P1" },
  { earlier: "dual_entry", later: "interactive_demo", severity: "P1" },
  // Single-run invocation precedes batch evaluation / calibration / output
  { earlier: "cli_walkthrough", later: "batch_benchmark", severity: "P1" },
  { earlier: "cli_walkthrough", later: "calibration", severity: "P1" },
  { earlier: "cli_walkthrough", later: "output_example", severity: "P1" },
];

function firstBlockIndexForMove(bp: LogicBlueprint, kind: MoveKind): number {
  const primaryIdx = bp.blocks.findIndex((b) => b.primary_move === kind);
  if (primaryIdx >= 0) return primaryIdx;
  return bp.blocks.findIndex((b) => b.moves.includes(kind));
}

function detectOrderInversions(
  exemplar: LogicBlueprint,
  target: LogicBlueprint,
  optionalSet: Set<MoveKind>,
): OrderInversion[] {
  const exByKind = new Map(exemplar.moves.map((m) => [m.kind, m]));
  const tgByKind = new Map(target.moves.map((m) => [m.kind, m]));
  const inversions: OrderInversion[] = [];

  for (const rule of STRUCTURAL_PRECEDENCE_RULES) {
    if (optionalSet.has(rule.earlier) || optionalSet.has(rule.later)) continue;
    const exA = exByKind.get(rule.earlier);
    const exB = exByKind.get(rule.later);
    const tgA = tgByKind.get(rule.earlier);
    const tgB = tgByKind.get(rule.later);
    if (!exA || !exB || !tgA || !tgB) continue;

    const exIdxA = firstBlockIndexForMove(exemplar, rule.earlier);
    const exIdxB = firstBlockIndexForMove(exemplar, rule.later);
    const tgIdxA = firstBlockIndexForMove(target, rule.earlier);
    const tgIdxB = firstBlockIndexForMove(target, rule.later);

    // Only flag when exemplar strictly puts A before B, while target strictly puts B before A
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
        detail_en: `Exemplar places "${specA.labelEn}" before "${specB.labelEn}", whereas the target puts "${specB.labelEn}" (${tgSecB}) ahead of "${specA.labelEn}" (${tgSecA}). Reorder to match the exemplar flow.`,
      });
    }
  }
  return inversions;
}

export function compareToBlueprint(
  exemplarSource: string | ManuscriptIR,
  targetSource: string | ManuscriptIR,
  options: {
    exemplarTitle?: string;
    targetTitle?: string;
    sectionFilter?: string;
    proseProfile?: ProseProfile;
    optionalMoves?: MoveKind[];
  } = {},
): AdaptationReport {
  const optionalMoves = [
    ...new Set(
      (options.optionalMoves ?? []).filter((m): m is MoveKind => m in MOVE_SPECS),
    ),
  ];
  const optionalSet = new Set<MoveKind>(optionalMoves);

  const exemplar = extractLogicBlueprint(exemplarSource, {
    title: options.exemplarTitle,
    sectionFilter: options.sectionFilter,
  });
  const target = extractLogicBlueprint(targetSource, {
    title: options.targetTitle,
    sectionFilter: options.sectionFilter,
  });

  // Also lint target draft itself for internal logic issues
  const parsedTarget = parseToIR(targetSource, {
    title: options.targetTitle,
    sectionFilter: options.sectionFilter,
    proseProfile: options.proseProfile ?? "balanced",
  });
  const targetLint: AnalysisResult = analyzeManuscript(parsedTarget.ir, {
    proseProfile: options.proseProfile ?? "balanced",
    checkMission: false,
  });
  const lintSev = countBySeverity(targetLint.findings);

  const targetByKind = new Map(target.moves.map((m) => [m.kind, m]));
  const orderInversions = detectOrderInversions(exemplar, target, optionalSet);
  const invertedMoveKinds = new Set<MoveKind>(
    orderInversions.flatMap((inv) => [
      inv.earlier_in_exemplar,
      inv.later_in_exemplar,
    ]),
  );

  const moveMatrix: MoveAlignmentRow[] = [];
  const actions: AdaptationAction[] = [];

  let matched = 0;
  let partial = 0;
  let missing = 0;
  let notApplicable = 0;

  for (const exMove of exemplar.moves) {
    const spec = MOVE_SPECS[exMove.kind];
    const tMove = targetByKind.get(exMove.kind);
    const exBacking = backingTags(exMove);
    const tBacking = backingTags(tMove);

    let status: AlignmentStatus = "matched";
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
          exemplar_ref: exMove.sections[0],
        });
      }
    } else {
      const missingCode =
        exMove.backed_by_code &&
        !tMove.backed_by_code &&
        exMove.kind !== "overview" &&
        exMove.kind !== "caveat_boundary" &&
        exMove.kind !== "taxonomy_map";
      const missingRef =
        exMove.kind === "taxonomy_map" &&
        exMove.backed_by_ref &&
        !tMove.backed_by_ref;
      const missingFigure =
        !optionalSet.has("interactive_demo") &&
        exMove.backed_by_figure &&
        !tMove.backed_by_figure &&
        (exMove.kind === "interactive_demo" || exMove.kind === "case_study");
      const missingOutputBlock =
        exMove.kind === "output_example" &&
        exemplar.telemetry.output_blocks > 0 &&
        target.telemetry.output_blocks === 0;
      const missingNumbers =
        exMove.kind === "ablation_compare" &&
        exMove.backed_by_numbers &&
        !tMove.backed_by_numbers;

      if (
        missingCode ||
        missingRef ||
        missingFigure ||
        missingOutputBlock ||
        missingNumbers
      ) {
        status = "partial";
        partial += 1;
        const missingBitsZh: string[] = [];
        const missingBitsEn: string[] = [];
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
          exemplar_ref: exMove.sections[0],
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
      gap_en: gapEn,
    });
  }

  // Emit Order Inversion actions (e.g., interactive_demo placed before cli_walkthrough/python_api)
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
      exemplar_ref: inv.exemplar_sections[0],
    });
  }

  // Structural parity checks beyond move presence
  if (
    exemplar.telemetry.cross_refs >= 4 &&
    target.telemetry.cross_refs < Math.ceil(exemplar.telemetry.cross_refs / 2)
  ) {
    actions.push({
      priority: "P2",
      kind: "cross_ref",
      title_zh: "增强与前文理论章节的交叉引用回指",
      title_en: "Strengthen cross-references back to earlier theory sections",
      detail_zh: `范本包含 ${exemplar.telemetry.cross_refs} 处交叉引用（\\autoref），当前文稿仅 ${target.telemetry.cross_refs} 处。建议将工具包覆盖的各类方法与参数回指到前文对应小节与公式。`,
      detail_en: `Exemplar has ${exemplar.telemetry.cross_refs} cross-references vs. ${target.telemetry.cross_refs} in target. Link toolkit methods and parameters back to earlier sections.`,
    });
  }

  if (
    target.telemetry.max_abstract_run >= 3 &&
    target.telemetry.max_abstract_run > exemplar.telemetry.max_abstract_run
  ) {
    actions.push({
      priority: "P1",
      kind: "rhythm",
      title_zh: "打断过长的连续抽象段落",
      title_en: "Break long consecutive abstract streaks",
      detail_zh: `当前文稿最长连续抽象/推导段达 ${target.telemetry.max_abstract_run} 段（范本为 ${exemplar.telemetry.max_abstract_run} 段），建议穿插具体输入输出样例或数值对照。`,
      detail_en: `Target reaches ${target.telemetry.max_abstract_run} consecutive abstract paragraphs (exemplar max: ${exemplar.telemetry.max_abstract_run}). Interleave concrete examples.`,
    });
  }

  // Universal discourse logic-chain closure checks (works for any chapter/paper, not just tutorials)
  if (
    target.telemetry.code_blocks > 0 &&
    exemplar.chains.code_to_evidence_rate !== null &&
    target.chains.code_to_evidence_rate !== null &&
    exemplar.chains.code_to_evidence_rate >= 0.7 &&
    target.chains.code_to_evidence_rate < exemplar.chains.code_to_evidence_rate - 0.2
  ) {
    actions.push({
      priority: "P1",
      kind: "chain",
      title_zh: "补齐「步骤/代码 → 输出/解读」逻辑闭环",
      title_en: "Close Procedure/Code -> Output/Interpretation chains",
      detail_zh: `当前文稿代码块后紧跟实测输出或字段解读的闭环率为 ${Math.round(target.chains.code_to_evidence_rate * 100)}%（范本为 ${Math.round(exemplar.chains.code_to_evidence_rate * 100)}%），避免贴出代码后缺少结果解释。`,
      detail_en: `Only ${Math.round(target.chains.code_to_evidence_rate * 100)}% of target code blocks are followed by output or interpretation (exemplar: ${Math.round(exemplar.chains.code_to_evidence_rate * 100)}%).`,
    });
  }

  if (
    exemplar.chains.evidence_to_interpretation_rate !== null &&
    exemplar.chains.evidence_to_interpretation_rate >= 0.5 &&
    (target.chains.evidence_to_interpretation_rate === null ||
      target.chains.evidence_to_interpretation_rate <
        exemplar.chains.evidence_to_interpretation_rate - 0.2)
  ) {
    const tgPct =
      target.chains.evidence_to_interpretation_rate === null
        ? "无例证"
        : `${Math.round(target.chains.evidence_to_interpretation_rate * 100)}%`;
    const tgPctEn =
      target.chains.evidence_to_interpretation_rate === null
        ? "no evidence blocks"
        : `${Math.round(target.chains.evidence_to_interpretation_rate * 100)}%`;
    actions.push({
      priority: "P1",
      kind: "chain",
      title_zh: "补齐「例证/数据 → 推演解读」逻辑闭环",
      title_en: "Close Evidence -> Interpretation chains",
      detail_zh: `当前文稿例证→解读闭环状态为「${tgPct}」（范本为 ${Math.round(exemplar.chains.evidence_to_interpretation_rate * 100)}%），建议补足具体输出/案例并点明字段与数值含义。`,
      detail_en: `Target evidence-to-interpretation closure is ${tgPctEn} vs exemplar ${Math.round(exemplar.chains.evidence_to_interpretation_rate * 100)}%.`,
    });
  }

  if (
    exemplar.chains.grounding_ratio >= 0.35 &&
    target.chains.grounding_ratio < exemplar.chains.grounding_ratio - 0.15
  ) {
    actions.push({
      priority: "P1",
      kind: "chain",
      title_zh: "提升「步骤 + 例证」实证落地占比",
      title_en: "Increase concrete grounding ratio (Procedure + Evidence)",
      detail_zh: `当前文稿中可操作步骤与具体例证句子占比为 ${Math.round(target.chains.grounding_ratio * 100)}%（范本为 ${Math.round(exemplar.chains.grounding_ratio * 100)}%），整体偏抽象概览，建议补足具体操作与数值例证。`,
      detail_en: `Concrete procedure + evidence sentences make up ${Math.round(target.chains.grounding_ratio * 100)}% of target vs ${Math.round(exemplar.chains.grounding_ratio * 100)}% in exemplar.`,
    });
  }

  if (exemplar.chains.caveat_units >= 2 && target.chains.caveat_units === 0) {
    actions.push({
      priority: "P2",
      kind: "chain",
      title_zh: "补充显式的「边界与局限」句段",
      title_en: "Add explicit Caveat & Boundary statements",
      detail_zh: `范本包含 ${exemplar.chains.caveat_units} 处边界/局限限定句，当前文稿为 0 处。建议明确适用前提与不可过度推断的边界。`,
      detail_en: `Exemplar contains ${exemplar.chains.caveat_units} caveat statements while target has 0. Clarify scope boundaries and failure modes.`,
    });
  }

  // Sort actions P0 -> P1 -> P2
  const pRank = { P0: 0, P1: 1, P2: 2 };
  actions.sort((a, b) => pRank[a.priority] - pRank[b.priority]);

  // Alignment score calculation (excludes not_applicable optional moves; penalizes structural order inversions)
  const applicableMoves = Math.max(1, exemplar.moves.length - notApplicable);
  const moveScore = ((matched + partial * 0.5) / applicableMoves) * 75;
  const codeParity =
    exemplar.telemetry.code_blocks > 0
      ? Math.min(1, target.telemetry.code_blocks / exemplar.telemetry.code_blocks) * 15
      : 0;
  const refParity =
    exemplar.telemetry.cross_refs > 0
      ? Math.min(1, target.telemetry.cross_refs / exemplar.telemetry.cross_refs) * 10
      : 0;
  const orderPenalty = Math.min(
    12,
    orderInversions.reduce(
      (sum, inv) => sum + (inv.severity === "P0" ? 5 : inv.severity === "P1" ? 3 : 1),
      0,
    ),
  );
  const applicableWeight = (exemplar.moves.length > notApplicable ? 75 : 0)
    + (exemplar.telemetry.code_blocks ? 15 : 0)
    + (exemplar.telemetry.cross_refs ? 10 : 0);
  const alignmentScore = options.proseProfile === "academic" || !applicableWeight ? null : Math.max(
    0,
    Math.min(100, Math.round((moveScore + codeParity + refParity) * 100 / applicableWeight - orderPenalty)),
  );

  // Build ready-to-paste AI revision prompt
  const p0p1Zh = actions
    .filter((a) => a.priority === "P0" || a.priority === "P1")
    .map(
      (a, i) =>
        `${i + 1}. [${a.priority}] ${a.title_zh}：${a.detail_zh}`,
    )
    .join("\n");
  const optNoteZh = optionalMoves.length
    ? `\n- 以下范本模块已按条件标记为「不适用」，无需硬凑：${optionalMoves.map((m) => MOVE_SPECS[m].labelZh).join("、")}。`
    : "";
  const aiPromptZh = `请参照范本「${exemplar.title}」的写作逻辑与结构骨架，修订我的目标文稿「${target.title}」（当前逻辑对齐度 ${alignmentScore === null ? "N/A" : alignmentScore + "/100"}）。

要求：
- 严守目标文稿自身的真实工具包 API、技术事实与术语，不得编造不存在的命令或实验数字（未知之处留出清晰 TODO 占位并提示我补充）。${optNoteZh}
- 按以下由 Manuscript IR Linter 自动提取的优先级清单逐项补齐与重构：
${p0p1Zh || "（当前核心逻辑环节已基本对齐，请侧重润色衔接与交叉引用。）"}

范本逻辑推进顺序：${exemplar.move_sequence
    .filter((m) => !optionalSet.has(m) || targetByKind.has(m))
    .map((m) => MOVE_SPECS[m].labelZh)
    .join(" → ")}`;

  const p0p1En = actions
    .filter((a) => a.priority === "P0" || a.priority === "P1")
    .map(
      (a, i) =>
        `${i + 1}. [${a.priority}] ${a.title_en}: ${a.detail_en}`,
    )
    .join("\n");
  const optNoteEn = optionalMoves.length
    ? `\n- The following exemplar modules are marked N/A for this chapter and should NOT be forced in: ${optionalMoves.map((m) => MOVE_SPECS[m].labelEn).join(", ")}.`
    : "";
  const aiPromptEn = `Revise "${target.title}" by adapting the structural and pedagogical logic extracted from exemplar "${exemplar.title}" (current alignment: ${alignmentScore === null ? "N/A" : alignmentScore + "/100"}).

Constraints:
- Preserve all real domain facts, APIs, and terminology of the target draft; mark any unverified CLI flags or outputs as explicit TODOs rather than fabricating them.${optNoteEn}
- Address the prioritized adaptation gaps detected by Manuscript IR Linter:
${p0p1En || "(Core moves are aligned; focus on transitions and cross-references.)"}

Exemplar logical flow: ${exemplar.move_sequence
    .filter((m) => !optionalSet.has(m) || targetByKind.has(m))
    .map((m) => MOVE_SPECS[m].labelEn)
    .join(" -> ")}`;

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
      not_applicable: notApplicable,
    },
    move_matrix: moveMatrix,
    actions,
    target_lint_summary: {
      errors: lintSev.error,
      warnings: lintSev.warning,
      info: lintSev.info,
      prose_score: targetLint.prose ? targetLint.prose.score : null,
    },
    ai_prompt_zh: aiPromptZh,
    ai_prompt_en: aiPromptEn,
  };
}
