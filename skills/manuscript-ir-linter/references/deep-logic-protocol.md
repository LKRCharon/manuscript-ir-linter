# Deep Semantic Logic Protocol (`mil_deep_logic_audit` v0.1.0)

This protocol bridges **AI deep semantic reasoning** (performed by Claude, Codex, Cursor, or Antigravity via MCP/Skill) with the **100% static offline MIL workbench** (`https://limen.codes/mil/`).

No API keys ever touch the browser. The AI runs locally via MCP/CLI, validates its structured semantic output against `schema/semantic-logic-0.1.0.schema.json`, and writes a portable `deep-logic-audit.json` (plus optional standalone HTML) that renders immediately in the browser via drag-and-drop or **「导入 AI JSON」**.

## Two-Step Agent Loop

1. **Scaffold (`prepare_deep_logic_packet` / `cli deep-packet`)**
   - Splits the target (and optional exemplar) into clean, numbered sentences (`T1..Tm`, `E1..En`) while preserving URLs, filenames, and quoted prompts.
   - Supplies the local deterministic/heuristic baseline (`target_discourse`, `exemplar_discourse`, `alignment_score`, `missing_moves`).
2. **Reason & Validate (`save_deep_logic_audit` / `cli validate-deep`)**
   - Judge every key sentence's true **semantic role** among the 7 universal roles:
     - `motivation` (动机与目标)
     - `mechanism` (定义与机制)
     - `procedure` (步骤与操作)
     - `evidence` (例证与实测)
     - `interpretation` (解读与推演)
     - `comparison` (对比与权衡)
     - `caveat` (边界与局限)
   - Set `"implicit": true` when the role is inferred from meaning rather than surface connectives.
   - Add `"supports": ["T1"]` edges to connect evidence, interpretation, and procedure units to the claims they justify.
   - Surface **deep semantic gaps** that regex heuristics cannot detect:
     - `unstated_assumption` — hidden premise required for the argument to hold
     - `scope_shift` — subtle shift in threat model, dataset, or domain scope
     - `unsupported_leap` — implicit jump from premise/code to conclusion without evidence
     - `false_equivalence` — apples-to-oranges comparison
     - `missing_counterargument` — omitted failure mode or baseline trade-off
     - `exemplar_depth_gap` — surface move exists, but argument depth trails the exemplar
     - `structural_disconnect` — abrupt transition across paragraphs/sections
   - When adapting to an exemplar, include `adaptation_arc` and `paragraph_rewrites`.
   - **Factual Integrity Rule**: NEVER fabricate CLI flags, API names, or experimental numbers. Put every unverified detail into `factual_checks_needed`.
