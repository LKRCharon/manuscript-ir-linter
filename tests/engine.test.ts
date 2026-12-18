import { describe, expect, test } from "bun:test";
import {
  analyzeInput,
  analyzeManuscript,
  analyzeProse,
  createAuditReport,
  createUnifiedReport,
  findImpact,
  markdownToIR,
  type ManuscriptIR,
} from "../src/index";
import demo from "../examples/demo.json";
import trustllmZh from "../examples/vllm-pagedattention-zh.json";
import trustllmEn from "../examples/vllm-pagedattention-en.json";
import fixtures from "../fixtures/logic-cases.json";
import { localizeFinding, localizeImpactReason } from "../src/i18n";

const p = (id: string, fields = {}) => ({
  id,
  kind: "paragraph",
  title: id,
  mission: "Explain " + id,
  ...fields,
});
const s = (id: string, children: unknown[], fields = {}) => ({
  id,
  kind: "section",
  title: id,
  mission: "Cover " + id,
  children,
  ...fields,
});
const book = (
  children: unknown[],
  concepts: unknown[] = [],
  version = "0.1.0",
): ManuscriptIR =>
  ({
    ir_version: version,
    document: {
      id: "book",
      kind: "book",
      title: "Test",
      mission: "Test engine",
      children: [
        {
          id: "chapter",
          kind: "chapter",
          title: "Chapter",
          mission: "Test chapter",
          children,
        },
      ],
    },
    concepts: concepts as ManuscriptIR["concepts"],
  }) as ManuscriptIR;

describe("macro IR analysis", () => {
  test("stays 100% compatible with IR 0.1.0", () => {
    const r = analyzeManuscript(
      book(
        [s("s1", [p("p1", { concepts_used: ["c"] })]), s("s2", [p("p2")])],
        [{ id: "c", term: "C", defined_at: "p2" }],
        "0.1.0",
      ),
    );
    expect(r.findings.some((x) => x.code === "IR_VERSION_UNSUPPORTED")).toBe(
      false,
    );
    expect(
      r.findings.some(
        (x) =>
          x.code === "CONCEPT_USED_BEFORE_DEFINITION" &&
          x.node_id === "p1" &&
          x.layer === "structure",
      ),
    ).toBe(true);
  });

  test("tracks unfulfilled promises and scope crossings", () => {
    const r = analyzeManuscript(
      book([
        s("s1", [p("p1")], {
          promises_made: [{ id: "promise", text: "Return to the assumption" }],
        }),
        s("s2", [p("p2", { promises_fulfilled: ["promise"] })]),
        s("s3", [p("p3")], {
          promises_made: [{ id: "open", text: "Explain later" }],
        }),
      ]),
    );
    const codes = r.findings.map((x) => x.code);
    expect(codes).toContain("PROMISE_CROSSES_SCOPE");
    expect(codes).toContain("PROMISE_UNFULFILLED");
  });

  test("warns on density streak and missing scope transition", () => {
    const r = analyzeManuscript(
      book([
        s("s1", [
          p("p1", { density_type: "abstract", scope: "A" }),
          p("p2", { density_type: "derivation", scope: "B" }),
          p("p3", { density_type: "abstract", scope: "B" }),
        ]),
      ]),
    );
    const c = r.findings.map((x) => x.code);
    expect(c).toContain("ABSTRACT_STREAK");
    expect(c).toContain("SCOPE_JUMP");
  });

  test("enforces banned_aliases against node text and detects unused concepts", () => {
    const r = analyzeManuscript(
      book(
        [
          s("s1", [
            p("p1", {
              concepts_used: ["theft"],
              text: "Naive model copying ignores token-level scoring.",
            }),
          ]),
        ],
        [
          {
            id: "theft",
            term: "Theft attack",
            banned_aliases: ["model copying"],
            defined_at: "p1",
          },
          {
            id: "orphan",
            term: "Orphan concept",
            defined_at: "p1",
          },
        ],
        "0.2.0",
      ),
    );
    const banned = r.findings.find((f) => f.code === "BANNED_ALIAS_USED");
    expect(banned).toBeDefined();
    expect(banned?.node_id).toBe("p1");
    expect(banned?.spans?.[0]?.text).toBe("model copying");
    expect(r.findings.some((f) => f.code === "CONCEPT_UNUSED")).toBe(true);
  });

  test("propagates changes through sibling edges and prerequisites", () => {
    const r = analyzeManuscript(
      book(
        [
          s("s1", [p("p1")], {
            edges_to_siblings: [
              { to_id: "s2", relation: "builds_on", anchor: "Definition" },
            ],
          }),
          s("s2", [p("p2"), p("p3", { concepts_used: ["b"] })]),
        ],
        [
          { id: "a", term: "A", defined_at: "p1" },
          { id: "b", term: "B", defined_at: "p2", depends_on: ["a"] },
        ],
      ),
    );
    const ids = findImpact(r, "s1", "node").map((x) => x.node_id);
    expect(ids).toContain("s2");
    expect(ids).toContain("p3");
  });

  test("reports malformed optional arrays without throwing", () => {
    const result = analyzeManuscript({
      ir_version: "0.2.0",
      document: {
        id: "book",
        kind: "book",
        title: "Test",
        mission: "Test",
        children: "bad",
      },
      concepts: [
        {
          id: "c",
          term: "Concept",
          defined_at: null,
          banned_aliases: "bad",
          depends_on: "bad",
        },
      ],
    });
    const codes = result.findings.map((x) => x.code);
    expect(codes).toContain("NODE_FIELD_INVALID");
    expect(codes).toContain("CONCEPT_FIELD_INVALID");
  });

  test("sample IR v0.2 exercises both macro IR and micro prose diagnostics", () => {
    const result = analyzeManuscript(demo);
    const codes = result.findings.map((x) => x.code);
    expect(codes).toContain("CONCEPT_USED_BEFORE_DEFINITION");
    expect(codes).toContain("PROMISE_UNFULFILLED");
    expect(codes).toContain("CONCEPT_LOAD_HIGH");
    expect(codes).toContain("ABSTRACT_STREAK");
    expect(codes).toContain("BANNED_ALIAS_USED");
    expect(codes).toContain("PROSE_EVIDENCE_GAP");
    expect(codes).toContain("PROSE_CAUSAL_JUMP");
    expect(codes).toContain("PROSE_VAGUE_WORDING");
    expect(result.prose).not.toBeNull();
  });

  test("supports disabling prose checks via proseProfile: off", () => {
    const result = analyzeManuscript(demo, { proseProfile: "off" });
    expect(result.prose).toBeNull();
    expect(result.findings.some((f) => f.layer === "prose")).toBe(false);
    expect(result.findings.some((f) => f.layer === "structure")).toBe(true);
  });

  test("builds standalone HTML and unified JSON reports", () => {
    const ir = demo as unknown as ManuscriptIR;
    const result = analyzeManuscript(ir);
    const html = createAuditReport(ir, result, "demo.json");
    expect(html).toContain("Concept graph");
    expect(html).toContain("Prose Argument Summary");
    expect(html).toContain("CONCEPT_USED_BEFORE_DEFINITION");
    expect(html).toContain("BANNED_ALIAS_USED");

    const jsonReport = createUnifiedReport(ir, result, "demo.json");
    expect(jsonReport.tool).toBe("manuscript-ir-linter");
    expect(jsonReport.schema_version).toBe("0.3.0");
    expect(jsonReport.summary.structure_findings).toBeGreaterThan(0);
    expect(jsonReport.summary.prose_findings).toBeGreaterThan(0);
  });

  test("reports invalid root without throwing", () =>
    expect(analyzeManuscript(null).findings[0]?.code).toBe("IR_ROOT_INVALID"));
});

describe("micro prose & markdown-to-IR integration", () => {
  test("passes all LogicLint + bilingual regression fixtures", () => {
    for (const c of fixtures.cases) {
      const analysis = analyzeProse(
        c.text,
        c.profile as "balanced" | "logic" | "technical",
      );
      const detected = [...new Set(analysis.issues.map((i) => i.kind))];
      for (const expected of c.expectedKinds ?? []) {
        expect(detected).toContain(expected);
      }
      for (const forbidden of c.forbiddenKinds ?? []) {
        expect(detected).not.toContain(forbidden);
      }
    }
  });

  test("compiles Markdown with optional IR directives into a valid IR tree", () => {
    const md = `# 迁移方案

## 1. 背景
<!-- ir:scope 旧架构 -->
<!-- ir:promise id=p1 text="说明回滚方案" -->

这个方案能够显著提升效率，因此值得马上推广。
<!-- ir:use fence -->

## 2. 执行
<!-- ir:scope 新架构 -->
<!-- ir:concept id=fence term="缓存围栏" banned="旧锁" -->

旧锁会导致吞吐下降，测试覆盖 12000 个请求。`;

    const ir = markdownToIR(md, { profile: "technical" });
    expect(ir.ir_version).toBe("0.2.0");
    expect(ir.document.title).toBe("迁移方案");
    expect(ir.concepts.length).toBe(1);

    const { result, inputKind } = analyzeInput(md, {
      proseProfile: "technical",
    });
    expect(inputKind).toBe("markdown");
    const codes = result.findings.map((f) => f.code);
    // Macro structure findings from inline directives
    expect(codes).toContain("CONCEPT_USED_BEFORE_DEFINITION");
    expect(codes).toContain("PROMISE_UNFULFILLED");
    expect(codes).toContain("SCOPE_JUMP");
    expect(codes).toContain("BANNED_ALIAS_USED");
    // Micro prose findings from LogicLint engine
    expect(codes).toContain("PROSE_EVIDENCE_GAP");
    expect(codes).toContain("PROSE_CAUSAL_JUMP");
    expect(codes).toContain("PROSE_VAGUE_WORDING");
    expect(codes).toContain("PROSE_NUMBER_FORMAT");
  });

  test("TrustLLM Chapter 7 bilingual examples exercise macro + micro checks with clean zh/en localization", () => {
    const zhRes = analyzeManuscript(trustllmZh);
    const zhCodes = zhRes.findings.map((f) => f.code);
    expect(zhCodes).toContain("CONCEPT_USED_BEFORE_DEFINITION");
    expect(zhCodes).toContain("BANNED_ALIAS_USED");
    expect(zhCodes).toContain("PROMISE_UNFULFILLED");
    expect(zhCodes).toContain("SCOPE_JUMP");
    expect(zhCodes).toContain("CONCEPT_LOAD_HIGH");
    expect(zhCodes).toContain("PROSE_EVIDENCE_GAP");
    expect(zhCodes).toContain("PROSE_CAUSAL_JUMP");

    // Verify every finding message in zh mode is localized into Chinese
    for (const f of zhRes.findings) {
      const loc = localizeFinding(f, zhRes, "zh");
      expect(/[\u4e00-\u9fff]/.test(loc.title)).toBe(true);
      expect(/[\u4e00-\u9fff]/.test(loc.message)).toBe(true);
    }
    expect(localizeImpactReason("uses concept KGW 水印", "zh")).toContain(
      "引用了受影响概念",
    );

    const enRes = analyzeManuscript(trustllmEn);
    const enCodes = enRes.findings.map((f) => f.code);
    expect(enCodes).toContain("CONCEPT_USED_BEFORE_DEFINITION");
    expect(enCodes).toContain("BANNED_ALIAS_USED");
    expect(enCodes).toContain("PROMISE_UNFULFILLED");
    expect(enCodes).toContain("SCOPE_JUMP");
    expect(enCodes).toContain("CONCEPT_LOAD_HIGH");
    expect(enCodes).toContain("PROSE_EVIDENCE_GAP");
    expect(enCodes).toContain("PROSE_CAUSAL_JUMP");
  });

  test("handles plain text without headings cleanly", () => {
    const plain = "这个方案能够显著提升效率，因此值得马上推广。";
    const { ir, result } = analyzeInput(plain);
    expect(ir.document.kind).toBe("book");
    expect(result.findings.some((f) => f.code === "MISSION_MISSING")).toBe(
      false,
    );
    expect(result.findings.some((f) => f.code === "PROSE_EVIDENCE_GAP")).toBe(
      true,
    );
  });
});
