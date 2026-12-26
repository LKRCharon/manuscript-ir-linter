import { expect, test } from "bun:test";
import { feedback, learn } from "../src/author-feedback";
import { readBrief } from "../src/writing-core";

const b = readBrief({
  audience: "值班员", question: "要不要停水？", limits: ["不能从关联推出因果"],
  style: "case", voice: ["保留计量单位", "尽量用短句"],
  works: [{ id: "A", condition: "断联", question: "是否漏水？", observable: "现场检查结果" }],
});
const accept = {
  id: "a", decision: "accept", scope: "reusable", target: "谁来决定是否停水？",
  source: "内部记录。以后也先说谁要做决定。", quote: "以后也先说谁要做决定",
};
const reject = {
  id: "r", decision: "reject", scope: "reusable", target: "每段都提问",
  source: "请删掉这个要求。", quote: "删掉这个要求",
};
const edit = {
  id: "e", decision: "edit", scope: "reusable", before: "提出了建议。", after: "值班员建议停水。",
};
const proposal = { id: "p", from: ["a", "e"], why: "明确责任人", add: "涉及决策时写清谁做决定" };
function form(records: object[] = [accept, edit], suggestions: object[] = [proposal]) {
  return { ...feedback(b).template, records, suggestions };
}

test("author choices and proposed voice changes remain separate until individually approved", () => {
  const f = form([accept, edit, reject], [proposal, { id: "q", from: ["r"], why: "太机械", add: "少用问句" }]);
  const preview = learn(b, f);
  expect(preview.brief).toEqual(b);
  expect(preview.records[0]).toMatchObject({ decision: "accept", quote: accept.quote, start: 5 });
  expect(preview.suggestions.map(s => s.applied)).toEqual([false, false]);
  f.approved.push(preview.suggestions[0].token);
  const result = learn(b, JSON.parse(JSON.stringify(f)));
  expect(result.suggestions.map(s => s.applied)).toEqual([true, false]);
  expect(readBrief(result.brief)).toEqual({ ...b, voice: [...b.voice, proposal.add] });
  expect(JSON.stringify(result.brief)).not.toContain(accept.quote);
  expect(result.undo).toEqual(b);
  result.brief.works[0].observable = "变更";
  expect(result.undo.works[0].observable).toBe("现场检查结果");
  expect(b.voice).toHaveLength(2);
});

test("incremental rounds retain other preferences, replace in place and undo one round", () => {
  const first = form();
  first.approved.push(learn(b, first).suggestions[0].token);
  const updated = readBrief(learn(b, first).brief);
  const next = {
    ...feedback(updated).template,
    records: [{ ...reject, target: proposal.add }, edit],
    suggestions: [
      { id: "remove", from: ["r"], why: "作者撤回", remove: proposal.add },
      { id: "replace", from: ["e"], why: "写清动作", remove: b.voice[0], add: "主语明确" },
    ],
  };
  next.approved = learn(updated, next).suggestions.map(s => s.token);
  const result = learn(updated, next);
  expect(result.brief.voice).toEqual(["主语明确", b.voice[1]]);
  expect(result.undo).toEqual(updated);
  expect(learn(updated, { ...next, approved: [] }).brief).toEqual(updated);
  expect(() => learn(updated, first)).toThrow("STALE");
});

test("approval covers the brief, exact proposal and its supporting records", () => {
  const f = form();
  const token = learn(b, f).suggestions[0].token;
  f.approved.push(token);
  for (const patch of [
    { records: [{ ...accept, source: "另一次反馈。" + accept.source }, edit] },
    { records: [accept, { ...edit, after: "另一个句子" }] },
    { suggestions: [{ ...proposal, add: "改写为别的偏好" }] },
    { suggestions: [{ ...proposal, why: "改了理由" }] },
    { suggestions: [{ ...proposal, from: ["a"] }] },
    { approved: ["p"] }, { approved: [token, token] }, { approved: [true] },
    { protocol: "mil.feedback/0" }, { limits: [] }, { works: [] },
  ]) expect(() => learn(b, { ...f, ...patch })).toThrow();
  expect(() => learn({ ...b, limits: [] }, f)).toThrow("STALE");
  expect(() => learn({ ...b, limits: [] }, { ...f, binding: feedback({ ...b, limits: [] }).template.binding }))
    .toThrow("STALE");
});

test("require exact quotes or real changes, and separate local records from reusable evidence", () => {
  for (const patch of [
    { source: "" }, { target: "" }, { quote: "并未说过这句话" }, { quote: "以后" },
    { source: accept.quote.repeat(2) }, { decision: "maybe" }, { scope: "global" },
    { decision: "edit" }, { approved: true },
  ]) expect(() => learn(b, form([{ ...accept, ...patch }], []))).toThrow();
  for (const records of [[], [accept, accept], [accept, { ...accept, id: "other" }],
    [{ ...edit, after: undefined }], [{ ...edit, before: edit.after }], [{ ...edit, before: "", after: "" }]]) {
    expect(() => learn(b, form(records, []))).toThrow();
  }
  const local = { ...edit, scope: undefined, after: "" };
  const logged = learn(b, form([local], []));
  expect(logged.records[0].scope).toBe("local");
  expect(logged.brief).toEqual(b);
  expect(() => learn(b, form([accept, local]))).toThrow("local");
});

test("contradictions, repeated edits, rejected wording and ungrounded changes fail closed", () => {
  for (const records of [
    [accept, { ...reject, target: accept.target }],
    [edit, { ...accept, target: edit.before }], [edit, { ...reject, target: edit.after }],
  ]) expect(() => learn(b, form(records, []))).toThrow("Conflicting");
  for (const patch of [
    { why: "" }, { add: undefined }, { remove: "未知旧偏好" }, { add: " " + b.voice[0] },
    { add: reject.target }, { add: edit.before }, { from: [] }, { from: ["a", "a"] },
    { from: ["missing"] }, { limits: [] }, { approved: true }, { works: [] },
  ]) expect(() => learn(b, form([accept, edit, reject], [{ ...proposal, ...patch }]))).toThrow();
  const remove = { ...proposal, remove: b.voice[0] };
  expect(() => learn(b, form([accept, edit], [remove, { ...remove, id: "q", add: "另一个建议" }])))
    .toThrow("Conflicting");
  expect(() => learn(b, form([accept, edit], [proposal, { ...proposal, id: "q" }]))).toThrow("Duplicate");
});

test("history replays the update, carries reusable evidence only, and drops approvals", () => {
  const local = { ...reject,source:"不行",quote:"不行",scope:"local" };
  const f = form([accept,edit,local]);
  f.approved.push(learn(b,f).suggestions[0].token);
  const updated = learn(b,f).brief;
  const history = { brief:b, feedback:f };
  const next = feedback(updated,history).template;
  expect(next.records).toEqual([accept,edit]);
  expect(next.approved).toEqual([]);
  expect(next.suggestions).toEqual([]);
  next.records.push({...accept,id:"other",target:"谁负责维修？"});
  next.suggestions.push({id:"again",from:["a","other"],why:"多次询问",add:"首次介绍时说明职责"});
  expect(learn(updated,next).suggestions[0].applied).toBe(false);
  expect(f.records).toHaveLength(3);
  expect(()=>feedback(b,history)).toThrow("STALE history");
  expect(()=>feedback(updated,{...history,feedback:{...f,approved:[]}})).toThrow("STALE history");
  expect(()=>learn(b,form([{ ...local,scope:"reusable" }],[]))).toThrow("Short replies");
  expect(()=>learn(b,form([{ ...local,quote:"行" }],[]))).toThrow("Short replies");
});
