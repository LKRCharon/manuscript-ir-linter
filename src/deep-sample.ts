import type { DeepLogicAudit } from "./semantic";

export const DEEP_AUDIT_SAMPLE_ZH: DeepLogicAudit = {
  schema_version: "0.1.0",
  kind: "mil_deep_logic_audit",
  mode: "adapt",
  generated_by: "MIL Deep Semantic Protocol (MCP + Skill 示例 · TrustLLM Ch.6 vs Ch.7)",
  document_title: "TrustLLM 第七章 · 实践与应用 (MarkSec 原稿)",
  exemplar_title: "TrustLLM 第六章 · 实践与应用 (HalluLLM 范本)",
  summary:
    "相比第六章范本完整的「理论回指 → 安装与多入口 → 单次调用+实测输出+字段解读 → 批量评测/校准 → 交互工作台+可复现案例 → 参数梯度权衡 → 安全边界」闭环，第七章原稿目前只完成了单一 Python 片段与 KGW 强度定性讨论，存在 4 处纯规则无法察觉的深层逻辑断层：缺少实测输出验证闭环、未区分预设回放与实时模型的复现边界、未将 MarkSec 支持的多类水印/擦除方法回指前文理论小节、以及将单次 δ 调参混同为系统性质量-鲁棒性评估。",
  overall_logic_score: 52,
  discourse_units: [
    // Exemplar (Ch.6 HalluLLM) semantic units
    {
      id: "E1",
      doc: "exemplar",
      section: "实践与应用 · 导语",
      text: "前文介绍的幻觉检测与缓解方法，需要结合模型实际生成的回答，才能观察检测信号与推理干预效果。",
      role: "motivation",
      implicit: false,
    },
    {
      id: "E2",
      doc: "exemplar",
      section: "实践与应用 · 导语",
      text: "本节以配套的 HalluLLM 工具包 (https://github.com/ZJU-TrustAID/HalluLLM) 为例，演示从安装、代码调用到在线演示的完整流程。",
      role: "motivation",
      supports: ["E1"],
    },
    {
      id: "E3",
      doc: "exemplar",
      section: "工具包简介及安装",
      text: "HalluLLM 涵盖白盒检测（MTP、LNTP、词元熵、EigenScore）与黑盒检测（FActScore、P(True)、语义熵、SelfCheck），对应前文检测小节；缓解方法包含 DoLa、ITI、CAD 与 CoVe。",
      role: "mechanism",
      supports: ["E2"],
    },
    {
      id: "E4",
      doc: "exemplar",
      section: "代码调用 · 命令行与实测输出",
      text: "从命令行入口可分别调用检测和缓解方法，检测命令默认输出 Markdown 报告并给出一次运行的真实输出示例。",
      role: "procedure",
      supports: ["E3"],
    },
    {
      id: "E5",
      doc: "exemplar",
      section: "代码调用 · 命令行与实测输出",
      text: "其中 score 为最低词元概率，risk 为换算风险信号；is_hallucinated 并不能代替事实核验。",
      role: "interpretation",
      implicit: true,
      supports: ["E4"],
    },
    {
      id: "E6",
      doc: "exemplar",
      section: "代码调用 · 批量评估与阈值校准",
      text: "工具包支持在数据集上批量评估（--checkpoint / --resume），并在 validation_risks.jsonl 上确定阈值后再于 heldout_risks.jsonl 上独立评估。",
      role: "procedure",
      supports: ["E5"],
    },
    {
      id: "E7",
      doc: "exemplar",
      section: "在线演示功能 · 蓝鲸案例",
      text: "以配套的蓝鲸预设回放为例，五条回答分为三个语义簇（0.2、0.6、0.2），语义熵约 1.371 比特，归一化风险分数 0.590 超过阈值 0.5。",
      role: "evidence",
      supports: ["E3"],
    },
    {
      id: "E8",
      doc: "exemplar",
      section: "在线演示功能 · 蓝鲸案例",
      text: "真实模型的聚类与分数应以实际运行结果为准。",
      role: "caveat",
      supports: ["E7"],
    },
    {
      id: "E9",
      doc: "exemplar",
      section: "在线演示功能 · CAD 强度对比",
      text: "固定模型与世界杯上下文，将对比强度 α 依次设为 0、0.5 和 1.0，预设回放展示基线回答「两次」被修正为「三次」，与上下文三个年份一致。",
      role: "comparison",
      supports: ["E3"],
    },

    // Target (Ch.7 MarkSec raw draft) semantic units
    {
      id: "T1",
      doc: "target",
      section: "实践与应用 · 导语",
      text: "将前面的水印方法用于文本生成，需要把嵌入算法接入模型的解码过程，并用对应的检测规则读取生成文本中的信号。",
      role: "motivation",
      implicit: true,
      weakness: "隐含了「只需一个最小生成-检测脚本即可代表实践应用」的前提，未预告工具包的安装、CLI、批量评测与擦除对照完整路径。",
    },
    {
      id: "T2",
      doc: "target",
      section: "实践与应用 · 导语",
      text: "本节以 MarkSec 工具包为例，演示带水印文本的生成与检测，采用 KGW 红绿水印演示配置、嵌入、检测与强度对照。",
      role: "motivation",
      supports: ["T1"],
      weakness: "未说明 MarkSec 除 KGW 外还覆盖无偏水印（UW/DiPmark）与擦除评估，导致工具包全景与前文 7.2–7.4 脱节。",
    },
    {
      id: "T3",
      doc: "target",
      section: "准备模型与水印配置",
      text: "KGW 在每一步采样前调整候选词元的分数，因此需要访问模型的 logits 与词表映射，并保存包含 gamma、delta、z_threshold 的 JSON 配置。",
      role: "mechanism",
      supports: ["T2"],
      weakness: "直接跳入配置文件编写，缺少 Python 版本要求、源码安装与设备/显存前置条件。",
    },
    {
      id: "T4",
      doc: "target",
      section: "生成与检测带水印文本",
      text: "配置就绪后，通过 load_watermark 加载算法实例，调用 generate_watermarked_text 与 detect_watermark 完成生成与检测。",
      role: "procedure",
      supports: ["T3"],
      weakness: "代码贴出后直接结束，既没有真实的终端/JSON 输出样例，也没有逐字段解释 z_score、num_tokens_scored 与阈值判定关系。",
    },
    {
      id: "T5",
      doc: "target",
      section: "观察嵌入强度与可检测性的权衡",
      text: "保持提示词、模型和 γ=0.5 不变，依次将偏置强度 δ 设为 0、0.5、1.0 和 2.0，可以看到检测分数逐步上升，同时语言流畅度可能出现波动。",
      role: "comparison",
      implicit: true,
      supports: ["T4"],
      weakness: "声称「可以看到检测分数逐步上升」却未给出任何实测 z_score / p_value 数值对照，属于无实证支撑的推演跳步。",
    },
    {
      id: "T6",
      doc: "target",
      section: "观察嵌入强度与可检测性的权衡",
      text: "单个样本的检测分数不能代替系统性的鲁棒性与质量评估，且短文本或强改写会削弱统计信号。",
      role: "caveat",
      supports: ["T5"],
    },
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
      explanation:
        "虽然文字形式上完成了「参数梯度对比」动作，但整节没有任何一次真实运行输出或具体 z_score / p_value 数值，读者无法验证公式与代码输出之间的对应关系。",
      fix_suggestion:
        "紧跟调用代码插入一次真实 JSON/终端输出片段（如 MarkSec 实测 z_score、green_fraction、num_scored_tokens），并用 1-2 句逐字段回指前文公式。",
    },
    {
      id: "SG-2",
      severity: "error",
      category: "exemplar_depth_gap",
      title: "工具包能力覆盖与前文理论章节（7.2 / 7.3 / 7.4）断裂",
      location: "实践与应用 · 导语",
      unit_ids: ["T2", "E3"],
      quote: "采用 KGW 红绿水印演示配置、嵌入、检测与强度对照。",
      explanation:
        "第六章范本先用一段方法全景矩阵把白盒/黑盒检测与四类缓解方法逐一回指到前文各小节，再展开具体演示；第七章原稿只提 KGW，使 7.3 无偏水印（UW/DiPmark）与 7.4 水印擦除攻击在实践节完全隐身。",
      fix_suggestion:
        "在导语后新增「工具包简介及安装」小节，列出 MarkSec 支持的打分阶段水印、概率重加权水印及擦除/评测模块，并用 \\autoref 回指 7.2、7.3、7.4。",
    },
    {
      id: "SG-3",
      severity: "warning",
      category: "unstated_assumption",
      title: "隐含了「固定单阈值即可推广到任意文本长度与模型」的前提",
      location: "准备模型与水印配置",
      unit_ids: ["T3", "E6"],
      quote: "保存包含 gamma、delta、z_threshold 的 JSON 配置。",
      explanation:
        "固定写入 z_threshold 却未像第六章那样说明如何在无水印验证集上校准目标误报率（FPR）对应的阈值，容易让读者误以为默认阈值在所有模型与长度下通用。",
      fix_suggestion:
        "补充「批量评测与阈值校准」小节，说明基于验证集无水印样本确定阈值并在独立测试集上计算检出率与质量约束攻击成功率（QSR）的流程。",
    },
    {
      id: "SG-4",
      severity: "warning",
      category: "scope_shift",
      title: "缺少「命令行 / Python / 交互工作台」分层入口与可复现回放说明",
      location: "全节结构",
      unit_ids: ["T1", "E4", "E7"],
      explanation:
        "第六章将实践分为「代码调用（CLI + Python + 批量/校准）」与「在线交互工作台（预设回放 vs 实时模型）」两级入口，兼顾无 GPU 读者与工程复现；第七章仅给出一段 Python 脚本，无 GPU 读者无法复现。",
      fix_suggestion:
        "参照第六章拆分结构：先给 CLI（marksec-toolkit generate/detect/scrub）与 Python 接口，再补充交互工作台与预设回放案例（并提醒真实模型结果以实际运行为准）。",
    },
  ],
  adaptation_arc: [
    {
      stage: "1. 理论桥接与方法全景回指",
      exemplar_pattern: "交代配套仓库链接，列表式映射工具包方法到前文各理论小节（\\autoref）",
      target_status: "shallow",
      rewrite_instruction:
        "补齐 MarkSec 仓库说明与方法全景，明确回指 7.2（KGW）、7.3（UW/DiPmark）、7.4（擦除与 QSR）。",
    },
    {
      stage: "2. 环境依赖与多入口总览",
      exemplar_pattern: "交代 Python 版本、clone/install 命令，区分 CLI / Python / Web 演示入口",
      target_status: "missing",
      rewrite_instruction:
        "增加可复制执行的安装命令块，并清晰区分命令行工具、批量配置脚本、Python SDK 与 Web 演示服务。",
    },
    {
      stage: "3. 单次调用 → 真实输出 → 逐字段解读",
      exemplar_pattern: "每段核心调用紧跟真实输出块，逐字段解释并附防误读边界句",
      target_status: "shallow",
      rewrite_instruction:
        "在生成/检测/擦除命令后贴入 MarkSec 真实 JSON 摘要，逐字段解释 z_score / score_value / is_watermarked。",
    },
    {
      stage: "4. 批量数据集评测与阈值校准",
      exemplar_pattern: "给出批量配置/续跑命令及验证集校准 → 测试集独立评估流程",
      target_status: "missing",
      rewrite_instruction:
        "补充 marksec -g configs/general.yaml -c ... 批量评测入口及基于无水印验证集控制误报率的阈值校准说明。",
    },
    {
      stage: "5. 交互工作台与具体案例拆解",
      exemplar_pattern: "启动 Web 演示，展示配置截图与固定样例的「操作 → 数值拆解 → 参数梯度对比」",
      target_status: "missing",
      rewrite_instruction:
        "补充 MarkSec Web 演示（预设回放 + 实时模型）及蓝鲸样例在 KGW（擦除前后 z_score 变化）与 UW 下的具体数值拆解。",
    },
  ],
  paragraph_rewrites: [
    {
      target_section: "生成与检测带水印文本（补齐输出与解读闭环）",
      diagnosis: "原稿贴完代码即结束，缺少真实终端输出块及字段含义解读。",
      draft_before:
        "配置就绪后，通过 load_watermark 加载算法实例，调用 generate_watermarked_text 与 detect_watermark 完成生成与检测。",
      suggested_after:
        "运行 `marksec-toolkit generate` 与 `marksec-toolkit detect` 后，终端返回结构化检测摘要（包含 `z_score`、`green_fraction`、`num_scored_tokens` 与 `is_watermarked`）。其中 `z_score` 对应前文红绿词表比例检验统计量，仅当有效计分词元数足够且统计量超过校准阈值时才判为带水印；单次高分反映统计偏离显著，但不能单独作为绝对归属证明。",
      factual_checks_needed: [
        "核对 MarkSec 实际安装后的 CLI 子命令名与参数名（如 marksec-toolkit generate / detect / scrub）",
        "粘贴一条实际运行的真实 JSON 输出片段（避免手编 z_score 数值）",
      ],
    },
    {
      target_section: "观察嵌入强度与可检测性的权衡（补齐实测对比）",
      diagnosis: "原稿仅定性描述 δ 增大后分数上升，缺少具体样本上的实测前后对照与擦除对比。",
      draft_before:
        "保持提示词、模型和 γ=0.5 不变，依次将偏置强度 δ 设为 0、0.5、1.0 和 2.0，可以看到检测分数逐步上升，同时语言流畅度可能出现波动。",
      suggested_after:
        "固定提示词与基础模型，在配套预设回放样例上对比嵌入与擦除前后的检测统计量：在 KGW 设置下，未受攻击时 `z_score` 为 5.0932（明显高于阈值），经大语言模型改写擦除后下降至 1.6733；进一步沿 δ 梯度扫描时，可同步观察检出统计量上升与文本重复度/流畅度变化之间的权衡。",
      factual_checks_needed: [
        "确认预设回放文件 whales-zh-KGW-LLMP.json 中的精确 z_score（5.0932 -> 1.6733）与对应阈值设置",
        "如增加 δ=0/0.5/1.0/2.0 实测表，需在真实 GPU 上运行记录后再填入正文",
      ],
    },
  ],
};
