import { expect, test } from "bun:test";
import { analyzeProse } from "../src/prose";
import { compareRegression } from "../src/regression";

const ref=(s:string)=>analyzeProse(s,"academic").issues.some(x=>x.kind==="reference");
const lost=(a:string,b:string)=>compareRegression(a,b).diagnostics.some(x=>x.code==="CITATION_REMOVED");
test("distinguish an attributed statement from a chapter heading",()=>{
  for(const t of ["实证研究也显示存在代价。","研究者发现了差距。","Chan et al.提出双路框架。"]) expect(ref(t)).toBe(true);
  for(const t of ["本章分两部分研究。","相关研究成果已发表。","第二章为相关研究综述。","本文开展了理论与实证研究。"]) expect(ref(t)).toBe(false);
});
test("citation removal vs renumbering or changing the marker style",()=>{
  const a="已有方法[3-5]可以处理此类输入。";
  expect(lost(a,a.replace("[3-5]",""))).toBe(true);
  for(const mark of ["[8]","[8, 9]","\\cite{lee}"]) expect(lost(a,a.replace("[3-5]",mark))).toBe(false);
  expect(lost("早期系统ModelA[3],可用于分类。","早期系统ModelA,可用于分类。")).toBe(true);
});
test("ignore indexing, intervals and code",()=>{
  for(const t of ["查看数组 arr[2,3] 的值。","取值范围为[0,1]。","已确认 arr[3] + value。"]) {
    expect(lost(t,t.replace(/\[.*\]/,""))).toBe(false);
  }
  expect(lost("\x60\x60\x60\n示例正文[1]不作要求。\n\x60\x60\x60","示例正文不作要求。")).toBe(false);
});
test("citations following mixed-case method names inside ASCII parentheses",()=>{
  expect(lost("这里选择分类指标(如TestRank[8])。","这里选择分类指标(如TestRank)。")).toBe(true);
  expect(lost("这里选择模型(如AB-2[7])。","这里选择模型(如AB-2)。")).toBe(true);
  expect(lost("返回数组元素 fn(arr[2])。","返回数组元素 fn(arr)。")).toBe(false);
});
