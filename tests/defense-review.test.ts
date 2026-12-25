import {expect,test} from "bun:test";
import {prepareDeepAuditPacket} from "../src/index";
import {dossier,prepare,review} from "../scripts/defense-review.mjs";
const packet=(targetContent:string)=>prepareDeepAuditPacket({targetContent});
const intro=packet("申请人数超过礼堂座位总数。");
const results=packet("实际到场人数低于座位总数。");
const source=dossier(intro,results,["A","B"]);
function sample(){
  const form=prepare(source).template;
  Object.assign(form,{thesis:"容量",reason:"未区分",removal:"失去对照",verdict:"revise"});
  Object.assign(form.objections[0],{severity:"major",claim:"超员",question:"都出席吗？",
    concession:"已列人数",counterexample:"缺席",decider:"核对入场记录",
    evidence:[{doc:"I",id:"T1",quote:"申请人数超过礼堂座位总数"},{doc:"E",id:"T1",quote:"实际到场人数低于座位总数"}]});
  return form;
}
test("keep identical ids separate across manuscript and evidence",()=>{
  const result=review(source,sample());
  expect(result.rows[0].evidence.map(c=>c.doc)).toEqual(["I","E"]);
  expect(result.semantic_support).toBe("UNKNOWN");
  expect(()=>review(dossier(results,intro,["A","B"]),sample())).toThrow(/Stale/);
  expect(()=>review(dossier(intro,results,["B","A"]),sample())).toThrow(/Stale/);
  expect(()=>dossier(intro,intro,["A","B"])).toThrow();
});
test("reject empty concessions, fake text, misplaced objections and repeated questions",()=>{
  for(const mutate of [
    (q:any)=>q.evidence.reverse(),(q:any)=>q.evidence[1].quote="申请人数超过礼堂座位总数",
    (q:any)=>q.decider=" ",(q:any)=>q.concession="",(q:any)=>q.target="A>B",
    (q:any)=>q.id="Q2",(q:any)=>q.counterexample=""]){
    const f=sample();mutate(f.objections[0]);expect(()=>review(source,f)).toThrow();
  }
  const f=sample();f.objections.push({...f.objections[0],id:"Q2"});expect(()=>review(source,f)).toThrow();
});
