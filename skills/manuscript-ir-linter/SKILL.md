---
name: manuscript-ir-linter
description: Agent writing harness for author-directed drafting, blind reading and revision. Hybrid two-layer manuscript logic & structure workbench via MCP + CLI + offline HTML visualizer. Combines instant deterministic IR/prose linting with deep AI semantic logic extraction (implicit roles, unstated assumptions, argument graph edges, exemplar-to-target adaptation, and grounded paragraph rewrites) without putting API keys in the browser.
---

# Manuscript IR Linter (Hybrid Static Frontend + Deep-Logic MCP / Skill)

Use this skill whenever reviewing, auditing, adapting to an exemplar, or safely refactoring long-form writing: academic papers, book chapters (LaTeX/Markdown), technical RFCs, AI-generated proposals, or structured Manuscript IR JSON.

## Writing with the author

For a new draft or substantive revision, start with `writing_harness` (CLI `write`). Use the author's current brief, or create one from their request with `init`. Preserve their voice and language. Derive audience, question and limits from the available material. Leave unknown facts open.

If the author supplies a favorite reference, run `study` on its text alone. For each transferable move record exact evidence, why it helps the reader, a question for a different topic and a condition for skipping it. Run `distill` with the same exemplar and notes. Inspect the resulting brief before adding the target material. Do not carry over the example’s factual claims, phrasing or chapter count.

With several references, use survey and synthesize. Merge versions of the same work and separate other authors as controls. Ground the function of each move or report unknown. Treat recurrence as an option for author review.

If organization is unresolved, use propose and compare before plan. Offer genuinely different orders or groupings under the same constraints. Show what could overturn the recommendation. Keep missing evidence explicit.

For author feedback, record the actual decision and its scope with feedback. Use learn for a preview. Never infer approval from agent drafts or a general compliment. Apply only specifically authorized changes. Save the previous brief outside the repository.

1. Use `styles` for the available strategies. Default to open. For a process that branches under different conditions, consider mechanism. Styles suggest questions, never mandatory paragraph order. A custom style has name, guide and moves (id and prompt).
2. Use `plan` with the filled brief. For multiple works specify id, condition, question, observable and optionally compareWith. Test whether exchanging the evidence leaves either question unanswered. Merge where appropriate. Draft a separate copy.
3. For a prediction test, send a fresh reader only the output of `reader` on an author-approved excerpt. Preserve what the reader inferred separately from what the text states. Do not simulate independent feedback in the writer's context.
4. Use `review` with brief, draft and optionally base. Fill its template as answers. Use `check` with those same inputs and answers. Follow next. Resolve unknown evidence or narrow claims, revise the smallest affected passage, then hand off for author judgment. A style preference alone never requires a rewrite. If only editing a sentence, use the smallest relevant part of the workflow.

## Architecture: Clean Split of Responsibilities

- **Static Offline Workbench (`https://limen.codes/mil/`)**: 100% client-side, zero API keys, zero network calls. Runs instant deterministic IR checks, 7-role sentence coloring, and renders any validated `deep-logic-audit.json` produced by this skill.
- **MCP Server + Skill (This workflow)**: Runs in Claude, Codex, Cursor, or Antigravity to execute deterministic checks **and** perform deep LLM semantic logic extraction, outputting validated `deep-logic-audit.json` + standalone HTML reports + grounded paragraph rewrites.

## MCP Tools (10 Tools, 5 Resources, 5 Prompts)

| Goal | MCP Tool | Key Arguments |
| --- | --- | --- |
| Author-directed writing | `writing_harness` | `action`, inline `brief`, `draft`, optional `base`, completed `answers` for check |
| **Deep semantic step 1**: build numbered-sentence scaffold | `prepare_deep_logic_packet` | `target_file_path`/`target_content`, optional `exemplar_file_path`, `section_filter`, `optional_moves` (e.g. `["interactive_demo"]`) |
| **Deep semantic step 2**: validate & save AI audit JSON/HTML | `save_deep_logic_audit` | `audit` (`mil_deep_logic_audit` v0.1.0), optional `output_json_path`, `output_html_path` |
| Fast deterministic IR + heuristic prose lint | `lint_manuscript` | `file_path` or `content`, `profile` (`balanced` \| `logic` \| `technical` \| `off`), `layer`, `min_severity` |
| Extract fast logic blueprint from exemplar | `extract_logic_blueprint` | `file_path` or `content`, optional `section_filter` (e.g. `实践与应用`) |
| Fast exemplar vs. target structural comparison (incl. order inversions & N/A modules) | `compare_to_blueprint` | `exemplar_file_path` + `target_file_path`, optional `section_filter`, `optional_moves` |
| Compile Markdown into Manuscript IR v0.2.0 | `compile_markdown_to_ir` | `file_path` or `content`, optional `title`, `profile` |
| Downstream change-impact analysis | `analyze_impact` | `target_id`, `file_path` or `content` |
| Export offline HTML audit report | `export_audit_report` | `file_path` or `content`, optional `output_path` |
| Inspect rule catalog | `list_rules` | optional `layer`, `profile` |

Built-in MCP Prompts:
- `deep_semantic_audit` — single-document deep semantic audit → validated JSON for `limen.codes/mil/`
- `deep_adapt_to_exemplar` — exemplar→target deep rhetorical extraction & grounded rewrites → validated JSON + HTML
- `review_manuscript`, `plan_safe_edit`, `adapt_to_exemplar`

## CLI Fallback (Node.js / Bun, Zero Dependencies)

```bash
# Fast two-layer lint (Markdown / LaTeX / IR JSON)
node bin/manuscript-ir-linter.mjs --json --profile technical path/to/chapter.tex

# Fast exemplar -> target comparison (supports --no-frontend or --optional for conditional modules)
node bin/manuscript-ir-linter.mjs adapt --section 实践与应用 --no-frontend --format markdown chapter6.tex chapterX.tex

# Deep semantic workflow via CLI (for shell agents without MCP)
node bin/manuscript-ir-linter.mjs deep-packet --section 实践与应用 chapter7.tex chapter6.tex > packet.json
node bin/manuscript-ir-linter.mjs validate-deep --html deep-report.html deep-logic-audit.json

# Start stdio MCP server
node bin/manuscript-ir-linter.mjs mcp
```

## Deep Semantic Workflow (Recommended for High-Stakes Revisions)

1. **Run fast baseline + scaffold**: call `prepare_deep_logic_packet` (pass `exemplar_file_path` when adapting to an exemplar, plus `section_filter` for LaTeX sections).
2. **Reason beyond surface keywords**:
   - Classify each unit among the 7 universal roles (`motivation`, `mechanism`, `procedure`, `evidence`, `interpretation`, `comparison`, `caveat`), setting `implicit: true` when inferred from semantics rather than explicit connectives.
   - Link `supports` edges to make the argument graph explicit.
   - Surface deep `semantic_gaps` (`unstated_assumption`, `scope_shift`, `unsupported_leap`, `false_equivalence`, `missing_counterargument`, `exemplar_depth_gap`, `structural_disconnect`).
   - In `adapt` mode, write `adaptation_arc` and `paragraph_rewrites`.
3. **Never fabricate domain facts**: preserve real APIs, CLI flags, and measurements; list anything unverified inside `factual_checks_needed`.
4. Copy the packet’s top-level `binding` unchanged into the audit. Pass the current `target_content` and, for adaptation, `exemplar_content` for version checks. **Validate & hand off to the offline visualizer**: call `save_deep_logic_audit` with `output_json_path` (e.g. `deep-logic-audit.json`) and optional `output_html_path`. Tell the user they can drag-and-drop `deep-logic-audit.json` directly into `https://limen.codes/mil/` to explore the AI semantic coloring, support edges, and rewrite diffs interactively offline.

## Progressive References

- Deep Semantic Protocol & categories: [`references/deep-logic-protocol.md`](references/deep-logic-protocol.md)
- Rule codes & triage guide: [`references/rules.md`](references/rules.md)
- Manuscript IR v0.2.0 & Markdown directives: [`references/ir-directives.md`](references/ir-directives.md)
- Schemas: [`schema/semantic-logic-0.1.0.schema.json`](../../schema/semantic-logic-0.1.0.schema.json), [`schema/manuscript-ir-0.2.0.schema.json`](../../schema/manuscript-ir-0.2.0.schema.json)
