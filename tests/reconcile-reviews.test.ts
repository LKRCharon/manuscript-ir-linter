import {test,expect} from "bun:test";
import {task} from "../scripts/semantic-review.mjs";
import {reconcile,markdown} from "../scripts/reconcile-reviews.mjs";
import {prepareDeepAuditPacket} from "../src/index";
const p=prepareDeepAuditPacket({targetContent:"已登记的人数增加。实际到场人数减少。"});
function make(){
 const a=task(p).template;
 for(const row of a.answers)Object.assign(row,{status:"explicit",claim:"<img>登记增加",reason:"对比登记",alternative:"实到未核",revision:"补充实到",evidence:[{id:"T1",quote:"登记的人数",side:"support"}]});
 return a;
}
test("match by role, surface opposing evidence and escape model text",()=>{
 const b=make();b.answers.reverse();
 Object.assign(b.answers[0],{status:"conflict",evidence:[{id:"T1",quote:"登记的人数",side:"challenge"},{id:"T2",quote:"到场人数",side:"support"}]});
 const c=reconcile(p,make(),b);
 expect(c.rows[3].flags).toContain("OPPOSITE_USE");
 expect(c.rows[3].opposite).toEqual(["T1"]);
 expect(markdown(c)).not.toContain("<img>");
});
test("matching evidence is never a truth vote and both inputs must validate",()=>{
 const b=make();
 expect(reconcile(p,b,b).semantic_support).toBe("UNKNOWN");
 b.answers[2].evidence[0].quote="篡改的句子";
 expect(()=>reconcile(p,make(),b)).toThrow();
});
