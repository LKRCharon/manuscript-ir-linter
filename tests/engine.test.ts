import { describe, expect, test } from "bun:test";
import {
  analyzeManuscript,
  findImpact,
  type ManuscriptIR,
} from "../src/engine";
import demo from "../examples/demo.json";
import { createAuditReport } from "../src/report";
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
const book = (children: unknown[], concepts: unknown[] = []): ManuscriptIR =>
  ({
    ir_version: "0.1.0",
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
describe("analysis", () => {
  test("flags a concept used before definition", () => {
    const r = analyzeManuscript(
      book(
        [s("s1", [p("p1", { concepts_used: ["c"] })]), s("s2", [p("p2")])],
        [{ id: "c", term: "C", defined_at: "p2" }],
      ),
    );
    expect(
      r.findings.some(
        (x) =>
          x.code === "CONCEPT_USED_BEFORE_DEFINITION" && x.node_id === "p1",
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
      ir_version: "0.1.0",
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
  test("sample IR exercises reader and graph diagnostics", () => {
    const codes = analyzeManuscript(demo).findings.map((x) => x.code);
    expect(codes).toContain("CONCEPT_USED_BEFORE_DEFINITION");
    expect(codes).toContain("PROMISE_UNFULFILLED");
    expect(codes).toContain("CONCEPT_LOAD_HIGH");
    expect(codes).toContain("ABSTRACT_STREAK");
  });
  test("builds a standalone report with an IR snapshot", () => {
    const ir = demo as unknown as ManuscriptIR;
    const result = analyzeManuscript(ir);
    const report = createAuditReport(ir, result, "demo.json");
    expect(report).toContain("Concept graph");
    expect(report).toContain("Source IR");
    expect(report).toContain("CONCEPT_USED_BEFORE_DEFINITION");
  });
  test("reports invalid root without throwing", () =>
    expect(analyzeManuscript(null).findings[0]?.code).toBe("IR_ROOT_INVALID"));
});
