import {test,expect} from "bun:test";
import {prepareDeepAuditPacket} from "../src/index";
import {task,verify} from "../scripts/semantic-review.mjs";
const p=prepareDeepAuditPacket({targetContent:"报名人数超过了座位数量。实际到场人数少于座位数量。"});
const answer=()=>{
 const r=task(p).template;
 for(const row of r.answers)Object.assign(row,{claim:"需核实",reason:"缺口未标明",alternative:"按到场人数",revision:"补上时间范围"});
 Object.assign(r.answers[0],{status:"explicit",evidence:[{id:"T1",quote:"报名人数",side:"support"}]});
 return r;
};
test("location and semantic support remain separate",()=>{
 const v=verify(p,answer());
 expect(v.rows[0].evidence[0].start).toBe(0);
 expect(v.semantic_support).toBe("UNKNOWN");
 expect(v.rows[1].review).toBe("REQUIRED");
});
test("reject wrong quotes, swapped locations and stale boundaries",()=>{
 for(const patch of [{quote:"报名已截止"},{id:"T2"},{id:"E1"},{quote:"报"},{side:"other"}]){
   const r=answer();Object.assign(r.answers[0].evidence[0],patch);
   expect(()=>verify(p,r)).toThrow();
 }
 expect(()=>verify({...p,units:p.units.slice(1)},answer())).toThrow(/STALE/);
});
test("abstention requires reasons and conflicting evidence has two sides",()=>{
 const r=answer();r.answers[0].status="conflict";
 expect(()=>verify(p,r)).toThrow();
 r.answers[0].evidence.push({id:"T2",quote:"到场人数",side:"challenge"});
 expect(verify(p,r).rows[0].evidence.length).toBe(2);
 r.answers[1].alternative="";
 expect(()=>verify(p,r)).toThrow();
});
test("no missing or duplicate obligations",()=>{
 const r=answer();r.answers.pop();
 expect(()=>verify(p,r)).toThrow();
 r.answers.push(r.answers[0]);expect(()=>verify(p,r)).toThrow();
});
