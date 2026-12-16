import type { AnalysisResult, Finding, Severity } from "./engine";
import { RULE_CATALOG } from "./rules";

export type Lang = "zh" | "en";

const RULE_BY_CODE = new Map(RULE_CATALOG.map((r) => [r.code, r]));

const EXTRA_RULE_TITLES: Record<string, { zh: string; en: string }> = {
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
  PROMISE_FULFILLED_MULTIPLE: { zh: "承诺被重复兑现", en: "Promise fulfilled multiple times" },
};

export function ruleTitle(code: string, lang: Lang): string {
  const fromCatalog = RULE_BY_CODE.get(code);
  if (fromCatalog) return lang === "zh" ? fromCatalog.titleZh : fromCatalog.titleEn;
  const extra = EXTRA_RULE_TITLES[code];
  if (extra) return extra[lang];
  return code;
}

export function severityLabel(severity: Severity, lang: Lang): string {
  if (lang === "zh") {
    return severity === "error" ? "错误" : severity === "warning" ? "警告" : "提示";
  }
  return severity === "error" ? "Error" : severity === "warning" ? "Warn" : "Info";
}

export function localizeFinding(
  f: Finding,
  result: AnalysisResult,
  lang: Lang,
): { title: string; message: string; suggestion?: string } {
  const title = ruleTitle(f.code, lang);
  if (lang === "en") {
    // If prose finding was generated in Chinese (e.g. user pasted Chinese text while UI is EN),
    // keep original detail or show concise English title.
    return { title, message: f.message, suggestion: f.suggestion };
  }

  // Pure Chinese localization for Macro IR structure findings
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
          suggestion: `将「${term}」的定义前移，或在此处补充明确的前向说明（如“详见后文第 X 节”）。`,
        };
      }
      case "CONCEPT_DEPENDENCY_ORDER": {
        const cur = f.related_ids[0] ? result.conceptById.get(f.related_ids[0])?.term : "";
        const req = f.related_ids[1] ? result.conceptById.get(f.related_ids[1])?.term : "";
        return {
          title,
          message: `前置概念「${req}」晚于「${cur}」才定义，读者阅读此处时缺少前置知识。`,
          suggestion: `先引入「${req}」，再定义「${cur}」。`,
        };
      }
      case "CONCEPT_DEPENDENCY_CYCLE":
        return {
          title,
          message: `概念依赖出现循环：${f.related_ids.join(" → ")}。`,
          suggestion: "拆分直觉介绍与形式化定义，打破相互依赖环。",
        };
      case "BANNED_ALIAS_USED": {
        const m = f.message.match(/Banned alias "([^"]+)" is used instead of canonical term "([^"]+)"/);
        const alias = m?.[1] ?? f.spans?.[0]?.text ?? "";
        const canonical = m?.[2] ?? c0?.term ?? "";
        return {
          title,
          message: `正文使用了禁用别名「${alias}」，规范术语应为「${canonical}」。`,
          suggestion: `将「${alias}」统一替换为规范术语「${canonical}」，避免跨节术语漂移。`,
        };
      }
      case "PROMISE_UNFULFILLED": {
        const text = f.message.replace(/^Promise has no recorded fulfillment:\s*/i, "");
        return {
          title,
          message: `此处立下的写作承诺在全文尚未兑现：${text}`,
          suggestion: "在后续对应章节补齐兑现内容（promises_fulfilled），或收窄此处承诺范围。",
        };
      }
      case "PROMISE_CROSSES_SCOPE":
        return {
          title,
          message: `承诺「${f.related_ids[0] ?? ""}」跨越了提出它的节点范围才被兑现。`,
          suggestion: "确认跨章节兑现是否符合预期，并在提出处给出指向说明。",
        };
      case "PROMISE_FULFILLED_BEFORE_MADE":
        return {
          title,
          message: "该承诺在提出之前就被标记为已兑现，请检查节点顺序。",
          suggestion: "核对 promises_made 与 promises_fulfilled 的先后位置。",
        };
      case "SCOPE_JUMP": {
        const nextScope = f.message
          .replace(/^Scope changes to\s*/i, "")
          .replace(/\s*without a transition note\.$/i, "");
        return {
          title,
          message: `讨论作用域切换为「${nextScope}」，但缺少过渡说明（transition）。`,
          suggestion: "在章节开头补一句承上启下的过渡语，交代为何切换讨论边界。",
        };
      }
      case "CONCEPT_LOAD_HIGH": {
        const m = f.message.match(/^(\d+)\s+concepts are introduced here; limit is\s+(\d+)/);
        const count = m?.[1] ?? "";
        const limit = m?.[2] ?? "";
        return {
          title,
          message: `当前节点一次性引入了 ${count} 个新概念（建议上限为 ${limit} 个），读者认知负担偏高。`,
          suggestion: `将新概念拆散到相邻段落分步定义，使单节点不超过 ${limit} 个。`,
        };
      }
      case "ABSTRACT_STREAK": {
        const m = f.message.match(/More than\s+(\d+)/);
        const limit = m?.[1] ?? "2";
        return {
          title,
          message: `连续超过 ${limit} 段为抽象论述或公式推导，中间缺少具象例子缓冲。`,
          suggestion: "插入一个具体数值例子、工作示例或案例，帮助读者建立直觉。",
        };
      }
      case "CONCEPT_UNUSED": {
        const term = c0?.term ?? f.related_ids[0] ?? "";
        return {
          title,
          message: `概念「${term}」在此处定义，但后文没有节点引用它，也没有其他概念依赖它。`,
          suggestion: `确认「${term}」是否必要，或在用到它的段落中补录 concepts_used。`,
        };
      }
      case "MISSION_MISSING":
        return {
          title,
          message: `节点「${f.node_id ?? ""}」未填写核心使命（mission）。`,
          suggestion: "用一句话写明该节点在整个章节中承担的论证任务。",
        };
      case "SIBLING_EDGE_ANCHOR_MISSING":
        return {
          title,
          message: "同级衔接边缺少过渡锚点（anchor）说明。",
          suggestion: "补充一句话说明前后同级章节如何衔接。",
        };
      default:
        return { title, message: f.message, suggestion: f.suggestion };
    }
  }

  // Micro prose findings: if the text was Chinese, prose.ts already emitted Chinese messages!
  // If user pasted English text while UI is in Chinese, translate generic prose framing cleanly.
  if (/[A-Za-z]{6,}/.test(f.message) && !/[\u4e00-\u9fff]/.test(f.message)) {
    const fallbackZh: Record<string, { msg: string; sug: string }> = {
      PROSE_EVIDENCE_GAP: {
        msg: "该段给出了结论或建议，但附近缺少可核验的实验数据、样本、证明或引用。",
        sug: "补充具体测量指标、对照实验、引文或明确适用边界。",
      },
      PROSE_CAUSAL_JUMP: {
        msg: "使用了因果/结论连接词，但缺少支撑该推理的中间机制或事实依据。",
        sug: "把中间那一步写清楚：为什么前文足以推出后面的判断？",
      },
      PROSE_VAGUE_WORDING: {
        msg: "出现了缺少指标或范围边界的宽泛修饰词。",
        sug: "替换为可观察的量化指标、具体动作或明确限制条件。",
      },
      PROSE_TEMPLATE_TONE: {
        msg: "检测到常见铺垫套话，单独出现不必强改，多处堆叠时建议删减。",
        sug: "尝试直接陈述核心事实或结论，比较信息量是否受损。",
      },
      PROSE_TOPIC_DRIFT: {
        msg: "长段落前后句共享关键词过少，可能混入了多个主题。",
        sug: "改写段首中心句覆盖全段，或拆成两段并补上过渡。",
      },
      PROSE_AMBIGUOUS_PRONOUN: {
        msg: "段首以裸代词开头，缺少清晰先行词。",
        sug: "替换为具体名词，避免读者回读猜测指代对象。",
      },
      PROSE_REFERENCE_GAP: {
        msg: "提到了外部研究或报告，但缺少可追溯链接或引文编号。",
        sug: "补充链接、文献名或 \\cite{} / [1] 引文标记。",
      },
      PROSE_NUMBER_FORMAT: {
        msg: "大数字缺少千分位或数值范围缺少明确单位。",
        sug: "统一格式（如 1,000）并在范围两端标明单位。",
      },
      PROSE_DUPLICATE_CLAIM: {
        msg: "与前文高度相近的结论重复出现，未增加新依据。",
        sug: "合并重复结论，将新增篇幅改为证据或限制条件。",
      },
    };
    const mapped = fallbackZh[f.code];
    if (mapped) return { title, message: mapped.msg, suggestion: mapped.sug };
  }

  return { title, message: f.message, suggestion: f.suggestion };
}

export function localizeImpactReason(reason: string, lang: Lang): string {
  if (lang === "en") return reason;
  const nested = reason.match(/^nested under changed node (.+)$/);
  if (nested) return `位于被修改节点 ${nested[1]} 的子树内`;
  const follows = reason.match(/^follows (.+) \((.+)\)$/);
  if (follows) {
    const relMap: Record<string, string> = {
      builds_on: "承接自",
      continues: "延续自",
      contrasts: "对比自",
      causes: "因果衔接自",
      parallel: "并列于",
      elaborates: "展开自",
    };
    return `${relMap[follows[2]] ?? "衔接自"} ${follows[1]}`;
  }
  const uses = reason.match(/^uses concept (.+)$/);
  if (uses) return `引用了受影响概念「${uses[1]}」`;
  return reason;
}
