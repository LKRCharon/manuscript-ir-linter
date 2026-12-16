# Changelog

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
