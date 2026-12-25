import { expect, test } from "bun:test";
import { review } from "../scripts/claim-review.mjs";

function input(text: string, kind = "paragraph") {
  return { file: "demo.json", report: { tool: "manuscript-ir-linter",
    prose: { blocks: [{ text, kind, nodeId: "p-3", lineStart: 4, lineEnd: 5 }] } } };
}

test("repeated claims remain locatable and a difference is only a review cue", () => {
  const [g] = review("平均提升", [input("平均提\n升 6.3。"), input("平均提升了6.4。")]);
  expect(g.review).toBe(true);
  expect(g.hits[1]).toMatchObject({ raw: "6.4", nodeId: "p-3", lineStart: 4 });
});

test("do not pool units, code or equivalent decimals", () => {
  const groups = review("提高", [input("提高5％。提高5.0%。提高3个百分点。"), input("提高8%", "code")]);
  expect(groups.map((g: {review: boolean}) => g.review)).toEqual([false, false]);
  expect(review("提高", [input("提高1e-3")])).toHaveLength(0);
});

test("reject empty phrases and missing prose", () => {
  expect(() => review(" ", [])).toThrow();
  expect(() => review("差距", [{file: "empty", report: {}}])).toThrow();
});

test("never concatenate adjacent table numbers or treat unsupported Latin units as bare", () => {
  const [g] = review("增量", [input("增量 12 34。增量 5GB。")]);
  expect(g.hits.map((h: {raw: string}) => h.raw)).toEqual(["12"]);
});
