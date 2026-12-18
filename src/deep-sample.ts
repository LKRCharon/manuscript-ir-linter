import type { DeepLogicAudit } from "./semantic";

export const DEEP_AUDIT_SAMPLE_ZH: DeepLogicAudit = {
  schema_version: "0.1.0",
  kind: "mil_deep_logic_audit",
  mode: "adapt",
  generated_by: "MIL Deep Semantic Protocol (MCP + Skill 示例 · vLLM 范本 vs SGLang 初稿)",
  document_title: "大模型推理实践 · SGLang 初稿 (RadixAttention)",
  exemplar_title: "大模型推理实践 · vLLM 范本 (PagedAttention)",
  summary:
    "相比 vLLM 范本完整的「理论回指 → 安装与多入口 → 单次调用+实测输出+字段解读 → 批量压测/SLA 校准 → 监控面板+可复现案例 → 并发梯度权衡 → 边界声明」闭环，SGLang 初稿目前只完成了单一 JSON 配置与一段 OpenAI 客户端调用，存在 4 处纯规则难以察觉的深层逻辑断层：缺少实测吞吐/TTFT 输出闭环、未将结构化解码与前缀树 LRU 淘汰机制回指前文理论小节、未说明 SLA 延迟阈值校准流程、以及将单次并发数调整混同为系统性吞吐-延迟评估。",
  overall_logic_score: 54,
  discourse_units: [
    // Exemplar (vLLM) semantic units
    {
      id: "E1",
      doc: "exemplar",
      section: "实践与应用 · 导语",
      text: "前文介绍的 PagedAttention 分页显存管理与连续批处理调度，需要结合真实推理服务负载，才能观察显存利用率、首字延迟（TTFT）与吞吐收益。",
      role: "motivation",
      implicit: false,
    },
    {
      id: "E2",
      doc: "exemplar",
      section: "实践与应用 · 导语",
      text: "本节以开源推理引擎 vLLM (https://github.com/vllm-project/vllm) 为例，演示从环境安装、服务部署、基准压测到交互监控的完整流程。",
      role: "motivation",
      supports: ["E1"],
    },
    {
      id: "E3",
      doc: "exemplar",
      section: "引擎简介及安装",
      text: "vLLM 涵盖 PagedAttention 非连续块表管理、连续批处理调度与自动前缀缓存（APC），并支持 FP8/AWQ 量化与 OpenAI 兼容接口。",
      role: "mechanism",
      supports: ["E2"],
    },
    {
      id: "E4",
      doc: "exemplar",
      section: "命令行与压测调用",
      text: "从命令行可一键启动兼容 OpenAI 协议的推理服务并运行压测，给出一次单卡 A100-80GB 的真实吞吐与延迟输出摘要。",
      role: "procedure",
      supports: ["E3"],
    },
    {
      id: "E5",
      doc: "exemplar",
      section: "命令行与压测调用",
      text: "其中 TTFT 反映预填充排队与计算延迟，TPOT 反映逐词解码速度；单次离线压测指标不能直接等同于线上长尾 SLA。",
      role: "interpretation",
      implicit: true,
      supports: ["E4"],
    },
    {
      id: "E6",
      doc: "exemplar",
      section: "批量压测与 SLA 阈值校准",
      text: "支持按并发梯度批量评测（--checkpoint / --resume），并在验证负载上校准最大安全并发后再于独立测试流量上复核 P99 延迟。",
      role: "procedure",
      supports: ["E5"],
    },
    {
      id: "E7",
      doc: "exemplar",
      section: "在线演示与监控面板 · 前缀缓存对比",
      text: "在预设回放中，开启自动前缀缓存后平均 TTFT 由 186.4 ms 降至 54.2 ms，KV Cache 命中率达到 78.5%。",
      role: "evidence",
      supports: ["E3"],
    },
    {
      id: "E8",
      doc: "exemplar",
      section: "在线演示与监控面板 · 前缀缓存对比",
      text: "真实硬件上的加速比应以实际运行结果为准。",
      role: "caveat",
      supports: ["E7"],
    },
    {
      id: "E9",
      doc: "exemplar",
      section: "在线演示与监控面板 · 并发梯度权衡",
      text: "固定模型与输入分布，将请求速率依次设为 2、4、8 和 16 req/s，速率超过 12 req/s 后排队延迟显著抬升。",
      role: "comparison",
      supports: ["E3"],
    },

    // Target (SGLang raw draft) semantic units
    {
      id: "T1",
      doc: "target",
      section: "实践与应用 · 导语",
      text: "将前面的前缀树缓存（RadixAttention）用于大模型推理，需要把 KV Cache 组织为可复用的前缀树，并在调度层优先匹配共享前缀的请求。",
      role: "motivation",
      implicit: true,
      weakness: "隐含了「只需一个最小客户端请求脚本即可代表实践应用」的前提，未预告环境安装、服务启动 CLI、压测与监控完整路径。",
    },
    {
      id: "T2",
      doc: "target",
      section: "实践与应用 · 导语",
      text: "本节以 SGLang 框架为例，演示启动推理服务、发送多轮请求与调整并发参数。",
      role: "motivation",
      supports: ["T1"],
      weakness: "未说明 SGLang 除 RadixAttention 外还覆盖压缩有限状态机（结构化输出）与分块预填充，导致框架全景与前文理论脱节。",
    },
    {
      id: "T3",
      doc: "target",
      section: "准备模型与启动配置",
      text: "RadixAttention 在请求结束后以基数树形态保留 KV Cache 并按 LRU 淘汰，保存包含 mem_fraction_static 与 max_running_requests 的 JSON 配置。",
      role: "mechanism",
      supports: ["T2"],
      weakness: "直接跳入配置文件编写，缺少 Python / CUDA 版本要求、pip 安装命令与服务端启动命令。",
    },
    {
      id: "T4",
      doc: "target",
      section: "发送带共享前缀的推理请求",
      text: "通过 OpenAI 兼容客户端向本地 30000 端口连续发送带共享系统提示词的请求，复用已计算的 KV Cache。",
      role: "procedure",
      supports: ["T3"],
      weakness: "代码贴出后直接结束，既没有真实的终端/压测输出样例，也没有逐字段解释 TTFT、cache_hit_rate 与吞吐指标。",
    },
    {
      id: "T5",
      doc: "target",
      section: "观察并发与延迟的权衡",
      text: "保持模型、提示词和显存占比不变，依次将并发数设为 4、16、32 和 64，可以看到吞吐量逐步上升，同时首字延迟可能出现波动。",
      role: "comparison",
      implicit: true,
      supports: ["T4"],
      weakness: "声称「可以看到吞吐量逐步上升」却未给出任何实测 tok/s 或 P99 TTFT 数值对照，属于无实证支撑的推演跳步。",
    },
    {
      id: "T6",
      doc: "target",
      section: "观察并发与延迟的权衡",
      text: "单次短请求的响应速度不能代替系统性的长尾延迟与显存稳定性评估，在多租户混合长短输入场景下前缀命中率也会明显变化。",
      role: "caveat",
      supports: ["T5"],
    },
  ],
  semantic_gaps: [
    {
      id: "SG-1",
      severity: "error",
      category: "unsupported_leap",
      title: "「可以看到吞吐量逐步上升」缺乏实测输出与数值证据",
      location: "观察并发与延迟的权衡",
      unit_ids: ["T4", "T5"],
      quote: "依次将并发数设为 4、16、32 和 64，可以看到吞吐量逐步上升",
      explanation:
        "虽然文字形式上完成了「并发梯度对比」动作，但整节没有任何一次真实压测输出或具体 tok/s、TTFT 数值，读者无法验证 RadixAttention 前缀复用与延迟下降之间的对应关系。",
      fix_suggestion:
        "紧跟调用代码插入一次真实压测终端输出片段（包含 throughput、mean_ttft_ms、cache_hit_rate），并用 1-2 句逐字段解释其与前文前缀树机制的对应关系。",
    },
    {
      id: "SG-2",
      severity: "error",
      category: "exemplar_depth_gap",
      title: "框架能力全景与前文理论小节回指断裂",
      location: "实践与应用 · 导语",
      unit_ids: ["T2", "E3"],
      quote: "本节以 SGLang 框架为例，演示启动推理服务、发送多轮请求与调整并发参数。",
      explanation:
        "vLLM 范本先用一段能力全景把 PagedAttention、连续批处理与自动前缀缓存逐一回指到前文各小节，再展开具体演示；SGLang 初稿只提 RadixAttention，使分块预填充与结构化解码在实践节隐身。",
      fix_suggestion:
        "在导语后新增「引擎简介及安装」小节，列出 SGLang 支持的 RadixAttention、Chunked Prefill 与结构化输出模块，并用 \\autoref 回指前文对应小节。",
    },
    {
      id: "SG-3",
      severity: "warning",
      category: "unstated_assumption",
      title: "隐含了「固定显存占比与并发上限即可适配任意负载」的前提",
      location: "准备模型与启动配置",
      unit_ids: ["T3", "E6"],
      quote: "指定模型路径、显存占比 mem_fraction_static=0.88 与最大并发数",
      explanation:
        "直接写入静态配置却未像范本那样说明如何在验证负载上校准目标 P99 延迟对应的最大安全并发，容易让读者误以为默认参数在所有序列长度分布下通用。",
      fix_suggestion:
        "补充「批量压测与 SLA 阈值校准」小节，说明基于验证流量确定安全并发上限并在独立测试集上复核 P99 TTFT 与显存占用。",
    },
    {
      id: "SG-4",
      severity: "warning",
      category: "scope_shift",
      title: "缺少「服务端 CLI / 压测 / 监控面板」分层入口",
      location: "全节结构",
      unit_ids: ["T1", "E4", "E7"],
      explanation:
        "vLLM 范本将实践拆分为「命令行服务与压测 + Python 离线推理 + 监控面板回放」三级入口；SGLang 初稿只贴了客户端调用，连服务端启动命令都未给出。",
      fix_suggestion:
        "补充 `python -m sglang.launch_server` 服务端启动命令、`bench_serving` 压测命令以及监控指标采集示例。",
    },
  ],
  adaptation_arc: [
    {
      stage: "1. 理论桥接与框架能力全景回指",
      exemplar_pattern: "交代开源仓库链接，列表式映射核心特性到前文各理论小节（\\autoref）",
      target_status: "shallow",
      rewrite_instruction:
        "补齐 SGLang 仓库链接与能力全景，明确回指 RadixAttention、Chunked Prefill 与结构化解码。",
    },
    {
      stage: "2. 环境依赖与多入口总览",
      exemplar_pattern: "交代 Python/CUDA 版本、安装命令，区分服务端 CLI、压测与 Python SDK",
      target_status: "missing",
      rewrite_instruction:
        "增加可复制执行的安装与 `launch_server` 命令块，并清晰区分在线服务、批量压测与客户端调用入口。",
    },
    {
      stage: "3. 单次调用 → 真实输出 → 逐字段解读",
      exemplar_pattern: "核心调用紧跟真实输出块，逐字段解释并附防误读边界句",
      target_status: "shallow",
      rewrite_instruction:
        "在压测命令后贴入真实吞吐与 TTFT 摘要，逐字段解释 `output_throughput`、`mean_ttft_ms` 与 `cache_hit_rate`。",
    },
    {
      stage: "4. 批量梯度压测与 SLA 阈值校准",
      exemplar_pattern: "给出多速率续跑压测命令及验证集校准 → 测试集复核流程",
      target_status: "missing",
      rewrite_instruction:
        "补充多并发梯度压测入口及基于验证流量约束 P99 延迟的并发阈值校准说明。",
    },
    {
      stage: "5. 监控面板与前缀命中案例拆解",
      exemplar_pattern: "展示固定共享前缀样例的「操作 → 数值拆解 → 并发梯度对比」",
      target_status: "missing",
      rewrite_instruction:
        "补充共享系统提示词在开启/关闭前缀缓存下的实测 TTFT 与命中率对比数据。",
    },
  ],
  paragraph_rewrites: [
    {
      target_section: "发送带共享前缀的推理请求（补齐输出与解读闭环）",
      diagnosis: "原稿贴完客户端代码即结束，缺少服务端启动与真实压测输出解读。",
      draft_before:
        "通过 OpenAI 兼容客户端向本地 30000 端口连续发送带共享系统提示词的请求，复用已计算的 KV Cache。",
      suggested_after:
        "使用 `python -m sglang.launch_server` 启动服务并运行 `bench_serving` 后，终端返回结构化吞吐与延迟摘要（包含 `output_throughput`、`mean_ttft_ms`、`p99_ttft_ms` 与 `cache_hit_rate`）。其中 `cache_hit_rate` 反映基数树前缀复用的比例，高命中率可显著缩短预填充阶段耗时；但单次合成负载指标不能直接等同于线上多租户长尾 SLA。",
      factual_checks_needed: [
        "核对所用 SGLang 版本下 `sglang.launch_server` 与 `sglang.bench_serving` 的精确 CLI 参数名",
        "粘贴一条实际 GPU 运行的真实压测输出片段（避免手编吞吐与延迟数值）",
      ],
    },
    {
      target_section: "观察并发与延迟的权衡（补齐实测对比）",
      diagnosis: "原稿仅定性描述并发增大后吞吐上升，缺少具体梯度上的实测对比。",
      draft_before:
        "保持模型、提示词和显存占比不变，依次将并发数设为 4、16、32 和 64，可以看到吞吐量逐步上升，同时首字延迟可能出现波动。",
      suggested_after:
        "固定模型、2048 词元共享系统提示词与 `mem_fraction_static=0.88`，沿并发度 4、16、32、64 梯度压测：在前缀缓存命中率保持高位时，输出吞吐随并发度上升，但当并发超过显存块池拐点后，前缀树淘汰加剧并导致 P99 TTFT 明显抬升，需结合目标 SLA 选取工作点。",
      factual_checks_needed: [
        "在真实 GPU 环境实测并发 4/16/32/64 下的 tok/s、P99 TTFT 与 cache_hit_rate 数值后填入正文",
      ],
    },
  ],
};
