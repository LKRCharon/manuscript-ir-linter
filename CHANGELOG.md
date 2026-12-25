# Changelog

## 0.7.4 - 2026-12-26

### 语义审查与独立评测

- #23、#26 支持按原句核对审阅意见，比较两位审阅者的分歧，并导出修改清单。程序核对引文位置，论证是否成立仍需复核。
- #24、#25 固定八篇外部绪论的来源，分别对照两份独立标注，报告候选位置命中情况。原文需自行选择下载。
- #27、#28 支持按配对统计读者表现和评分分歧，导出不带规则提示和答案的编号段落。

新增功能由仓库内的离线脚本提供。现有 CLI 接口不变。请把稿件、答卷及分组记录放在仓库外。

### Semantic review and independent evaluation

Verify quoted passages against a manuscript, compare reviews, and audit paired reader scores. The optional corpus benchmark tracks passage retrieval against two sets of annotations. Neither matching quotes nor matching annotations proves a claim.

## 0.7.3 - 2026-12-26

### 学术写作与读者复核

- #15、#16 增加研究必要性质疑与跨章过渡候选，保留对应原句，便于核查。
- #17、#18 增加匿名分卷、离线 HTML 问卷、匿名评分与锁分后揭盲。
- #19、#20 区分方法复述与实验线索，按原句位置对照规则更新后新增或丢失的候选。

这些能力以本地脚本提供。请把论文、答卷和分配表保存在仓库外。候选命中需要作者核对，不能代替读者反馈。

### Academic review and publishing

- Review specific objections and find possible links between chapters.
- Prepare offline reading forms, mask responses for grading and reveal paired results after scores are locked.
- Inspect evidence signals and track changes in retrieved source passages.
- Automate GitHub tags and release notes for merged version PRs. See [the publishing guide](https://github.com/LKRCharon/manuscript-ir-linter/blob/v0.7.3/docs/release.md).

## 0.7.2 - 2026-12-25

- #6, #7 保留 Markdown 章节名，增加绪论问题与过渡的人工复核。Preserve chapter labels and review annotated introductions.
- #8 增加 CLI、Web、MCP 学术模式。Academic reports omit heuristic scores. Consumers should accept null. Other profiles normalize prose deductions by paragraph count.
- #9, #13 对照改稿时核对限定词、结论方向、数字和引文标记。Compare scope, polarity, numeric claims and citations across revisions.
- #10–#12 新增离线脚本，辅助定位绪论策略、章节依赖和主张依据。Offline scripts surface candidates for human review. Evidence support and chapter order require judgment.

保留旧稿以便检查引文丢失。升级后请用相同模式重新生成对比基线。Keep old text for citation checks and refresh baselines with matching profiles.

## 0.7.1 - 2026-12-25

MIL 0.7.1 improves thesis review and PDF imports. / 本版改进了学位论文导入和跨章复核。

- #1 保留中英文列表及中文摘要分项的独立位置。List items now keep their own locations.
- #2 支持连续与组合数字引文。Recognize grouped numeric citations.
- #3 新增可选本地 PDF 书签导入脚本及学位论文工作流。Optional local PDF outline importer and thesis workflow.
- #4 新增同一稿件内的指标短语回查脚本。Review repeated metric phrases across sections.

列表分块可能改变节点编号，建议重建旧快照。数字差异需要人工复核。Rebuild snapshots after segmentation changes. Metric differences require review.

## 0.6.0 - 2026-12-18

### 中文

MIL 是面向 Markdown、LaTeX 和 Manuscript IR 的离线文稿检查工具。v0.6.0 让作者看清哪些检查已经执行、哪些结论仍需核实。

- 结构检查和论证信号分开展示。常规检查会将证据一致性和语义审查标为 `UNKNOWN`。本版尚未自动检测数值矛盾。
- 范本评分只计算适用维度。没有可比较的模块、代码块或交叉引用时显示 `N/A`。
- 句子未命中角色规则时保留为“未识别”。悬停可查看规则来源和匹配线索。
- 深度审查包记录目标稿与可选范本的 SHA-256。原文变化显示 `STALE`，缺少绑定或输入显示 `UNVERIFIED`。哈希匹配仅说明输入版本一致。
- CLI、帮助和 MCP 统一读取包版本。可用 `--version` 检查安装版本。

**升级提示**　统一报告升级为 0.3.0，新增 `checks`，保留旧的 `prose.score` 和 `summary.prose_score` 供迁移。范本消费者需处理 `alignment_score: null` 和启发式角色 `unknown`。旧版深度报告仍可打开。

### English

MIL checks Markdown, LaTeX and Manuscript IR offline. This release makes the scope of each check visible and ties deep audits to the drafts they reviewed.

- Structural checks and argument signals appear separately. Standard lint reports evidence consistency and semantic review as `UNKNOWN`. Automatic numerical contradiction detection remains out of scope.
- Alignment uses only applicable dimensions. When no moves, code blocks or cross-references apply, the result is `N/A`.
- Sentences without a matching rule remain unclassified. Hover over a sentence to inspect the rule source and cue.
- Deep review packets carry SHA-256 hashes of the target and optional exemplar. Changed inputs show `STALE`. Missing bindings or inputs show `UNVERIFIED`. A match confirms input identity only.
- CLI output, help and MCP share one package version. Run `--version` to check your installation.

**Migration** · Unified reports now use schema 0.3.0 with a new `checks` field. Legacy `prose.score` and `summary.prose_score` remain available. Handle nullable `alignment_score` and the `unknown` heuristic role. Older deep audits remain readable.

## 0.5.1 - 2026-12-16

### Structural Order Inversion Detection & Conditional Module Adaptation
- Added **Order Inversion Detection** (`order_inversions` + `P0`/`P1` `order` revision actions) to `compareToBlueprint` (`src/blueprint.ts`): catches structural ordering bugs such as placing interactive/frontend demos before CLI/Python SDK invocation or skipping setup before walkthroughs.
- Fixed `dual_entry` overview sentences prematurely triggering `interactive_demo` in exemplar flow extraction.
- Added **Conditional / Optional Module Adaptation** (`optionalMoves` / `not_applicable` status): mark chapters without a web frontend, batch evaluation, or calibration as N/A so they are excluded from missing penalties and revision prompts.
  - CLI: `--no-frontend` and `--optional <move1,move2>` for `adapt` and `deep-packet`.
  - MCP: `optional_moves` parameter on `compare_to_blueprint` and `prepare_deep_logic_packet`.
  - Web UI: interactive `无前端演示` / `无批量评测` / `无阈值校准` toggle chips and inline N/A switches in the alignment matrix.

## 0.5.0 - 2026-12-16

### Hybrid Static Frontend + Deep Semantic Logic MCP/Skill Protocol
- Designed and implemented the **Deep Semantic Logic Protocol** (`src/semantic.ts`, `schema/semantic-logic-0.1.0.schema.json`, `kind: "mil_deep_logic_audit"`):
  - **MCP Server upgraded to 9 Tools · 5 Resources · 5 Prompts**: added `prepare_deep_logic_packet` (numbered-sentence scaffold + heuristic baseline) and `save_deep_logic_audit` (strict schema validation + verified stats + JSON/HTML export), resource `manuscript-ir://schema/semantic-logic-0.1.0`, and prompts `deep_semantic_audit` & `deep_adapt_to_exemplar`.
  - **CLI**: added `deep-packet` and `validate-deep [--html out.html]` subcommands.
  - **Agent Skill**: upgraded `skills/manuscript-ir-linter/SKILL.md` and added `references/deep-logic-protocol.md`.
- Added **100% Static Offline AI Deep-Logic JSON Renderer** to the browser workbench (`范本适配 → AI 深度逻辑`, plus global drag-and-drop auto-detection of `deep-logic-audit.json` and built-in TrustLLM Ch.6 → Ch.7 deep audit showcase) — zero browser API keys, zero network calls.

## 0.4.1 - 2026-12-16

### Sentence-Level 7-Role Universal Discourse Coloring & Logic Chain Closure
- Added universal sentence-level discourse classifier (`src/discourse.ts`) covering 7 rhetorical roles (`motivation`, `mechanism`, `procedure`, `evidence`, `interpretation`, `comparison`, `caveat`) plus logic-chain closure metrics (`code_to_evidence_rate`, `evidence_to_interpretation_rate`, `grounding_ratio`).
- Upgraded `splitSentences` (`src/prose.ts`) to preserve URLs, filenames (`validation_risks.jsonl`), and inline Chinese quotes (`「...。」`) without spurious breaks.
- Upgraded both **「范本适配」** and **「校样」** (`错误批注 | 逻辑着色`) with 7-role stacked DNA bars, clickable sentence-level cross-column spotlighting, and an inline `句级标签` toggle.

## 0.3.0 - 2026-12-16

### LaTeX Support, Exemplar-to-Target Adaptation & Editorial Redesign
- Added native **LaTeX parser & `\section` extractor** (`src/latex.ts`) and **Exemplar Logic Blueprint & Adaptation engine** (`src/blueprint.ts`) with CLI `blueprint` / `adapt` and MCP `extract_logic_blueprint` / `compare_to_blueprint` / `adapt_to_exemplar`.
- Redesigned the offline browser workbench with an archival editorial aesthetic (warm paper, serif prose, hairlines, light/dark theme synced via `localStorage['site-theme']`), pure Chinese/English switching (default Chinese), TrustLLM watermarking examples, and static deployment script (`scripts/deploy-limen.sh` → `https://limen.codes/mil/`).
- Fixed real-world technical false positives in `src/prose.ts` (model version ranges like `Qwen2.5-7B`, port numbers `:8000`, statistical terms like `显著性阈值`, and `其中，`).

## 0.2.0 - 2026-12-15

### Unified Two-Layer Engine (Absorbed `logiclint` v0.4)
- Merged `logiclint`'s micro-level prose & argument engine (`src/prose.ts`) into `manuscript-ir-linter`, combining deterministic Macro IR structural auditing (`layer: "structure"`) with bilingual Chinese/English heuristic prose checks (`layer: "prose"`).
- Added built-in **Markdown → Manuscript IR compiler** (`src/markdown.ts`) supporting plain Markdown/AI drafts and optional inline IR comment directives (`<!-- ir:concept ... -->`, `<!-- ir:promise ... -->`, `<!-- ir:scope ... -->`, etc.).
- Upgraded Manuscript IR schema to **0.2.0** (`schema/manuscript-ir-0.2.0.schema.json`, 100% compatible with `0.1.0`), added `BANNED_ALIAS_USED` and `CONCEPT_UNUSED`, zero-dependency stdio MCP Server, CLI, Agent Skill, and regression evaluation suite.

## 0.1.0 - 2026-11-30

- Offline HTML + TypeScript review panel for manuscript IR JSON.
- Logic tree, concept-order, promise, scope, and density diagnostics.
- Impact propagation through sibling links and concept dependencies.
- Standalone HTML report export, sample IR, and engine tests.
