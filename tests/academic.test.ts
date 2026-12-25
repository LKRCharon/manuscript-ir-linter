import { expect, test } from "bun:test";
import { analyzeProse } from "../src/prose";
import { analyzeInput, compareToBlueprint } from "../src/index";
import { execFileSync } from "node:child_process";

const flags = (t: string) => analyzeProse(t, "academic").issues.map(x => x.kind);
test("Chinese terms and explicit referents are not empty modifiers or attributions", () => {
  const s = "这一例子说明了智能体的来源识别。本文研究人工智能模型提供的证据。";
  for (const kind of ["vague", "reference", "pronoun"]) expect(flags(s)).not.toContain(kind);
  expect(flags("体验更加智能。")).toContain("vague");
});
test("attribution markers and citation styles", () => {
  for (const prefix of ["已有研究发现", "据调查", "官方文档指出", "研究表明"]) {
    expect(flags(prefix+"存在偏差。")).toContain("reference");
    for (const c of ["[1-3]", "（李某，2024）", "\\citep{abc}", "Smith (2020)"])
      expect(flags(prefix+c+"存在偏差。")).not.toContain("reference");
  }
});
test("questions do not become claims, and adjacent claims still count", () => {
  expect(flags("系统能否保证所有用户收到通知？")).not.toContain("evidence");
  expect(flags("能否实现？系统保证所有请求进入队列。")).toContain("evidence");
  expect(flags("仅测试了 4 例。系统无法保证所有请求均成功。")).not.toContain("evidence");
});
test("a sustained vocabulary break is still reviewable", () => {
  expect(flags("果树需要充足阳光。果树生长需要合适温度。编译器处理字节码。编译器输出机器码。")).toContain("drift");
});
test("prioritize evidence and preserve stable review nodes without a grade", () => {
  const text = "更智能。"+ "\n\n" + "本系统保证所有任务成功。";
  const {result} = analyzeInput(text,{mode:"markdown",proseProfile:"academic"});
  expect(result.prose?.score).toBeNull();
  expect(result.findings[0].code).toBe("PROSE_EVIDENCE_GAP");
  expect(result.findings[0].node_id).toBe("p-2");
  const legacy = (s:string) => analyzeProse(s, "technical").score;
  expect(legacy("体验更智能。")).toBe(legacy("体验更智能。\n\n".repeat(20)));
});
test("built CLI accepts academic; template scores are deliberately unset", () => {
  const input = "## Sample\n\n例如，一个新问题。";
  const out = JSON.parse(execFileSync("node", ["bin/manuscript-ir-linter.mjs","lint","--profile","academic","--json"], {input, encoding:"utf8"}));
  expect(out.summary.prose_score).toBeNull();
  expect(out.checks.semantic_review).toBe("UNKNOWN");
  expect(compareToBlueprint(input,input,{proseProfile:"academic"}).alignment_score).toBeNull();
});
