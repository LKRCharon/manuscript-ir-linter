import { splitSentences } from "./prose";

export type DiscourseRole =
  | "motivation"
  | "mechanism"
  | "procedure"
  | "evidence"
  | "interpretation"
  | "comparison"
  | "unknown"
  | "caveat";

export interface DiscourseRoleSpec {
  role: DiscourseRole;
  labelZh: string;
  labelEn: string;
  shortZh: string;
  shortEn: string;
  descZh: string;
  descEn: string;
}

export const DISCOURSE_ORDER: DiscourseRole[] = [
  "motivation",
  "mechanism",
  "procedure",
  "evidence",
  "interpretation",
  "comparison",
  "caveat", "unknown",
];

export const DISCOURSE_SPECS: Record<DiscourseRole, DiscourseRoleSpec> = {
  unknown: {
    role: "unknown", labelZh: "未识别", shortZh: "未知", labelEn: "Unknown", shortEn: "Unknown",
    descZh: "未命中角色规则", descEn: "No role rule matched",
  },
  motivation: {
    role: "motivation",
    labelZh: "动机与目标",
    labelEn: "Motivation & Goal",
    shortZh: "动机",
    shortEn: "Goal",
    descZh: "提出背景问题、痛点挑战或本节要完成的目标",
    descEn: "Poses the problem, motivation, challenge, or section objective",
  },
  mechanism: {
    role: "mechanism",
    labelZh: "定义与机制",
    labelEn: "Definition & Mechanism",
    shortZh: "机制",
    shortEn: "Mech",
    descZh: "界定核心概念、分类体系、架构或原理公式",
    descEn: "Defines concepts, taxonomies, architectures, or formal mechanisms",
  },
  procedure: {
    role: "procedure",
    labelZh: "步骤与操作",
    labelEn: "Procedure & Code",
    shortZh: "步骤",
    shortEn: "Step",
    descZh: "给出可执行命令、配置步骤、API 调用或操作流程",
    descEn: "Provides executable commands, setup steps, code calls, or derivations",
  },
  evidence: {
    role: "evidence",
    labelZh: "例证与实测",
    labelEn: "Example & Evidence",
    shortZh: "例证",
    shortEn: "Ex",
    descZh: "具体数值示例、真实输出、实验数据、案例或图示",
    descEn: "Concrete worked examples, real outputs, measurements, or figures",
  },
  interpretation: {
    role: "interpretation",
    labelZh: "解读与推演",
    labelEn: "Interpretation & Bridge",
    shortZh: "解读",
    shortEn: "Why",
    descZh: "解释字段/数值含义、推理机制或承上启下的逻辑桥接",
    descEn: "Explains what fields/results mean, causal links, or transitions",
  },
  comparison: {
    role: "comparison",
    labelZh: "对比与权衡",
    labelEn: "Comparison & Trade-off",
    shortZh: "对比",
    shortEn: "Cmp",
    descZh: "对比不同方法、模式、基线或参数梯度带来的权衡",
    descEn: "Contrasts methods, modes, baselines, or parameter trade-offs",
  },
  caveat: {
    role: "caveat",
    labelZh: "边界与局限",
    labelEn: "Caveat & Boundary",
    shortZh: "边界",
    shortEn: "Limit",
    descZh: "显式说明适用前提、失效场景与防误读提醒",
    descEn: "Explicitly bounds scope, failure modes, and non-claims",
  },
};

export interface ColoredSentence {
  source: "rule" | "model" | "human";
  reason: string;
  text: string;
  role: DiscourseRole;
  score: number;
}

export interface DiscourseDistribution {
  counts: Record<DiscourseRole, number>;
  ratios: Record<DiscourseRole, number>;
  total_units: number;
}

export interface LogicChainMetrics {
  /** Fraction of procedure/code blocks followed within 2 blocks by evidence or interpretation (null when no code blocks) */
  code_to_evidence_rate: number | null;
  /** Fraction of evidence blocks followed by interpretation or caveat (null when no evidence blocks) */
  evidence_to_interpretation_rate: number | null;
  /** Number of explicit caveat sentences/blocks */
  caveat_units: number;
  /** Number of explicit comparison sentences/blocks */
  comparison_units: number;
  /** Concrete ratio = (evidence + procedure) / total */
  grounding_ratio: number;
}

interface RulePattern {
  role: DiscourseRole;
  weight: number;
  re: RegExp;
}

// Carefully weighted bilingual discourse cues — scored per sentence so each sentence gets ONE crisp winner.
const SENTENCE_RULES: RulePattern[] = [
  // Opening roadmap / section framing (must beat "以...为例" evidence patterns)
  {
    role: "motivation",
    weight: 5.0,
    re: /^(?:本节|本章|下文|本小节|In this section|This chapter|In this chapter)\s*.*(?:为例|演示|介绍|围绕|聚焦|展开|说明|overview|walk through|focuses on|demonstrate)/i,
  },

  // Caveat / Boundary (highest specificity when explicit disclaimers appear)
  {
    role: "caveat",
    weight: 4.4,
    re: /(?:并不能代替|不能代替|不能据此判断|不能只凭|不能仅凭|不可将.*视为|应以实际运行结果为准|不等于无条件|并不意味着|并不保证|无法证明|并非替代|仅支持|仅反映|需要另行管理|不要据此|局限在于|不适用于|cannot replace|not proof|does not guarantee|does not prove|only supports|must not be read as|limitation|caveat)/i,
  },
  {
    role: "caveat",
    weight: 2.6,
    re: /(?:需要注意的是|需要强调的是|需要指出的是|然而|不过|但是|局限|前提是|易受.*影响|容易.*失效|存在.*风险|风险在于|误报风险|退化|过强.*可能损害|however,|whereas|note that|provided that|fails when)/i,
  },

  // Evidence / Worked Example / Concrete Data
  {
    role: "evidence",
    weight: 3.9,
    re: /(?:以下是一次|以下展示|输出示例|摘要示例|终端输出|返回如下|结果如下|如下图所示|如表所示|以配套的.*(?:预设回放|样例|案例|数据)为例|在一个.*简化示例中|假设模型续写|假设攻击者|例如[，,]|比如[，,]|如\s*\[ref:fig:|图示|预设回放为例|for example|in a \d+-token|suppose a model|worked example|benchmark shows|in our \d+-prompt)/i,
  },
  {
    role: "evidence",
    weight: 2.5,
    re: /(?:\d+(?:\.\d+)?\s*(?:%|比特|次|个有效|词元|港元|请求|样本)|z\s*=\s*\d|score_value|z_score|p\s*[≈=]\s*\d|0\.\d+[、,]\s*0\.\d+)/i,
  },

  // Comparison / Trade-off
  {
    role: "comparison",
    weight: 3.6,
    re: /(?:相比之下|与.*相比|与.*不同|两种模式|两种功能|两种调用方式|分别对比|比较.*变化|依次将.*设为|固定.*比较|权衡|相互制约|对照|基线回答.*缓解后|whereas|in contrast|compared with|trade-off|baseline vs)/i,
  },
  {
    role: "comparison",
    weight: 2.3,
    re: /(?:前者.*后者|一方面.*另一方面|区分.*与|优于|高于.*阈值|低于.*阈值|不同.*方法|on the other hand|outperforms|versus)/i,
  },

  // Procedure / Actionable Step
  {
    role: "procedure",
    weight: 4.5,
    re: /(?:运行以下命令|执行以下命令|输入「[^」]+」|选择.*并将.*设为|点击.*按钮|启动.*界面|使用\s*--[a-z]+|在\s*[\w.-]+\.jsonl\s*上确定阈值|克隆|安装依赖|激活环境|保存为|填写到|输入.*并发送|在参数区|从命令行|在\s*Python\s*中|调用.*接口|可通过.*指定|运行.*命令|配置文件|启动.*服务|run the following|install|click|select|set .* to|invoke|pass --)/i,
  },
  {
    role: "procedure",
    weight: 2.2,
    re: /(?:首先|随后|接着|最后|第一步|第二步|先.*再.*最后|完成后|安装完成后|获得.*后|配置就绪后|执行.*后|需要\s*Python\s*3\.|first,|next,|then,|finally,|after installing)/i,
  },

  // Interpretation / Field Explanation / Causal Bridge
  {
    role: "interpretation",
    weight: 4.1,
    re: /(?:其中(?:\s|[，,])|字段.*(?:表示|记录|对应)|(?:score|risk|z_score|p_value)\s*为|表示.*的|对应\s*\[ref:eq:|对应前文|被修正为|与上下文.*一致|说明.*|这说明|可以看出|由此可以|表明|这意味着|这揭示了|由此可见|因此[，,]|正因如此|从而|据此|换言之|也就是说|之所以|其原因在于|where |this means|this indicates|therefore|consequently|thus,|corresponds to)/i,
  },
  {
    role: "interpretation",
    weight: 2.2,
    re: /(?:有助于判断|使读者能够|便于.*查看|反映了|归因于|体现了|解释了|该分数|得分.*反映|预设回放展示|helps verify|explains why|reveals that)/i,
  },

  // Motivation / Problem / Section Preview
  {
    role: "motivation",
    weight: 3.5,
    re: /(?:旨在|为了观察|为了缓解|为了系统理解|为了验证|面临.*困境|存在两个痛点|核心目标|需要结合.*才能|aims to|to address|to observe|motivates)/i,
  },
  {
    role: "motivation",
    weight: 2.1,
    re: /(?:问题|挑战|需求|痛点|滥用|困难|难以|至关重要|必然选择|motivation|challenge|problem|hard to)/i,
  },

  // Mechanism / Definition / Taxonomy
  {
    role: "mechanism",
    weight: 3.4,
    re: /(?:划分为|分为.*类|涵盖|包括.*方法|工具包.*提供|核心思想|核心组成|工作流程分为|定义为|由.*组成|通过在.*嵌入|基于.*阶段|原理见|对应\s*\[ref:sec:|支持.*水印|支持.*擦除|consists of|is defined as|categorized into|supports .* methods|mechanism)/i,
  },
  {
    role: "mechanism",
    weight: 1.9,
    re: /(?:算法|模型|词表|密钥|分布|概率|重加权|统计量|架构|框架|接口|参数|detector|watermark|algorithm|distribution|framework)/i,
  },
];

export function classifySentenceRole(
  sentence: string,
  prevRole?: DiscourseRole,
): ColoredSentence {
  const text = sentence.trim();
  const matches = new Map<DiscourseRole, string>();

  const scores: Record<DiscourseRole, number> = {
    motivation: 0,
    mechanism: 0,
    procedure: 0,
    evidence: 0,
    interpretation: 0,
    comparison: 0,
    unknown: 0, caveat: 0,
  };

  for (const rule of SENTENCE_RULES) {
    const hit = text.match(rule.re);
    if (hit) {
      if (!matches.has(rule.role)) matches.set(rule.role, hit[0]);
      scores[rule.role] += rule.weight;
    }
  }

  let bestRole: DiscourseRole = prevRole ?? "mechanism";
  let bestScore = -1;
  // Tie-break in priority of specificity: caveat > evidence > comparison > procedure > interpretation > motivation > mechanism
  const tieOrder: DiscourseRole[] = [
    "caveat",
    "evidence",
    "comparison",
    "procedure",
    "interpretation",
    "motivation",
    "mechanism",
  ];
  for (const role of tieOrder) {
    if (scores[role] > bestScore && scores[role] > 0) {
      bestScore = scores[role];
      bestRole = role;
    }
  }
  if (bestScore <= 0) return { text, role: "unknown", score: 0, source: "rule", reason: "no match" };
  return { text, role: bestRole, score: Number(bestScore.toFixed(2)), source: "rule",
    reason: matches.get(bestRole)! };

}

export function classifyParagraphSentences(
  text: string,
  kind: "paragraph" | "code" | "figure",
  isOutputBlock = false,
): {
  sentences: ColoredSentence[];
  primaryRole: DiscourseRole;
  secondaryRole: DiscourseRole | null;
} {
  if (kind === "figure") {
    return {
      sentences: [{ text, role: "evidence", score: 5, source: "rule", reason: "figure" }],
      primaryRole: "evidence",
      secondaryRole: null,
    };
  }
  if (kind === "code") {
    const role: DiscourseRole = isOutputBlock ? "evidence" : "procedure";
    return {
      sentences: [{ text, role, score: 5, source: "rule", reason: isOutputBlock ? "output" : "code" }],
      primaryRole: role,
      secondaryRole: null,
    };
  }

  const rawSentences = splitSentences(text);
  const sentences: ColoredSentence[] = [];
  let prev: DiscourseRole | undefined;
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
      secondaryRole: null,
    };
  }

  // Compute dominant role by weighted length + score
  const totals = new Map<DiscourseRole, number>();
  for (const s of sentences) {
    const w = s.score * Math.max(1, Math.sqrt(s.text.length / 20));
    totals.set(s.role, (totals.get(s.role) ?? 0) + w);
  }
  const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  const primaryRole = ranked[0][0];
  const secondaryRole =
    ranked.length > 1 && ranked[1][1] >= ranked[0][1] * 0.45
      ? ranked[1][0]
      : null;

  return { sentences, primaryRole, secondaryRole };
}

export function computeDiscourseDistribution(
  blocks: Array<{
    kind: "paragraph" | "code" | "figure";
    sentences: ColoredSentence[];
  }>,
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
  let total = 0;
  for (const b of blocks) {
    for (const s of b.sentences) {
      counts[s.role] += 1;
      total += 1;
    }
  }
  const ratios = {} as Record<DiscourseRole, number>;
  for (const role of DISCOURSE_ORDER) {
    ratios[role] = total > 0 ? Number((counts[role] / total).toFixed(3)) : 0;
  }
  return { counts, ratios, total_units: total };
}

export function computeLogicChainMetrics(
  blocks: Array<{
    kind: "paragraph" | "code" | "figure";
    primary_role: DiscourseRole;
    sentences: ColoredSentence[];
  }>,
): LogicChainMetrics {
  let codeProcs = 0;
  let codeBacked = 0;
  let evidenceBlocks = 0;
  let evidenceInterpreted = 0;
  let caveatUnits = 0;
  let comparisonUnits = 0;
  let groundingUnits = 0;
  let totalUnits = 0;

  for (let i = 0; i < blocks.length; i += 1) {
    const b = blocks[i];
    for (const s of b.sentences) {
      totalUnits += 1;
      if (s.role === "caveat") caveatUnits += 1;
      if (s.role === "comparison") comparisonUnits += 1;
      if (s.role === "evidence" || s.role === "procedure") groundingUnits += 1;
    }
    if (b.kind === "code" && b.primary_role === "procedure") {
      codeProcs += 1;
      const window = blocks.slice(i + 1, i + 3);
      if (
        window.some(
          (w) =>
            w.primary_role === "evidence" ||
            w.primary_role === "interpretation" ||
            w.sentences.some(
              (s) => s.role === "evidence" || s.role === "interpretation",
            ),
        )
      ) {
        codeBacked += 1;
      }
    }
    if (b.primary_role === "evidence") {
      evidenceBlocks += 1;
      const hasSameOrNextInterp =
        b.sentences.some(
          (s) => s.role === "interpretation" || s.role === "caveat",
        ) ||
        blocks
          .slice(i + 1, i + 3)
          .some(
            (w) =>
              w.primary_role === "interpretation" ||
              w.primary_role === "caveat" ||
              w.sentences.some(
                (s) => s.role === "interpretation" || s.role === "caveat",
              ),
          );
      if (hasSameOrNextInterp) evidenceInterpreted += 1;
    }
  }

  return {
    code_to_evidence_rate:
      codeProcs > 0 ? Number((codeBacked / codeProcs).toFixed(2)) : null,
    evidence_to_interpretation_rate:
      evidenceBlocks > 0
        ? Number((evidenceInterpreted / evidenceBlocks).toFixed(2))
        : null,
    caveat_units: caveatUnits,
    comparison_units: comparisonUnits,
    grounding_ratio:
      totalUnits > 0 ? Number((groundingUnits / totalUnits).toFixed(2)) : 0,
  };
}
