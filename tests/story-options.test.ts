import { expect, test } from "bun:test";
import { readBrief } from "../src/writing-core";
import { propose, compare } from "../src/story-options";

const brief = readBrief({
  audience: "调度员", question: "是否要派人检修？", limits: ["不推断原因"],
  works: [
    { id: "在线", condition: "有读数", question: "读数是否异常？", observable: "读数变动" },
    { id: "离线", condition: "无读数", question: "能否恢复记录？", observable: "补传时长" },
  ],
});

function answer() {
  const { template } = propose(brief);
  for (const s of template.stories) {
    s.argument = s.id === "A" ? "先确定异常的判据，再讨论判据失效的条件。" : "按照同一张派工单对照两种情形。";
    s.assumption = "同一班组负责两种情形。";
    s.objection = "离线可能由另一班组独立处理。";
    for (const c of s.chapters) c.why = "核实派工时能看到的记录。";
    for (const e of s.evidence) e.available.push(e.work + "值班手册第 2 页");
  }
  template.recommendation = { story: "A", condition: "读者先学判断异常", reason: "合写会掩盖判据的前提" };
  return template;
}

test("comparison aligns by work across split, merged and reordered chapters", () => {
  const input = answer();
  const [a, b] = input.stories;
  const c = structuredClone(a);
  c.id = "C";
  c.chapters.reverse();
  c.evidence.reverse();
  input.stories.push(c);
  b.evidence[0].missing.push("派工样单");
  const result = compare(brief, input);
  expect(result.question).toBe(brief.question);
  expect(result.limits).toEqual(brief.limits);
  expect(result.stories[1].chapters).toEqual(b.chapters);
  expect(result.comparison[0].options.map(o => o.chapter)).toEqual([1, 1, 2]);
  expect(result.comparison[0].options[2].available).toEqual(a.evidence[0].available);
  expect(result.comparison[0].options[1].missing).toEqual(["派工样单"]);
  expect(result.integrity).toBe("MATCH");
  expect(result.semantic_support).toBe("UNKNOWN");
  expect(result.next).toBe("draft");
  input.recommendation.story = "B";
  b.evidence[0].available = [];
  expect(compare(brief, input).next).toBe("verify");
  input.recommendation.story = null;
  b.evidence[0].available = ["派工单第 3 项"];
  b.evidence[0].missing = [];
  expect(compare(brief, input).next).toBe("verify");
});

test("bind the entire brief and reject changes to shared constraints or scores", () => {
  const input = answer();
  for (const patch of [{ question: "谁派工？" }, { limits: [] }, { voice: ["简短"] },
    { works: [...brief.works].reverse() }]) {
    expect(() => compare({ ...brief, ...patch }, input)).toThrow("STALE");
  }
  expect(() => compare(brief, { ...input, protocol: "mil.write/1" })).toThrow("protocol");
  for (const patch of [{ limits: [] }, { question: "换一个问题" }, { score: 99 }]) {
    const [a,b] = input.stories;
    expect(() => compare(brief, { ...input, stories: [a, { ...b, ...patch }] })).toThrow("Unknown field");
  }
});

test("an alternative changes chapter membership or order, even with arbitrary work IDs", () => {
  expect(() => propose({ ...brief, works: brief.works.slice(0, 1) })).toThrow("at least two works");
  const input = answer();
  const [a,b] = input.stories;
  expect(() => compare(brief, { ...input, stories: [a] })).toThrow("at least two stories");
  a.chapters = [{ works: ["离线", "在线"], why: "换个理由" }];
  expect(() => compare(brief, input)).toThrow("Same chapter");
  b.id = " A ";
  expect(() => compare(brief, input)).toThrow("Duplicate");

  const ids = ["a,b", "c", "a", "b,c"];
  const other = { ...brief, works: ids.map(id => ({ ...brief.works[0], id })) };
  const stories = answer().stories.map((s, i) => ({
    ...s, evidence: ids.map(work => ({work, available: [], missing: ["核对原稿"]})),
    chapters: (i ? [ids.slice(2), ids.slice(0, 2)] : [ids.slice(0, 2), ids.slice(2)])
      .map(works => ({ works, why: "对照相同条件" })),
  }));
  expect(compare(other, { ...propose(other).template, stories, recommendation: input.recommendation })
    .comparison[0].options.map(o => o.chapter)).toEqual([1, 2]);
});

test("every work has exactly one placement and one explicit evidence or gap row per story", () => {
  const input = answer();
  const [a, b] = input.stories;
  const [x, y] = a.evidence;
  for (const patch of [
    { chapters: a.chapters.slice(1) }, { chapters: [...a.chapters, a.chapters[0]] },
    { chapters: [...a.chapters, { works: [], why: "过渡" }] },
    { chapters: [{ works: ["在线", "陌生"], why: "对照" }] },
    { evidence: [x] }, { evidence: [x, x] }, { evidence: [x, { ...y, work: "陌生" }] },
    { evidence: [x, { ...y, available: [] }] }, { evidence: [x, { ...y, missing: [" "] }] },
    { evidence: [x, { ...y, missing: y.available }] },
    { argument: "" }, { assumption: " " }, { objection: "" },
  ]) {
    expect(() => compare(brief, { ...input, stories: [{ ...a, ...patch }, b] })).toThrow();
  }
});

test("an explicit recommendation or deferral always needs a condition and a reason", () => {
  const input = answer();
  for (const patch of [{ story: "C" }, { story: undefined }, { condition: "" }, { reason: " " },
    { story: null, condition: " " }, { story: null, reason: "" }, { score: 0 }]) {
    const recommendation = { ...input.recommendation, ...patch };
    expect(() => compare(brief, { ...input, recommendation })).toThrow();
  }
});

test("identify shared gaps and conflicting availability for the chosen story", () => {
  const input = answer();
  const [a,b] = input.stories;
  a.evidence[1].missing.push("备份记录");
  b.evidence[1].missing.push("备份记录");
  b.evidence[0].available = [];
  b.evidence[0].missing.push(a.evidence[0].available[0]);
  const result = compare(brief,input);
  expect(result.evidenceGaps).toMatchObject([
    { work:"在线", affected:["B"], common:false, listed_as_available:["A"] },
    { work:"离线", affected:["A","B"], common:true },
  ]);
  a.evidence[1].missing = [];
  expect(compare(brief,input).next).toBe("verify");
  const third = { ...brief.works[0], id:"未知" };
  expect(propose({...brief, works:[...brief.works,third]}).template.stories.map(s=>s.chapters.length))
    .toEqual([3,2,3]);
});
