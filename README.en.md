<div align="center">

# Manuscript IR Linter (MIL)

[中文](README.md) | **English**

### A writing harness for agents

**Live Static Workbench: [https://limen.codes/mil/](https://limen.codes/mil/)** *(100% client-side, zero uploads, zero browser API keys)*

Unifies [LogicLint](https://github.com/LKRCharon/logiclint)'s micro prose argument checks with Manuscript IR's macro structural auditing for **Markdown, LaTeX, and IR JSON** — built on a **Hybrid Static Frontend + Deep-Logic MCP / CLI / Skill** architecture.

</div>

## Write with an author-selected strategy

Start with `node bin/manuscript-ir-linter.mjs write init` or the MCP tool `writing_harness`. Fill in the audience, question and limits. Run `write plan brief.json` before drafting. Review against the original text and let a second reader predict the next questions from an excerpt alone. Story preferences remain optional. Use `write study` and `write distill` to derive a reusable brief from a favorite example. See the [writing guide](docs/writing.md) for the protocol and examples.

Compare [several sources](docs/writing-corpus.md) before adopting a recurring move.

[Compare competing outlines](docs/story-options.md) under common constraints.

[Update preferences](docs/author-feedback.md) from author decisions with explicit review.

## v0.7.3 · Thesis review and blinded reading

Local scripts cover [reader objections](docs/necessity.md), [implicit chapter links](docs/implicit-links.md), [evidence signals](docs/evidence-strength.md) and [anchor regression](docs/anchor-regression.md). Use the [blinded review protocol](docs/blind-review.md) and [offline forms](docs/reader-form.md) to collect reader responses. Keep private materials outside the repository.

[Release process](docs/release.md) · [Changelog](CHANGELOG.md)

## v0.7.0 · 文稿逻辑回归 / Manuscript Regression Testing

中文：新增本地快照与差异检查。运行 `mil snapshot` 保存基线，修改后运行 `mil check --only-new manuscript.md`，或用 `mil diff --base old.md --head new.md` 比较两个文件。当前确定性规则覆盖重复数值声明、概念定义删除、显式证据依赖断裂、章节承诺删除和适用范围条件删除。证据充分性与语义作用域扩大仍列为后续待核查项。

English: v0.7 adds local snapshots and revision checks. Run `mil snapshot manuscript.md`, then `mil check --only-new manuscript.md`, or compare two files with `mil diff --base old.md --head new.md`. Deterministic checks currently cover repeated numeric claims, removed concept definitions, broken declared dependencies, removed commitments, and removed scope conditions. Evidence sufficiency and semantic scope expansion remain review items.

## v0.6.0 · Reading the results

Standard lint reports structural errors and argument signals separately. A structural pass means no structural errors were found. Evidence consistency and semantic review remain `UNKNOWN` even if the text contains numbers and a conclusion. Inapplicable alignment returns `null` (N/A). Sentences without a matching rule use `unknown`.

Unified report 0.3.0 adds `checks` and retains legacy scores for compatibility. Copy the packet’s `binding` unchanged into the deep audit. Compare the exact inputs, including line endings, with the command below. Omit the exemplar for a single draft. The result is `MATCH`, `STALE` for changed text, or `UNVERIFIED` for missing inputs or bindings.

```sh
node bin/manuscript-ir-linter.mjs validate-deep audit.json target.md exemplar.md
```

---

## Key Capabilities

- **Two-Layer Logic Unit Testing (Macro IR + Micro LogicLint)**: catches cross-section structural defects (use-before-definition, dependency cycles, banned aliases, unfulfilled promises, scope jumps, abstract streaks, downstream impact) alongside paragraph argument gaps (evidence gaps, causal jumps, topic drift, vague wording, citation & number formatting).
- **Sentence-Level 7-Role Universal Discourse Coloring**: classifies every sentence into **Motivation & Goal / Definition & Mechanism / Procedure & Code / Example & Evidence / Interpretation & Bridge / Comparison & Trade-off / Caveat & Boundary**, visualizing stacked Discourse DNA bars and logic-chain closure KPIs (`Code→Output`, `Evid→Interp`, `Grounding`) with cross-column spotlighting.
- **Exemplar Logic Extraction → Target Adaptation**: extract the rhetorical & pedagogical blueprint from any reference chapter (`.tex` with `--section` filtering, `.md`, or IR `.json`) and compare your draft against it — featuring **Order Inversion Detection** (e.g., flagging interactive demos placed ahead of CLI/SDK walkthroughs) and **Conditional Module Adaptation** (`--no-frontend` / `--optional` so chapters without a web UI aren't penalized).
- **Hybrid Deep Semantic Protocol (Zero Browser API Keys)**: keep the browser workbench 100% static and private while letting Claude, Codex, Cursor, or Antigravity run deep semantic logic extraction via our **MCP Server / CLI / Skill** (implicit roles, unstated assumptions, scope shifts, support edges, and grounded paragraph rewrites), then drag the validated `deep-logic-audit.json` straight into the browser to inspect interactively offline.

---

## Hybrid Architecture: One Engine, Four Interfaces

```mermaid
flowchart LR
    IN["Markdown / LaTeX (.tex)<br/>Manuscript IR JSON"] --> ENG["Zero-Dependency Core Engine<br/>IR Structure · LogicLint Prose · 7-Role Discourse · Exemplar Adapter"]
    ENG --> WEB["Static Offline Workbench<br/>limen.codes/mil/ · index.html<br/>Instant Checks · Coloring · AI JSON Viewer"]
    ENG --> MCP["Stdio MCP Server<br/>10 Tools · 5 Resources · 5 Prompts"]
    ENG --> CLI["Zero-Dependency CLI<br/>lint · blueprint · adapt · deep-packet · validate-deep"]
    MCP -. Deep Semantic Protocol .-> SKILL["Agent Skill<br/>SKILL.md + deep-logic-protocol.md"]
    CLI -. Deep Semantic Protocol .-> SKILL
    SKILL -- "Validated deep-logic-audit.json" --> WEB
```

| Interface | Audience | Entrypoint | Best For |
| --- | --- | --- | --- |
| **Static Offline Workbench** | Human writers & editors | [limen.codes/mil/](https://limen.codes/mil/) or local [`index.html`](index.html) | Instant proofreader galley, 7-role sentence coloring, side-by-side exemplar adaptation, conditional module toggles, offline `deep-logic-audit.json` viewer |
| **MCP Server (stdio)** | Claude Desktop, Cursor, Codex, Antigravity | `node bin/manuscript-ir-linter-mcp.mjs` (or `manuscript-ir-linter mcp`) | 10 Tools, 5 Resources, and 5 Prompts driving both deterministic linting and deep semantic logic extraction/rewriting |
| **Zero-Dependency CLI** | Developers, CI, shell agents | `node bin/manuscript-ir-linter.mjs` (or `bun run lint`) | `lint`, `blueprint`, `adapt` (`--no-frontend` / `--optional`), `deep-packet`, `validate-deep`, `rules`, `mcp` |
| **Agent Skill** | Agent Skills-compatible agents | [`skills/manuscript-ir-linter/SKILL.md`](skills/manuscript-ir-linter/SKILL.md) | Guides conservative review and grounded rewriting: triage hard errors first, run impact analysis, never fabricate APIs or numbers |

---

## Quick Start

### 1. For Humans: Pure Static Offline Workbench

Visit **[https://limen.codes/mil/](https://limen.codes/mil/)** or open [`index.html`](index.html) directly in your browser:

- **Paste or Drag-and-Drop**: supports `.md`, `.tex`, `.txt`, Manuscript IR `.json`, and AI-produced `deep-logic-audit.json` (auto-detected and opened directly in the offline **AI Deep Logic** view).
- **Six Focused Views**: **Diagnostics**, **Proof** (`Proof Marks` / `Logic Coloring` toggle), **Adapt** (`Local Fast Check` with conditional module toggles & order-inversion alerts + `AI Deep Logic` offline JSON renderer), **Concepts**, **Density**, and **Impact**.
- **Bilingual & Theme-Synced**: pure Chinese (default) / English toggle, light/dark archival themes, standalone HTML & JSON exports.

---

### 2. For AI Agents: Zero-Dependency Stdio MCP Server

Pre-built single-file executable at [`bin/manuscript-ir-linter-mcp.mjs`](bin/manuscript-ir-linter-mcp.mjs) (see [`docs/mcp-config.example.json`](docs/mcp-config.example.json)):

```json
{
  "mcpServers": {
    "manuscript-ir-linter": {
      "command": "node",
      "args": [
        "/absolute/path/to/manuscript-ir-linter/bin/manuscript-ir-linter-mcp.mjs"
      ]
    }
  }
}
```

- **10 Tools**: `writing_harness`, `prepare_deep_logic_packet`, `save_deep_logic_audit`, `extract_logic_blueprint`, `compare_to_blueprint`, `lint_manuscript`, `compile_markdown_to_ir`, `analyze_impact`, `export_audit_report`, `list_rules`.
- **5 Resources**: `ir-0.2.0`, `report-0.3.0`, `semantic-logic-0.1.0`, `rules/catalog`, `guide/workflow`.
- **5 Prompts**: `deep_semantic_audit`, `deep_adapt_to_exemplar`, `review_manuscript`, `plan_safe_edit`, `adapt_to_exemplar`.

---

### 3. For Scripts, CI & Shell Agents: Zero-Dependency CLI

Runs on Node.js or Bun and never mutates input files:

```bash
# 1. Two-layer lint on Markdown, LaTeX, or IR JSON
node bin/manuscript-ir-linter.mjs --profile technical chapter7.tex
node bin/manuscript-ir-linter.mjs --json --layer structure --fail-on error examples/demo.json

# 2. Extract exemplar blueprint & compare draft (with LaTeX section slicing & --no-frontend)
node bin/manuscript-ir-linter.mjs blueprint --section 实践与应用 chapter6.tex
node bin/manuscript-ir-linter.mjs adapt --section 实践与应用 --no-frontend --format markdown chapter6.tex chapter7.tex

# 3. Deep semantic logic protocol (for shell agents without MCP)
node bin/manuscript-ir-linter.mjs deep-packet --section 实践与应用 chapter7.tex chapter6.tex > packet.json
node bin/manuscript-ir-linter.mjs validate-deep --html deep-report.html deep-logic-audit.json

# 4. Impact analysis / compile IR / export standalone HTML / start stdio MCP
node bin/manuscript-ir-linter.mjs --impact theft-attack examples/demo.json
node bin/manuscript-ir-linter.mjs --emit-ir draft.md > manuscript.ir.json
node bin/manuscript-ir-linter.mjs --html audit-report.html examples/demo.json
node bin/manuscript-ir-linter.mjs mcp
```

**Prose Profiles (`--profile`)**: `balanced` *(default)* · `logic` · `technical` · `off` *(deterministic IR structure only)*.

---

### 4. Agent Skill

Symlink or copy [`skills/manuscript-ir-linter/`](skills/manuscript-ir-linter/) into your agent's skills directory:

```bash
ln -s /absolute/path/to/manuscript-ir-linter/skills/manuscript-ir-linter ~/.agents/skills/manuscript-ir-linter
```

Includes progressive references: [`SKILL.md`](skills/manuscript-ir-linter/SKILL.md), [`references/deep-logic-protocol.md`](skills/manuscript-ir-linter/references/deep-logic-protocol.md), [`references/rules.md`](skills/manuscript-ir-linter/references/rules.md), and [`references/ir-directives.md`](skills/manuscript-ir-linter/references/ir-directives.md).

---

## Manuscript IR 0.2.0 & Optional Markdown Directives

Plain Markdown and LaTeX work out of the box; insert optional standard HTML comment directives in Markdown (stripped cleanly before prose linting) to activate cross-section concept ordering, banned aliases, promises, and scope checks:

```markdown
## 1. Context & Goal
<!-- ir:scope Single-node legacy cache -->
<!-- ir:promise id=p-rollback text="Document rollback window and consistency guarantee" -->

This section outlines the core constraint.
<!-- ir:use cache-fence -->

## 2. Migration Plan
<!-- ir:scope Multi-region dual-write architecture -->
<!-- ir:transition Before switching regions, we define write-conflict bounds. -->

### 2.1 Core Mechanism
<!-- ir:concept id=cache-fence term="Cache fence" banned="legacy lock" depends_on="lease-token" -->
<!-- ir:fulfill p-rollback -->
<!-- ir:density derivation -->
```

- JSON Schemas: [`manuscript-ir-0.2.0.schema.json`](schema/manuscript-ir-0.2.0.schema.json) (100% compatible with [`0.1.0`](schema/manuscript-ir-0.1.0.schema.json)), [`report-0.3.0.schema.json`](schema/report-0.3.0.schema.json), and [`semantic-logic-0.1.0.schema.json`](schema/semantic-logic-0.1.0.schema.json).

---

## Design Principles & Boundaries

1. **Offline & Static First**: the web workbench has zero backend, zero uploads, and zero browser API keys; local checks are deterministic and reproducible.
2. **Clear Split Between Fast Rules and Deep Semantics**: local heuristics handle instant structural errors, explicit argument cues, 7-role coloring, and exemplar order/coverage parity; deep semantic flaws (unstated assumptions, subtle leaps) are delegated to your LLM via MCP/Skill, strictly validated against JSON Schema, and visualized offline in the browser.
3. **Factual Integrity**: never fabricates CLI flags, APIs, or experimental numbers — unverified claims are isolated under `factual_checks_needed` / explicit `TODO`s for human review. See [RESEARCH.md](RESEARCH.md).

---

## Development & Verification

Requires [Bun](https://bun.sh/). **Zero third-party runtime dependencies** (`typescript` and `@types/node` are devDependencies only).

```bash
bun install

# Typecheck + build (Web / CLI / MCP) + 26 unit & e2e tests + 14 regression fixtures
bun run check

# Run the prose rule regression suite directly
bun run evaluate
```

---

## License

[MIT](LICENSE)
