import {expect,test} from "bun:test";
import {compareRegression} from "../src/regression";
const diff = (s:string,t:string)=>compareRegression(s,t).diagnostics;
test("differentiate overfull subsets from ordinary edits",()=>{
  const s="20 个任务中有 3 个通过。";
  expect(diff(s,s.replace("3","21"))[0]).toMatchObject({code:"SUBSET_EXCEEDS_TOTAL",severity:"error"});
  expect(diff(s,s.replace("3","4"))[0]).toMatchObject({code:"SUBSET_COUNT_CHANGED",severity:"warning"});
  expect(diff(s,s.replace("3 个","23 条"))).toEqual([]);
  expect(diff(s,s)).toEqual([]);
});
test("no numeric mismatch from unrelated same-unit edits",()=>{
  expect(diff("样本数为 30，受访者共 60。","样本数为 31，受访者共 60。")).toEqual([]);
  expect(diff("基线 30%。模型 60%。","基线 31%。模型 60%。")).toEqual([]);
});
test("flag aligned polarity and deleted scope, not synonymous hedges",()=>{
  const q = "在相同输入条件下，实验无法支持该结论。";
  expect(diff(q,q.replace("无法","可以"))[0].code).toBe("CLAIM_POLARITY_CHANGED");
  expect(diff(q,q.slice(q.indexOf("，")+1))[0].code).toBe("QUALIFIER_REMOVED");
  expect(diff(q,q.replace("无法","不能"))).toEqual([]);
});
test("fenced examples and pre-existing contradictions do not become new errors",()=>{
  const s="20 份材料中只有 40 份合格。";
  expect(diff(s,s+"\n\n另一段。")).toEqual([]);
  expect(diff("原文。","原文。\n\n```\n"+s+"\n```")).toEqual([]);
});