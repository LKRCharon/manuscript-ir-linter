import { expect, test } from "bun:test";
import { runWriting } from "../src/writing";

const brief = {
  audience: "供水工程师", question: "如何发现水表误报？", limits: ["区分漏报与误报"],
  works: [
    { id: "A", condition: "读数齐全", question: "是否漏水？", observable: "核实后的误报数" },
    { id: "B", condition: "通信中断", question: "还能排除故障吗？", observable: "缺少记录的比例", compareWith: "A" },
  ],
};
const draft = "水表发出警报，值班员需要决定是否停水。\n\n通信中断期间无法排除故障。";
const run = (input: object) => runWriting(input) as any;
const task = { action: "review", draft, brief };
function answer(extra: object = {}) {
  const { template, units } = run({...task, ...extra});
  for (const row of template.answers) Object.assign(row, {
    decision: "keep", reason: "原文明确了影响决策的条件",
    evidence: [{ id: units[0].id, quote: "值班员需要决定" }],
  });
  return { ...task, ...extra, action: "check", answers: template };
}

test("styles change prompts without changing the obligations", () => {
  const plan = (style: unknown) => run({ action: "plan", brief: { ...brief, style } });
  const free = plan("open");
  expect(free.next).toBe("draft");
  expect(free.checks.map((c: any) => c.id)).toEqual(["purpose","scope","work/A","work/B","contrast/B"]);
  for (const style of ["mechanism", "case", "question",
    { name: "先讲失败", guide: "由失败引出条件", moves: [{ id:"loss", prompt:"谁承担代价？" }] }]) {
    const { checks } = plan(style);
    expect(checks.filter((c: any) => c.kind !== "preference")).toEqual(free.checks);
    expect(checks.length).toBeGreaterThan(free.checks.length);
  }
  expect(() => plan("__proto__")).toThrow("Unknown style");
  expect(() => plan({name:"a",guide:"b",moves:[{id:"a",prompt:"b"},{id:"a",prompt:"c"}]})).toThrow("Duplicate");
});
test("unknown input, blank briefs, repeated work and broken contrasts fail closed", () => {
  const [a,b] = brief.works;
  for (const works of [[a,a], [b], [{...b,compareWith:"B"}], [{...a,condition:""}]]) {
    expect(() => run({...task,brief:{...brief,works}})).toThrow();
  }
  expect(() => run({...task,brief:run({action:"init"})})).toThrow("audience");
  expect(() => run({...task,brief:{...brief,limts:[]}})).toThrow("Unknown field");
  expect(() => run({action:"constructor"})).toThrow("Unknown writing action");
});
test("blind prompt does not depend on style, expected works or filenames", () => {
  const data = run({action:"reader",draft});
  expect(Object.keys(data).sort()).toEqual(["questions","text"]);
  expect(data.text).toBe(draft);
  expect(JSON.stringify(data)).not.toContain(brief.works[0].question);
  expect(() => run({action:"reader",draft,base:"hidden"})).toThrow();
});
test("a style deviation alone never sends the author back for another edit", () => {
  const input = answer({brief:{...brief,style:"case"}});
  Object.assign(input.answers.answers.at(-1), {decision:"skip",reason:"在结尾才揭示结果", evidence:[]});
  Object.assign(input.answers.answers.at(-2), {decision:"gap",change:"换处举例"});
  const result = run(input);
  expect(result.next).toBe("handoff");
  expect(result.optional).toHaveLength(1);
  // An irrelevant quote can pass integrity. Never certify the judgment.
  expect(result.semantic_support).toBe("UNKNOWN");
  expect(result.preserved[0].evidence[0].start).toBeGreaterThan(0);
  input.answers.answers[0].decision = "skip";
  expect(() => run(input)).toThrow("Invalid decision");
});
test("revision, evidence and escalation stay separate", () => {
  const input = answer();
  Object.assign(input.answers.answers[0], {decision:"gap",change:"补充停水的代价",evidence:[]});
  expect(run(input).next).toBe("revise");
  Object.assign(input.answers.answers[1], {decision:"unknown",change:"核对报修记录"});
  expect(run(input).next).toBe("verify");
  expect(run(input).required[0].id).toBe("scope");
  input.answers.answers[1].change = "";
  expect(() => run(input)).toThrow("scope.change");
});
test("bind draft, preferences, review prompts and optional previous text", () => {
  const input = answer({base:draft});
  for (const change of [{draft:draft+" "}, {base:undefined}, {base:"其他底稿"},
    {brief:{...brief,style:"case"}},{brief:{...brief,voice:["短句"]}}]) {
    expect(() => run({...input,...change})).toThrow("STALE");
  }
  input.answers.binding.review_sha256 = "changed";
  expect(() => run(input)).toThrow("STALE");
});
test("answers cannot omit or substitute checks or use invented citations", () => {
  const input = answer();
  const rows = input.answers.answers;
  rows.reverse();
  expect(run(input).integrity).toBe("MATCH");
  rows.push(rows[0]);
  expect(() => run(input)).toThrow("repeated");
  rows.pop();
  const row = rows.pop();
  expect(() => run(input)).toThrow("Missing checks");
  rows.push(row);
  row.evidence[0].quote = "从未发生过误报";
  expect(() => run(input)).toThrow("Unmatched quote");
  row.evidence = [];
  expect(() => run(input)).toThrow("Missing anchor");
});
test("review turns old-versus-new claim regressions into non-skippable questions", () => {
  const current = "样本中的52条记录中有73条满足条件。";
  const result = run({...task,draft:current,base:current.replace("73","12")});
  expect(result.changes.length).toBeGreaterThan(0);
  expect(result.checks.at(-1).kind).toBe("regression");
});
test("plan tests both directions of exchange and leaves grouping to the writer", () => {
  const { comparisons } = run({action:"plan", brief});
  expect(comparisons[0].swap[0]).toContain(brief.works[0].observable);
  expect(comparisons[0].swap[0]).toContain(brief.works[1].question);
  expect(comparisons[0].swap[1]).toContain(brief.works[1].observable);
  const works = brief.works.map(w => ({ ...w, condition:"同时测量" }));
  expect(run({action:"plan",brief:{...brief,works}}).comparisons[0].identical_fields).toEqual(["condition"]);
});

test("several checks can motivate one change without demoting obligations or aliasing cycles", () => {
  const input = answer({brief:{...brief,style:"mechanism"}});
  const rows = input.answers.answers;
  const ref = {sameAs:"work/B"};
  Object.assign(rows[3], {decision:"gap",change:"补上通信中断的后果"});
  Object.assign(rows[4], {decision:"gap",change:ref});
  Object.assign(rows[5], {decision:"gap",change:ref});
  const result = run(input);
  expect(result.next).toBe("revise");
  expect(result.required).toHaveLength(1);
  expect(result.required[0].related.map((r:any) => r.id)).toEqual(["contrast/B","style/stakes"]);
  expect(result.preserved).toHaveLength(rows.length-3);
  for (const sameAs of ["unknown","work/A","contrast/B","style/stakes"]) {
    rows[4].change = {sameAs};
    expect(() => run(input)).toThrow("sameAs");
  }
  rows[5].change = "换例子";
  expect(() => run(input)).toThrow("lower-priority");
});

test("style claims need a local anchor, an interpretation and a reason to depart", () => {
  const exemplar = "一种做法省时，另一种做法节水。";
  const { template: notes } = run({action:"study",exemplar});
  notes.name = "从代价出发";
  notes.guide = "说清谁承担代价";
  const move = {id:"cost",prompt:"谁受益？",why:"原文比较了两类代价",skipWhen:"只有一个选择",
    evidence:[{id:"T1",quote:"另一种做法节水"}]};
  notes.moves = [move];
  const args = {action:"distill",exemplar,notes};
  expect(() => run({...args,exemplar:exemplar+" " })).toThrow("STALE");
  for (const patch of [{why:""},{skipWhen:""},{evidence:[]},
    {evidence:[{id:"T1",quote:"第三种做法"}]}, {id:""}]) {
    expect(() => run({...args,notes:{...notes,moves:[{...move,...patch}]}})).toThrow();
  }
  expect(() => run({...args,notes:{...notes,moves:[move,move]}})).toThrow("Duplicate");
  expect(() => run({...args,notes:{...notes,moves:[]}})).toThrow("No grounded moves");
  expect(() => run({...args,exemplar:"不同文稿",notes})).toThrow("STALE");
  expect(() => run({action:"reader",draft,exemplar})).toThrow("Unknown field");
});
