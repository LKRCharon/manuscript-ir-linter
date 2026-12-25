import { expect, test } from "bun:test";
import { prepareDeepAuditPacket } from "../src/index";
import { review } from "../scripts/intro-review.mjs";
const packet = prepareDeepAuditPacket({ targetContent: "# Title\n\nWho? Cost. Gap. Question? A. Bridge. B." });
const plan = {source_sha256: packet.binding.source_sha256, scene:"T1", stakes:"T2", gap:"T3",
  question:"T4", works:[{name:"A", problem:"T3", response:"T5"},
    {name:"B", problem:"T6", response:"T7", bridge:"T6", relation:"transfer"}]};
test("template carries locators and never invents a mapping", () => {
  const t = review(packet);
  expect(t.scene).toBe("");
  expect(t.candidates[0].text).toBe("Who?");
  expect(review(packet, plan)).toMatchObject({findings: [], semantic_review:"UNKNOWN"});
});
test("do not require a chronological dependency for parallel work", () => {
  const w = { ...plan.works[1], response:"T5", bridge:"T4", problem:"T4" };
  const check = (relation: string) => review(packet, { ...plan, works:[
    {...plan.works[0], response:"T7"}, {...w, relation}]}).findings;
  expect(check("parallel")).toEqual([]);
  expect(check("dependency")[0].code).toBe("DEPENDENCY_ORDER");
});
test("missing bridge and late question are prompts only", () => {
  const a = review(packet, {...plan, question:"T7", works:[plan.works[0],{...plan.works[1],bridge:""}]});
  expect(a.findings.map((x:{code:string})=>x.code)).toEqual(["LATE_QUESTION","UNMAPPED"]);
});
test("reject stale, invented, duplicate and non-target anchors", () => {
  expect(()=>review(packet,{...plan,source_sha256:""})).toThrow("STALE");
  expect(()=>review(packet,{...plan,scene:"T99"})).toThrow();
  expect(()=>review({...packet,mode:"adapt"},plan)).toThrow();
  expect(()=>review({...packet,units:[...packet.units,packet.units[0]]},plan)).toThrow();
  expect(()=>review({...packet,units:packet.units.map(u=>({...u,block_kind:"code"}))},plan)).toThrow();
});
test("separate a late bridge from a late problem", () => {
  const result = review(packet, {...plan,works:[plan.works[0],{...plan.works[1],
    problem:"T7", bridge:"T7",response:"T6"}]});
  expect(result.findings.map((x:{code:string})=>x.code)).toEqual(["RESPONSE_FIRST","LATE_BRIDGE"]);
  expect(result.works[1].relation).toBe("transfer");
});
