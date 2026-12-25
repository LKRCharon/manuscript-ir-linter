import {test,expect} from "bun:test";
import {prepareDeepAuditPacket} from "../src/index";
import {chapters} from "../scripts/chapter-review.mjs";
const doc=(targetContent:string)=>prepareDeepAuditPacket({targetContent});
const opening="Scene. Cost. Gap. Question? ";
const source=doc(opening+"First. Continue. Second. Another. Third. Return.");
const plan={source_sha256:source.binding.source_sha256,scene:"T1",stakes:"T2",gap:"T3",question:"T4",works:[
  {name:"A",problem:"T3",response:"T5",conclusion:"T10"},
  {name:"B",problem:"T6",response:"T7",relation:"parallel",bridge:"T6"},
  {name:"C",problem:"T6",response:"T9",relation:"transfer",bridge:"T8",dependsOn:["A"]}]};
test("non-adjacent dependencies and explicit shared questions",()=>{
  const a=chapters(source,plan);
  expect(a.orders.length).toBe(6);
  expect(a.orders.filter(x=>!x.blocked.length).length).toBe(3);
  expect(a.removal[0].directDependents).toEqual(["C"]);
  expect(a.removal[1].orphanProblem).toBeNull();
  expect(a.findings).toEqual([]);
});
test("deletions, moves and duplicates never silently rebind a unit number",()=>{
  const a=chapters(source,plan,doc(opening+"Third. First. Continue. Continue. Second. Return."));
  expect(a.findings.map(f=>f.code)).toContain("REVISION_DEPENDENCY_ORDER");
  expect(a.findings.some(f=>f.code==="ANCHOR_CHANGED" && f.where==="C.bridge")).toBe(true);
  expect(a.findings.some(f=>f.code==="ANCHOR_AMBIGUOUS")).toBe(true);
});
test("flag cycles, reject invented dependencies and missing locations",()=>{
  const change=(patch:object)=>({...plan,works:[{...plan.works[0],...patch},...plan.works.slice(1)]});
  expect(chapters(source,change({dependsOn:["C"]})).findings.map(x=>x.code)).toContain("DEPENDENCY_CYCLE");
  expect(()=>chapters(source,change({dependsOn:["none"]}))).toThrow();
  expect(()=>chapters(source,change({conclusion:"T34"}))).toThrow();
  expect(chapters(source,change({conclusion:""})).findings[0].code).toBe("NO_RETURN");
});
test("larger documents use bounded adjacent swaps",()=>{
  const works=Array.from({length:7},(_,i)=>({...plan.works[1],name:String(i)}));
  expect(chapters(source,{...plan,works}).orders.length).toBe(7);
});