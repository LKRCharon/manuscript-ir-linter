import {expect,test} from "bun:test";
import {prepareDeepAuditPacket as packet} from "../src/index";
import {dossier,prepare} from "../scripts/defense-review.mjs";
import {questions,hearing} from "../scripts/defense-reply.mjs";
const source=dossier(packet({targetContent:"申请人数超过礼堂座位总数。"}),packet({targetContent:"实际到场人数低于座位总数。"}),["A","B"]);
function sample(){
  const f=prepare(source).template;
  Object.assign(f,{thesis:"容量",reason:"未区分",removal:"失去对照",verdict:"revise"});
  Object.assign(f.objections[0],{severity:"major",claim:"超员",question:"都出席吗？",
    concession:"已列人数",counterexample:"缺席",decider:"核对入场记录",
    evidence:[{doc:"I",id:"T1",quote:"申请人数超过礼堂座位总数"}]});
  const response=questions(source,[f]).template;
  response.thesis="报名压力";
  Object.assign(response.replies[0],{action:"narrow",answer:"只能说明报名人数",remaining:"出席",next:"复核",
    evidence:structuredClone(f.objections[0].evidence),irrelevant:"PRIVATE"});
  return {f,response};
}
test("only allowlisted fields reach the second examiner",()=>{
  const {f,response}=sample();
  const packet=hearing(source,[f],response);
  const text=JSON.stringify(packet.cases);
  for(const word of ["major","revise","PRIVATE","失去对照","action"])expect(text).not.toContain(word);
  response.replies[0].answer="另一答案";
  expect(hearing(source,[f],response).template.binding).not.toBe(packet.template.binding);
});
test("reject stale cases, duplicate forms and missing replies",()=>{
  const {f,response}=sample();
  expect(()=>questions(source,[f,f])).toThrow();
  const old=structuredClone(f);old.objections[0].decider="改变";
  expect(()=>hearing(source,[old],response)).toThrow();
  response.replies=[];
  expect(()=>hearing(source,[f],response)).toThrow();
});
test("defending an original claim needs result evidence",()=>{
  const {f,response}=sample();
  response.replies[0].action="defend";
  expect(()=>hearing(source,[f],response)).toThrow();
  response.replies[0].evidence.push({doc:"E",id:"T1",quote:"实际到场人数低于座位总数"});
  expect(hearing(source,[f],response).cases.length).toBe(1);
});
