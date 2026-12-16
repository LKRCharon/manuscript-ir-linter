# Research Notes & Rule Boundaries

`manuscript-ir-linter` v0.2.0 unifies two complementary offline writing-audit approaches:

1. **Manuscript IR (Macro Structural Auditing)**: Deterministic graph and tree verification over explicit document metadata (`book > chapter > section > paragraph`, concepts, prerequisites, banned aliases, promises, scope transitions, abstract/concrete density, and change impact).
2. **LogicLint (Micro Prose & Argument Prompting)**: Explainable heuristic rules originally developed in [`LKRCharon/logiclint`](https://github.com/LKRCharon/logiclint) that turn paragraph-level writing guidance into clickable, inspectable review prompts.

Neither layer calls an LLM, uploads manuscript text, detects AI authorship, or proves logical validity.

## Source Inspiration & Boundaries (Prose Layer)

| Source | Useful idea | Implementation in `src/prose.ts` | Boundary |
| --- | --- | --- | --- |
| [Ruanyifeng's Chinese technical writing guide](https://github.com/ruanyf/document-style-guide) | Keep paragraphs focused; make large numbers, ranges, and references easy to inspect | Paragraph drift, large-number grouping, range-unit checks, traceable-reference prompts (`technical` profile) | Spots surface textual signals only; does not judge citation authority or semantic coherence. |
| [Google Technical Writing One: Paragraphs](https://developers.google.com/tech-writing/one/paragraphs) | Lead with a topic sentence and keep one main topic per paragraph | Compares sentence token overlap against the opening sentence (`PROSE_TOPIC_DRIFT`) | Lightweight Chinese bigrams + English tokens; intended as a review prompt, not linguistic parsing. |
| [Humanizer](https://github.com/blader/humanizer) | Catalog recurring wording patterns and explain why an author may want to ground them | Medium/low-severity signals for vague intensifiers and stock transitions (`PROSE_VAGUE_WORDING`, `PROSE_TEMPLATE_TONE`) | Not an AI detector and never rewrites text to evade detection. Single signals are low-severity hints. |
| [Agent Skills specification](https://github.com/agentskills/agentskills) | Concise `SKILL.md` with progressive instructions and machine-readable CLI contracts | `skills/manuscript-ir-linter/SKILL.md` + `schema/report-0.2.0.schema.json` + zero-dependency CLI | Designed for conservative human-in-the-loop review; never mutates input files. |

## Design Decisions

### Separate Deterministic Structure Errors from Heuristic Prose Prompts
Every `Finding` carries a `layer` (`"structure"` or `"prose"`). Structural errors (cycles, undefined concepts, use-before-definition, invalid hierarchy) map to `error`. Heuristic prose issues map to `warning` or `info` and carry `confidence`, `spans`, `suggestion`, `why`, and `source` so reviewers can verify or dismiss them immediately.

### Progressive Authoring via Markdown-to-IR Compilation
Creating full IR JSON by hand is high-friction for early drafts. `src/markdown.ts` lowers the barrier by compiling plain Markdown into a valid IR 0.2.0 tree automatically, while letting authors progressively add optional HTML comment directives (`<!-- ir:concept ... -->`, `<!-- ir:promise ... -->`, `<!-- ir:scope ... -->`) as a manuscript matures.

### Deterministic Regression Evaluation
Run the regression fixture suite via:

```bash
bun run evaluate
bun run evaluate -- --json
```

Each case in `fixtures/logic-cases.json` defines expected and forbidden issue kinds under a specific profile. A passing run verifies deterministic rule behavior and guards against regressions — it is **not** a calibrated precision/recall benchmark or an independent editorial study.

## Known Limitations

- Prose heuristics rely on curated Chinese/English phrase lists and lightweight token overlap rather than syntactic parsing or domain reasoning.
- Presence of a number or evidence keyword does not prove that the evidence genuinely supports the claim; valid qualitative reasoning can also lack trigger words.
- The numeric `prose.score` is a UI summary derived from weighted issue penalties and should not be treated as a calibrated quality grade across versions.
- Structural IR checks validate explicitly encoded relationships (`defined_at`, `depends_on`, `promises_made`, `scope`) rather than inferring implicit semantics from arbitrary prose.
