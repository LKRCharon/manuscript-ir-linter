import {
  compareToBlueprint,
  extractLogicBlueprint,
  MOVE_SPECS,
  type AdaptationAction,
  type AdaptationReport,
  type AlignmentStatus,
  type AnnotatedBlock,
  type BlueprintSectionItem,
  type DetectedMove,
  type ExtractBlueprintOptions,
  type LogicBlueprint,
  type MoveAlignmentRow,
  type MoveKind,
  type MoveSpec,
  type OrderInversion,
  type StructuralTelemetry,
} from "./blueprint";
import {
  classifyParagraphSentences,
  classifySentenceRole,
  computeDiscourseDistribution,
  computeLogicChainMetrics,
  DISCOURSE_ORDER,
  DISCOURSE_SPECS,
  type ColoredSentence,
  type DiscourseDistribution,
  type DiscourseRole,
  type DiscourseRoleSpec,
  type LogicChainMetrics,
} from "./discourse";
import {
  analyzeManuscript,
  countByLayer,
  countBySeverity,
  createUnifiedReport,
  findImpact,
  IR_VERSION,
  REPORT_SCHEMA_VERSION,
  SUPPORTED_IR_VERSIONS,
  type AnalysisResult,
  type AnalyzeOptions,
  type Concept,
  type DensityType,
  type Edge,
  type Finding,
  type FindingLayer,
  type ImpactItem,
  type LogicNode,
  type ManuscriptAnalysisConfig,
  type ManuscriptIR,
  type NodeKind,
  type NodeRecord,
  type Severity,
  type UnifiedAuditReport,
} from "./engine";
import {
  extractLatexSection,
  inspectLatexSignals,
  latexToIR,
  looksLikeLatex,
  type LatexSignals,
  type LatexToIROptions,
} from "./latex";
import { markdownToIR, type MarkdownToIROptions } from "./markdown";
import {
  ACTIVE_PROFILES,
  analyzeNodeBlocks,
  analyzeProse,
  createProseReport,
  hasBridgeSignal,
  hasClaimSignal,
  hasEvidenceSignal,
  meaningfulTokens,
  parseBlocks,
  PROFILE_OPTIONS,
  PROSE_REPORT_SCHEMA_VERSION,
  splitSentences,
  type ActiveProseProfile,
  type BlockKind,
  type DocumentBlock,
  type LogicLintReport,
  type NodeBlockInput,
  type ParagraphRole,
  type ProfileOption,
  type ProseAnalysis,
  type ProseIssue,
  type ProseIssueKind,
  type ProseMetrics,
  type ProseProfile,
  type ProseSeverity,
  type TextSpan,
} from "./prose";
import { createAuditReport } from "./report";
import {
  computeDeepLogicStats,
  computeSemanticDistribution,
  createDeepAuditReportHtml,
  isDeepLogicAuditObject,
  prepareDeepAuditPacket,
  SEMANTIC_AUDIT_SCHEMA_VERSION,
  SEMANTIC_GAP_LABELS,
  validateDeepLogicAudit,
  type AdaptationArcStage,
  type DeepAuditPacket,
  type DeepAuditScaffoldUnit,
  type DeepLogicAudit,
  type DeepLogicStats,
  type ParagraphRewriteProposal,
  type SemanticDiscourseUnit,
  type SemanticGap,
  type SemanticGapCategory,
  type ValidateDeepLogicResult,
} from "./semantic";
import { RULE_CATALOG, type RuleDefinition } from "./rules";

export type InputMode = "auto" | "ir" | "markdown" | "latex";
export type LayerFilterOption = "all" | FindingLayer;

export interface UnifiedAnalyzeOptions extends AnalyzeOptions {
  mode?: InputMode;
  title?: string;
  sectionFilter?: string;
}

export interface UnifiedAnalysisBundle {
  ir: ManuscriptIR;
  result: AnalysisResult;
  inputKind: "ir" | "markdown" | "latex";
}

export interface FindingFilterOptions {
  layer?: LayerFilterOption;
  minSeverity?: Severity;
}

const SEVERITY_RANK: Record<Severity, number> = {
  error: 3,
  warning: 2,
  info: 1,
};

export function filterFindings(
  findings: Finding[],
  options: FindingFilterOptions = {},
): Finding[] {
  const layer = options.layer ?? "all";
  const minRank = options.minSeverity ? SEVERITY_RANK[options.minSeverity] : 1;
  return findings.filter(
    (f) =>
      (layer === "all" || f.layer === layer) &&
      SEVERITY_RANK[f.severity] >= minRank,
  );
}

function looksLikeIRJson(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.startsWith("{") && trimmed.endsWith("}");
}

export function analyzeInput(
  input: string | ManuscriptIR,
  options: UnifiedAnalyzeOptions = {},
): UnifiedAnalysisBundle {
  const mode = options.mode ?? "auto";

  if (typeof input !== "string") {
    const result = analyzeManuscript(input, options);
    return { ir: input, result, inputKind: "ir" };
  }

  if (mode === "ir" || (mode === "auto" && looksLikeIRJson(input))) {
    try {
      const parsed = JSON.parse(input) as unknown;
      const result = analyzeManuscript(parsed, options);
      const ir =
        parsed && typeof parsed === "object" && "document" in parsed
          ? (parsed as ManuscriptIR)
          : markdownToIR("", { profile: options.proseProfile });
      return { ir, result, inputKind: "ir" };
    } catch (err) {
      if (mode === "ir") {
        throw err;
      }
    }
  }

  if (mode === "latex" || (mode === "auto" && looksLikeLatex(input))) {
    const ir = latexToIR(input, {
      title: options.title,
      profile: options.proseProfile ?? "balanced",
      checkMission: options.checkMission ?? false,
      sectionFilter: options.sectionFilter,
    });
    const result = analyzeManuscript(ir, {
      proseProfile: options.proseProfile ?? ir.analysis?.prose_profile,
      checkMission: options.checkMission ?? ir.analysis?.check_mission,
    });
    return { ir, result, inputKind: "latex" };
  }

  const mdOptions: MarkdownToIROptions = {
    title: options.title,
    profile: options.proseProfile ?? "balanced",
    checkMission: options.checkMission ?? false,
  };
  const ir = markdownToIR(input, mdOptions);
  const result = analyzeManuscript(ir, {
    proseProfile: options.proseProfile ?? ir.analysis?.prose_profile,
    checkMission: options.checkMission ?? ir.analysis?.check_mission,
  });
  return { ir, result, inputKind: "markdown" };
}

export {
  ACTIVE_PROFILES,
  analyzeManuscript,
  analyzeNodeBlocks,
  analyzeProse,
  classifyParagraphSentences,
  classifySentenceRole,
  compareToBlueprint,
  computeDeepLogicStats,
  computeDiscourseDistribution,
  computeLogicChainMetrics,
  computeSemanticDistribution,
  countByLayer,
  countBySeverity,
  createAuditReport,
  createDeepAuditReportHtml,
  createProseReport,
  createUnifiedReport,
  DISCOURSE_ORDER,
  DISCOURSE_SPECS,
  extractLatexSection,
  extractLogicBlueprint,
  findImpact,
  hasBridgeSignal,
  hasClaimSignal,
  hasEvidenceSignal,
  inspectLatexSignals,
  IR_VERSION,
  isDeepLogicAuditObject,
  latexToIR,
  looksLikeLatex,
  markdownToIR,
  meaningfulTokens,
  MOVE_SPECS,
  parseBlocks,
  prepareDeepAuditPacket,
  PROFILE_OPTIONS,
  PROSE_REPORT_SCHEMA_VERSION,
  REPORT_SCHEMA_VERSION,
  RULE_CATALOG,
  SEMANTIC_AUDIT_SCHEMA_VERSION,
  SEMANTIC_GAP_LABELS,
  splitSentences,
  SUPPORTED_IR_VERSIONS,
  validateDeepLogicAudit,
};

export type {
  ActiveProseProfile,
  AdaptationAction,
  AdaptationArcStage,
  AdaptationReport,
  AlignmentStatus,
  AnnotatedBlock,
  AnalysisResult,
  AnalyzeOptions,
  BlockKind,
  BlueprintSectionItem,
  ColoredSentence,
  Concept,
  DeepAuditPacket,
  DeepAuditScaffoldUnit,
  DeepLogicAudit,
  DeepLogicStats,
  DensityType,
  DetectedMove,
  DiscourseDistribution,
  DiscourseRole,
  DiscourseRoleSpec,
  DocumentBlock,
  Edge,
  ExtractBlueprintOptions,
  Finding,
  FindingLayer,
  ImpactItem,
  LatexSignals,
  LatexToIROptions,
  LogicBlueprint,
  LogicChainMetrics,
  LogicLintReport,
  LogicNode,
  ManuscriptAnalysisConfig,
  ManuscriptIR,
  MarkdownToIROptions,
  MoveAlignmentRow,
  MoveKind,
  MoveSpec,
  NodeBlockInput,
  NodeKind,
  NodeRecord,
  OrderInversion,
  ParagraphRewriteProposal,
  ParagraphRole,
  ProfileOption,
  ProseAnalysis,
  ProseIssue,
  ProseIssueKind,
  ProseMetrics,
  ProseProfile,
  ProseSeverity,
  RuleDefinition,
  SemanticDiscourseUnit,
  SemanticGap,
  SemanticGapCategory,
  Severity,
  StructuralTelemetry,
  TextSpan,
  UnifiedAuditReport,
  ValidateDeepLogicResult,
};
export {
  REGRESSION_SCHEMA_VERSION,
  compareRegression,
  saveSnapshot,
  loadSnapshot,
  checkSnapshot,
  formatRegression,
  type RegressionDiagnostic,
  type RegressionReport,
  type RegressionSnapshot,
} from "./regression";
