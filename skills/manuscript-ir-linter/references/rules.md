# Rule Triage Reference

## Layer 1: Deterministic Structure Rules (`layer: "structure"`)

| Priority | Rule Code | Severity | Meaning & Typical Fix |
| --- | --- | --- | --- |
| P0 | `CONCEPT_USED_BEFORE_DEFINITION` | `error` | A node references a concept earlier than `defined_at`. Move the definition earlier or add an explicit forward pointer. |
| P0 | `CONCEPT_DEPENDENCY_ORDER` | `error` | A prerequisite concept is defined after its dependent. Reorder definitions. |
| P0 | `CONCEPT_DEPENDENCY_CYCLE` | `error` | Circular `depends_on` chain. Break the cycle by separating intuition from formal definition. |
| P0 | `NODE_HIERARCHY_INVALID` / `NODE_ID_DUPLICATE` | `error` | Violates `book > chapter > section > paragraph` nesting or reuses an ID. |
| P0 | `PROMISE_FULFILLED_BEFORE_MADE` | `error` | A promise is marked fulfilled before its introducing node. |
| P1 | `BANNED_ALIAS_USED` | `warning` | Node text/title/mission uses a term in `Concept.banned_aliases`. Replace with canonical `Concept.term`. |
| P1 | `PROMISE_UNFULFILLED` | `warning` | Open promise with no `promises_fulfilled` entry. Fulfill it or narrow the promise. |
| P1 | `SCOPE_JUMP` | `warning` | `scope` changes without a `transition` note. Add an explicit transition sentence/field. |
| P1 | `CONCEPT_LOAD_HIGH` | `warning` | Too many concepts defined in one node (`> max_new_concepts_per_node`). Split definitions. |
| P1 | `ABSTRACT_STREAK` | `warning` | Too many consecutive `abstract`/`derivation` paragraphs (`> max_abstract_streak`). Insert an `example`. |
| P3 | `CONCEPT_UNUSED` | `info` | Defined concept is never referenced or depended upon. |

## Layer 2: Heuristic Prose & Argument Rules (`layer: "prose"`)

| Priority | Rule Code | Severity | Profiles | Typical Fix |
| --- | --- | --- | --- | --- |
| P1 | `PROSE_EVIDENCE_GAP` | `warning` | `balanced`, `logic`, `technical` | Attach a concrete observation, sample size, metric, citation, or explicit scope caveat. |
| P1 | `PROSE_CAUSAL_JUMP` | `warning` | `balanced`, `logic`, `technical` | Spell out the intermediate mechanism explaining why A supports B. |
| P2 | `PROSE_TOPIC_DRIFT` | `warning` | `balanced`, `logic`, `technical` | Broaden the opening topic sentence or split into two single-topic paragraphs. |
| P2 | `PROSE_REFERENCE_GAP` | `warning` | `technical` | Add a URL, markdown link, `[1]` citation key, or `\cite{...}`. |
| P2 | `PROSE_VAGUE_WORDING` | `warning` | `balanced`, `technical` | Ground intensifiers (`显著`, `significantly`, `seamlessly`) with measurable bounds. |
| P3 | `PROSE_AMBIGUOUS_PRONOUN` | `info` | `balanced`, `logic`, `technical` | Replace bare leading pronoun (`这`, `它`, `It`, `This`) with the concrete noun. |
| P3 | `PROSE_DUPLICATE_CLAIM` | `info` | `balanced`, `logic`, `technical` | Consolidate repeated claims and convert duplicates into evidence or caveats. |
| P3 | `PROSE_NUMBER_FORMAT` | `info` | `technical` | Group 4+ digit numbers (`12,000`) and attach units to both ends of ranges (`30%–50%`). |
| P3 | `PROSE_TEMPLATE_TONE` | `info` | `balanced`, `technical` | Trim stock filler transitions when they cluster; ignore isolated harmless cases. |
