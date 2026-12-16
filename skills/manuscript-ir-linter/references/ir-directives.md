# Manuscript IR v0.2.0 & Markdown Inline Directives

## 1. Progressive Authoring in Markdown

You do not need to write raw JSON to use macro structural checks. Insert standard HTML comments directly inside Markdown; `compile_markdown_to_ir` / `markdownToIR` parses them and strips them before prose analysis:

```markdown
# Document Title

## 1. Foundations
<!-- ir:scope Scoring-stage red-green watermarking -->
<!-- ir:promise id=p-compare text="Compare both attack stages" -->
<!-- ir:mission Define the threat model and notation -->

<!-- ir:concept id=theft-attack term="Theft attack" banned="model copying" -->
A theft attack estimates token partitions from query logs.

## 2. Defense
<!-- ir:scope Auxiliary erasure -->
<!-- ir:transition Shifting from scoring-stage threats to auxiliary erasure. -->

### 2.1 Mechanism
<!-- ir:concept id=erasure term="Auxiliary erasure" depends_on="theft-attack" -->
<!-- ir:use theft-attack -->
<!-- ir:fulfill p-compare -->
<!-- ir:density example -->
In a 500-prompt experiment, z-score dropped from 6.2 to 2.1.
```

### Supported Directives

| Directive | Target | Example |
| --- | --- | --- |
| `<!-- ir:concept id=... term="..." depends_on="a,b" banned="x,y" -->` | Registers a concept `defined_at` the next node | `<!-- ir:concept id=fence term="缓存围栏" banned="旧锁" -->` |
| `<!-- ir:use id1, id2 -->` | Appends to `concepts_used` | `<!-- ir:use fence, lease -->` |
| `<!-- ir:promise id=... text="..." -->` | Adds to `promises_made` | `<!-- ir:promise id=p1 text="Explain rollback" -->` |
| `<!-- ir:fulfill id1, id2 -->` | Appends to `promises_fulfilled` | `<!-- ir:fulfill p1 -->` |
| `<!-- ir:scope ... -->` | Sets node `scope` | `<!-- ir:scope Multi-region write path -->` |
| `<!-- ir:transition ... -->` | Sets node `transition` | `<!-- ir:transition Now we relax assumption A -->` |
| `<!-- ir:density ... -->` | Sets `density_type` (`abstract`\|`derivation`\|`example`\|`summary`\|`transition`) | `<!-- ir:density derivation -->` |
| `<!-- ir:mission ... -->` | Sets node `mission` | `<!-- ir:mission Bound attacker query budget -->` |

## 2. Heading-to-Hierarchy Mapping

- Single leading `# H1` → `book.title`; `## H2` → `chapter`; `### H3+` → `section`.
- Multiple `# H1` headings → each `# H1` becomes a `chapter`; `## H2+` becomes a `section`.
- Plain text with no headings → wrapped cleanly in a default `chapter` + `section` so all views and rules work without noise.
