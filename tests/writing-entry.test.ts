import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { handleJsonRpcMessage } from "../src/mcp";

const bin = resolve(import.meta.dir, "../bin/manuscript-ir-linter.mjs");
const cli = (...args: string[]) => spawnSync("node", [bin, "write", ...args], { encoding: "utf8" });
async function mcp(args: object) {
  const response = await handleJsonRpcMessage({
    jsonrpc: "2.0", id: 1, method: "tools/call",
    params: { name: "writing_harness", arguments: args },
  });
  return response?.result as { isError?: boolean; structuredContent?: unknown };
}
async function both(args: string[], input: object) {
  const result = cli(...args);
  expect(result.status).toBe(0);
  const parsed = JSON.parse(result.stdout);
  expect((await mcp(input)).structuredContent).toEqual(parsed);
  return parsed;
}

test("writing CLI and MCP use the same style choice and default", async () => {
  expect(cli("--help").stdout).toContain("write check");
  await both(["styles"], { action: "styles" });
  expect((await both(["init"], { action: "init" })).style).toBe("open");
  expect((await both(["init", "case"], { action: "init", style: "case" })).style).toBe("case");
});

test("round-trip inline and file inputs including a prior draft", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mil-write-"));
  try {
    const brief = { style: "open", audience: "工科研究生", question: "水质如何影响产量？", limits: ["不推断因果"] };
    const draft = "我们比较两周内的水质与同期产量。\n";
    const base = "我们比较水质与产量。";
    const b = join(dir, "brief.json"), d = join(dir, "draft.md");
    const a = join(dir, "answers.json"), old = join(dir, "base.md");
    writeFileSync(b, JSON.stringify(brief));
    writeFileSync(d, draft);
    writeFileSync(old, base);
    expect((await both(["reader", d], { action: "reader", draft })).text).toBe(draft);
    await both(["plan", b], { action: "plan", brief });
    const { template } = await both(["review", b, d, old], { action: "review", brief, draft, base });
    for (const row of template.answers)
      Object.assign(row, { decision: "gap", reason: "缺少对照证据", change: "补充适用边界" });
    writeFileSync(a, JSON.stringify(template));
    const checked = await both(["check", b, d, a, old], { action: "check", brief, draft, answers: template, base });
    expect(checked.next).toBe("revise");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("reject extra inputs before reading files or exposing private fields", async () => {
  for (const args of [["reader", "missing.md", "brief.json"], ["init", "case", "extra"], ["plan"], ["constructor"]]) {
    const result = cli(...args);
    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).error).toContain("write reader");
  }
  expect((await mcp({ action: "reader", draft: "匿名正文", brief: {} })).isError).toBe(true);
  expect((await mcp({ action: "reader", file_path: "draft.md" })).isError).toBe(true);
});

test("study and distill work through CLI and MCP without shipping the source in a brief", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mil-exemplar-"));
  try {
    const exemplar = "观测记录分别保存在两座泵站，值班员只能查看其中一处。";
    const source = join(dir, "example.md"), file = join(dir, "notes.json");
    writeFileSync(source, exemplar);
    const { template: notes, units } = await both(["study", source], {action:"study", exemplar});
    notes.name = "先问能看见什么";
    notes.guide = "区分评估者的视角。";
    notes.moves = [{
      id:"view", prompt:"操作者还缺什么资料？", skipWhen:"过程完全透明",
      why:"私有笔记", evidence:[{id:units[0].id,quote:"记录分别保存在两座泵站"}],
    }];
    writeFileSync(file, JSON.stringify(notes));
    const brief = await both(["distill",source,file],{action:"distill",exemplar,notes});
    expect(brief.style.moves[0].prompt).toContain("过程完全透明");
    expect(JSON.stringify(brief)).not.toContain("泵站");
    expect(JSON.stringify(brief)).not.toContain("私有笔记");
    expect(JSON.stringify(brief)).not.toContain(notes.binding.source_sha256);
    expect((await mcp({action:"plan", brief:{...brief, audience:"工程师", question:"读者在何时知道？"}})).isError).toBeFalsy();
  } finally {
    rmSync(dir, {recursive:true,force:true});
  }
});

test("survey and synthesize agree across CLI and MCP", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mil-survey-"));
  try {
    const corpus = {focus:"A",samples:["早班记录完整","晚班记录缺失"].map((exemplar,i) => ({
      id:String(i), work:String(i), context:String(i), author:"A", exemplar,
    }))};
    const path = join(dir, "corpus.json"), file = join(dir, "mapping.json");
    writeFileSync(path, JSON.stringify(corpus));
    const {template:mapping} = await both(["survey",path],{action:"survey",corpus});
    Object.assign(mapping.moves[0],{id:"shift",prompt:"值班记录是否齐备",skipWhen:"没有值班"});
    mapping.moves[0].observations.forEach((o:any,i:number)=>Object.assign(o,{
      stance:"support",why:"核对当天记录",evidence:[{id:"T1",quote:corpus.samples[i].exemplar}]}));
    writeFileSync(file, JSON.stringify(mapping));
    const checked = await both(["synthesize",path,file],{action:"synthesize",corpus,mapping});
    expect(checked.rows[0].classification).toBe("recurring");
    expect((await mcp({action:"reader", draft:"匿名", corpus})).isError).toBe(true);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});

test("compare distinct stories using the same brief in both interfaces", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mil-story-"));
  try {
    const brief = {audience:"工程师",question:"谁来值班？",limits:[],
      works:["白班","夜班"].map(id=>({id,condition:id,question:"在哪交接？",observable:"交接地点"}))};
    const path = join(dir, "brief.json"), file = join(dir, "stories.json");
    writeFileSync(path, JSON.stringify(brief));
    const {template:stories} = await both(["propose",path],{action:"propose",brief});
    for (const s of stories.stories) {
      Object.assign(s,{argument:"按交班时点组织",assumption:"同一岗位",objection:"岗位会轮换"});
      for (const c of s.chapters) c.why = "明确可交接的地点";
      for (const e of s.evidence) e.missing = ["排班表"];
    }
    stories.recommendation = {story:null,condition:"岗位是否轮换",reason:"需确认排班"};
    writeFileSync(file, JSON.stringify(stories));
    const out = await both(["compare",path,file],{action:"compare",brief,stories});
    expect(out.next).toBe("verify");
    expect(out.evidenceGaps[0].common).toBe(true);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});

test("CLI and MCP preview, apply and carry only author-selected preferences", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mil-feedback-"));
  try {
    function file(name:string, data:object) {
      const path = join(dir,name+".json");
      writeFileSync(path,JSON.stringify(data));
      return path;
    }
    const brief = {audience:"调度员",question:"谁来决策？",limits:["不推断原因"]};
    const b = file("brief",brief);
    const {template:feedback} = await both(["feedback",b],{action:"feedback",brief});
    feedback.records = [{id:"x",decision:"edit",scope:"reusable",before:"停水。",after:"值班员建议停水。"}];
    feedback.suggestions = [{id:"voice",from:["x"],add:"说明决策者",why:"保留主语"}];
    const run = () => both(["learn",b,file("f",feedback)],{action:"learn",brief,feedback});
    const pending = await run();
    expect(pending.brief.voice).toEqual([]);
    feedback.approved = [pending.suggestions[0].token];
    const {brief:next} = await run();
    expect(next.voice).toEqual(["说明决策者"]);
    const history = {brief,feedback};
    const res = await both(["feedback",file("new",next),file("history",history)],{action:"feedback",brief:next,history});
    expect(res.template.approved).toEqual([]);
    expect(res.template.records).toHaveLength(1);
    expect((await mcp({action:"reader",draft:"正文",history})).isError).toBe(true);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
