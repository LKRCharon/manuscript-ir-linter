<div align="center">

# Manuscript IR Linter (MIL)

**中文** | [English](README.en.md)

### 给 Agent 的写作 Harness

**在线离线工作台：[https://limen.codes/mil/](https://limen.codes/mil/)**（纯静态本地运行，零上传、零浏览器 API Key）

作者选择怎样讲。Agent 负责起草、审读和解释修改。MIL 让 Agent 在动笔前明确问题、改稿时回查原文、交稿前核对结论边界。

融合原 [LogicLint](https://github.com/LKRCharon/logiclint) 段落论证检查与 Manuscript IR 宏观结构审计，支持 **Markdown / LaTeX / IR JSON**，并采用 **「纯静态可视化前端 + 深度语义 MCP / CLI / Skill」** 混合架构。

</div>

## 让 Agent 按你的思路写

[写作流程与示例](docs/writing.md) · CLI `write` · MCP `writing_harness`

默认保留作者的逻辑。你可以选从机制推导研究分支、从一个决策切入、直接提出问题，或自行定义。选择只改变讨论问题，不给风格打分。手头有喜欢的范文时，用 `write study` 和 `write distill` 从原文提取可复用的问题与例外条件。

```sh
node bin/manuscript-ir-linter.mjs write init mechanism > ../brief.json
# 请 Agent 填写目标读者、总问题和证据边界，再准备写作计划
node bin/manuscript-ir-linter.mjs write plan ../brief.json
```

用[多范文学习](docs/writing-corpus.md)区分单篇安排、场景惯例和跨篇重复的写法。

用[研究故事比较](docs/story-options.md)检验换序、合章会多依赖哪些假设和证据。

用[写作偏好更新](docs/author-feedback.md)记录取舍，确认后才将建议放入下一轮配置。

## v0.7.3 · 论文复核与读者盲评

本地脚本支持[研究必要性](docs/necessity.md)、[跨章过渡](docs/implicit-links.md)、[证据强度](docs/evidence-strength.md)和[定位回归](docs/anchor-regression.md)。通过[读者盲评](docs/blind-review.md)和[离线问卷](docs/reader-form.md)收集匿名复述。原稿、答卷及版本对照表请留在仓库外。

[发布流程](docs/release.md) · [更新记录](CHANGELOG.md)

## v0.7.2 · 学术论文 / Academic review

[绪论策略](docs/intro-strategy.md) · [章节关系](docs/chapter-review.md) · [主张与证据](docs/claim-evidence.md) · [Changes](CHANGELOG.md)

Run `node bin/manuscript-ir-linter.mjs lint --profile academic --json paper.md` or choose Academic in the browser or MCP. Use [annotated introductions](docs/intro-review.md) to compare research questions and transitions.

学术模式将证据和推理问题排在措辞之前。纯问句不按结论检查，显式外部归因仍需引用。主题变化只提示连续两组句子间的词汇断裂。措辞提示供复核，不能据此推断论证质量。此模式的语言及通用范本对齐分数均为 null。其他模式的语言分数改为按正文段数归一的启发式扣分，不能与旧版直接比较。仅统计明示引文标记，不能确认文献支持主张。旧版报告读取器须允许 prose.score 为空。

## v0.7.1 · 学位论文工作流 / Thesis workflow

[PDF 书签导入与章节对照](docs/thesis-workflow.md) · [跨章数值回查 / Metric review](scripts/claim-review.mjs) · [更新记录 / Changes](CHANGELOG.md)

## v0.7.0 · 文稿逻辑回归 / Manuscript Regression Testing

中文：新增本地快照与差异检查。运行 `mil snapshot` 保存基线，修改后运行 `mil check --only-new manuscript.md`，或用 `mil diff --base old.md --head new.md` 比较两个文件。当前确定性规则覆盖重复数值声明、概念定义删除、显式证据依赖断裂、章节承诺删除和适用范围条件删除。证据充分性与语义作用域扩大仍列为后续待核查项。

English: v0.7 adds local snapshots and revision checks. Run `mil snapshot manuscript.md`, then `mil check --only-new manuscript.md`, or compare two files with `mil diff --base old.md --head new.md`. Deterministic checks currently cover repeated numeric claims, removed concept definitions, broken declared dependencies, removed commitments, and removed scope conditions. Evidence sufficiency and semantic scope expansion remain review items.

## v0.6.0 · 如何解读检查结果

常规检查分别报告结构错误和论证信号。即使一句话同时包含数据和“因此”，证据一致性与语义审查仍显示为 `UNKNOWN`。结构通过仅表示未发现结构错误。范本没有适用维度时返回 `null`，界面显示 N/A。未命中规则的句子标为 `unknown`。

统一报告 0.3.0 新增 `checks`。旧分数字段只用于兼容。生成深度报告时，请原样复制审查包的 `binding`。用下方命令核对原文版本，单稿审查省略最后的范本参数。原文一致为 `MATCH`，变更为 `STALE`，缺少原文或绑定为 `UNVERIFIED`。哈希覆盖完整输入，包括换行符。

```sh
node bin/manuscript-ir-linter.mjs validate-deep audit.json target.md exemplar.md
```

---

## 核心能力一览

- **双层逻辑单测（Macro IR + Micro LogicLint）**：同时检查跨章节硬性结构错误（先用后定义、依赖成环、禁用别名、悬空承诺、作用域跳变、连续抽象过长、变更影响面）与段内论证缺口（缺依据、因果跳步、主题漂移、宽泛词、引用/数字规范）。
- **句级 7 角色通用逻辑着色**：逐句识别 **动机与目标 / 定义与机制 / 步骤与操作 / 例证与实测 / 解读与推演 / 对比与权衡 / 边界与局限**，展示全文逻辑 DNA 占比条与「代码→结果 / 例证→解读 / 实证落地」三项闭环指标，支持点击任意色块或句子跨栏联动聚焦。
- **范本逻辑提取 → 当前稿适配对比**：给一篇写好的范文（支持 LaTeX `\section` 精准切片，如 `--section 实践与应用`），自动提取结构骨架并对比当前稿，给出对齐度评分、**顺序反转检测**（如把前端演示放在代码调用前面）、**条件模块适配**（如 `--no-frontend` 标记无前端章节不扣缺失分）以及 P0/P1/P2 改稿清单。
- **混合架构深度语义审稿（零浏览器 API Key）**：前端保持 100% 纯静态离线；需要超越规则的深层语义推理（隐含前提、作用域漂移、隐式逻辑跳步、支持边图谱与逐段改写建议）时，由 IDE / Claude / Codex / Antigravity 调用内置 **MCP Server / CLI / Skill** 生成并校验 `deep-logic-audit.json`，直接拖进网页即可交互可视化。

---

## 混合架构：一套核心，四种入口

```mermaid
flowchart LR
    IN["Markdown / LaTeX (.tex)<br/>Manuscript IR JSON"] --> ENG["统一零依赖引擎<br/>IR 结构 · LogicLint 论证 · 7角色句级着色 · 范本适配"]
    ENG --> WEB["纯静态离线前端<br/>limen.codes/mil/ · index.html<br/>毫秒快检 · 句级着色 · 离线渲染 AI JSON"]
    ENG --> MCP["Stdio MCP Server<br/>10 Tools · 5 Resources · 5 Prompts"]
    ENG --> CLI["零依赖 CLI<br/>lint · blueprint · adapt · deep-packet · validate-deep"]
    MCP -. 深度语义逻辑协议 .-> SKILL["Agent Skill<br/>SKILL.md + deep-logic-protocol.md"]
    CLI -. 深度语义逻辑协议 .-> SKILL
    SKILL -- "校验落盘 deep-logic-audit.json" --> WEB
```

| 入口 | 面向谁 | 启动 / 使用方式 | 擅长什么 |
| --- | --- | --- | --- |
| **纯静态离线工作台** | 人类作者 / 审稿人 | 打开 [limen.codes/mil/](https://limen.codes/mil/) 或本地 [`index.html`](index.html) | 毫秒级结构/论证校样、7 角色句级着色、双栏范本对比、条件模块开关、拖入 `deep-logic-audit.json` 离线查看 AI 深度审稿 |
| **MCP Server (stdio)** | Claude Desktop、Cursor、Codex、Antigravity | `node bin/manuscript-ir-linter-mcp.mjs`（或 `manuscript-ir-linter mcp`） | 10 个工具 + 5 个资源 + 5 个提示词，驱动 AI 完成确定性审计与深度语义逻辑抽取/改写 |
| **零依赖 CLI** | 开发者 / CI / 终端 Agent | `node bin/manuscript-ir-linter.mjs`（或 `bun run lint`） | `lint`、`write`、`blueprint`、`adapt`（含 `--no-frontend` / `--optional`）、`deep-packet`、`validate-deep`、`rules`、`mcp` |
| **Agent Skill** | 支持 Agent Skills 的智能体 | [`skills/manuscript-ir-linter/SKILL.md`](skills/manuscript-ir-linter/SKILL.md) | 规范 AI 的保守审稿与深度改稿流程：先跑结构与影响面、不编造 API/数字、未知处显式标 `待核验事实` |

---

## 快速开始

### 1. 给人用：纯静态离线工作台

直接访问 **[https://limen.codes/mil/](https://limen.codes/mil/)**，或在本地浏览器打开 [`index.html`](index.html)（macOS 可运行 `open index.html`）：

- **直接粘贴或拖入**：支持 `.md`、`.tex`、`.txt`、Manuscript IR `.json`，以及 AI 生成的 `deep-logic-audit.json`（自动识别并切换到「AI 深度逻辑」视图）。
- **六大工作视图**：
  - **诊断**：按严重度与层级（结构 / 论证）筛选，点击定位原文命中片段。
  - **校样**：支持「错误批注」与「逻辑着色」双模式切换，单篇文稿也能做 7 角色句级着色。
  - **范本适配**：支持「本地快检」（含条件模块开关 `无前端演示` / `无批量评测` / `无阈值校准`、顺序倒置告警、7 角色 DNA 对比与双栏句级着色）与「AI 深度逻辑」（离线渲染 MCP 生成的深度语义漏洞、支持边与逐段改写对照）。
  - **概念 / 密度 / 影响**：概念依赖与禁用别名表、章节抽象密度节奏条、改稿前下游影响面传播。
- **默认中文 + 一键切换 EN**：明暗主题自动跟随系统或与 `limen.codes` 同步。

---

### 2. 给 AI 用：MCP Server（10 Tools · 5 Resources · 5 Prompts）

已预构建为单文件零依赖可执行入口 [`bin/manuscript-ir-linter-mcp.mjs`](bin/manuscript-ir-linter-mcp.mjs)（完整示例见 [`docs/mcp-config.example.json`](docs/mcp-config.example.json)）：

```json
{
  "mcpServers": {
    "manuscript-ir-linter": {
      "command": "node",
      "args": [
        "/绝对路径/manuscript-ir-linter/bin/manuscript-ir-linter-mcp.mjs"
      ]
    }
  }
}
```

| 类别 | 名称 | 说明 |
| --- | --- | --- |
| **深度语义工具** | `prepare_deep_logic_packet` | 生成编号句包（`T1..Tm` / `E1..En`）+ 本地规则基线 + 深度语义评审指令（支持 `section_filter` 与 `optional_moves`） |
| **深度语义工具** | `save_deep_logic_audit` | 严格校验 AI 产出的 `mil_deep_logic_audit` JSON，计算统计并落盘 JSON（可拖进网页）与独立离线 HTML |
| **范本适配工具** | `extract_logic_blueprint` / `compare_to_blueprint` | 提取范本骨架并对比目标稿（含顺序反转检测与条件模块 `optional_moves`） |
| **结构与论证工具** | `lint_manuscript` / `compile_markdown_to_ir` / `analyze_impact` / `export_audit_report` / `list_rules` | 双层检查、Markdown 编译 IR、改稿下游影响分析、导出独立 HTML、查询规则目录 |
| **内置 Prompts** | `deep_semantic_audit`、`deep_adapt_to_exemplar`、`review_manuscript`、`plan_safe_edit`、`adapt_to_exemplar` | 一键触发对应工作流 |
| **内置 Resources** | `ir-0.2.0`、`report-0.3.0`、`semantic-logic-0.1.0`、`rules/catalog`、`guide/workflow` | Schema 契约、规则表与保守审稿规范 |

---

### 3. 给脚本 / CI / 终端 Agent 用：零依赖 CLI

支持 Node.js 或 Bun 直接运行，永不修改源文件：

```bash
# 1. 双层检查 Markdown / LaTeX / IR JSON
node bin/manuscript-ir-linter.mjs --profile technical chapter7.tex
node bin/manuscript-ir-linter.mjs --json --layer structure --fail-on error examples/demo.json

# 2. 提取范本逻辑骨架 & 对比目标稿（支持 LaTeX 节切片与无前端条件适配）
node bin/manuscript-ir-linter.mjs blueprint --section 实践与应用 chapter6.tex
node bin/manuscript-ir-linter.mjs adapt --section 实践与应用 --no-frontend --format markdown chapter6.tex chapter7.tex

# 3. 深度语义逻辑协议（给无 MCP 的命令行 Agent 使用）
node bin/manuscript-ir-linter.mjs deep-packet --section 实践与应用 chapter7.tex chapter6.tex > packet.json
node bin/manuscript-ir-linter.mjs validate-deep --html deep-report.html deep-logic-audit.json

# 4. 改稿前查影响面 / 编译 IR / 导出独立 HTML / 启动 stdio MCP
node bin/manuscript-ir-linter.mjs --impact theft-attack examples/demo.json
node bin/manuscript-ir-linter.mjs --emit-ir draft.md > manuscript.ir.json
node bin/manuscript-ir-linter.mjs --html audit-report.html examples/demo.json
node bin/manuscript-ir-linter.mjs mcp
```

**检查模式（`--profile`）**：`balanced`（默认）· `logic`（纯论证结构）· `technical`（技术文档数字与引用规范）· `off`（仅确定性 IR 结构）。

---

### 4. Agent Skill

将 [`skills/manuscript-ir-linter/`](skills/manuscript-ir-linter/) 复制或软链接到你的 Agent Skills 目录即可启用：

```bash
ln -s /绝对路径/manuscript-ir-linter/skills/manuscript-ir-linter ~/.agents/skills/manuscript-ir-linter
```

包含渐进式参考文档：
- [`SKILL.md`](skills/manuscript-ir-linter/SKILL.md) — 混合架构与 MCP/CLI 调度流程
- [`references/deep-logic-protocol.md`](skills/manuscript-ir-linter/references/deep-logic-protocol.md) — 深度语义 7 角色、支持边与 7 类深层逻辑漏洞规范
- [`references/rules.md`](skills/manuscript-ir-linter/references/rules.md) — 宏观 IR 与微观 LogicLint 规则速查
- [`references/ir-directives.md`](skills/manuscript-ir-linter/references/ir-directives.md) — Markdown 内联 `<!-- ir:... -->` 指令语法

---

## Manuscript IR 0.2.0 与 Markdown 内联注解

普通 Markdown / LaTeX 无需任何注解即可直接检查；在 Markdown 中按需插入标准 HTML 注释（渲染会自动忽略），即可激活跨章节概念顺序、禁用别名、承诺与作用域检查：

```markdown
## 1. 现状与目标
<!-- ir:scope 旧版单机缓存架构 -->
<!-- ir:promise id=p-rollback text="说明回滚窗口与数据一致性保障" -->

本节引入核心约束。
<!-- ir:use cache-fence -->

## 2. 迁移执行
<!-- ir:scope 多区域双写架构 -->
<!-- ir:transition 从单机架构切换到多区域双写前，需要先说明写冲突边界。 -->

### 2.1 核心机制
<!-- ir:concept id=cache-fence term="缓存围栏" banned="旧锁机制" depends_on="lease-token" -->
<!-- ir:fulfill p-rollback -->
<!-- ir:density derivation -->
```

- JSON Schemas：[`manuscript-ir-0.2.0.schema.json`](schema/manuscript-ir-0.2.0.schema.json)（100% 兼容 [`0.1.0`](schema/manuscript-ir-0.1.0.schema.json)）、[`report-0.3.0.schema.json`](schema/report-0.3.0.schema.json)、[`semantic-logic-0.1.0.schema.json`](schema/semantic-logic-0.1.0.schema.json)。

---

## 设计原则与边界

1. **纯静态离线优先**：浏览器工作台零后端、零上传、零 API Key；本地规则引擎确定且可复现。
2. **明确区分规则基线与深度语义**：本地引擎负责毫秒级结构硬错、显式论证信号、7 角色着色与范本顺序/覆盖对齐；隐含前提与深层语义漏洞交由本地 MCP/Skill 驱动的大模型推理，再由确定性 Schema 严格校验并回到离线前端可视化。
3. **事实保守原则**：工具与 Skill 均拒绝编造 CLI 参数、API 或实验数值，所有未核验事实必须显式列在 `factual_checks_needed` / `TODO` 中交由人类作者确认。详见 [RESEARCH.md](RESEARCH.md)。

---

## 开发与验证

需要 [Bun](https://bun.sh/)（**零第三方运行时依赖**，仅 `typescript` 与 `@types/node` 为开发依赖）：

```bash
bun install

# 类型检查 + 构建（Web / CLI / MCP）+ 单元与端到端测试 + 14 组规则回归评测
bun run check

# 单独运行回归夹具评测
bun run evaluate
```

---

## License

[MIT](LICENSE)
