import {test,expect} from "bun:test";
import {grade,totals} from "../scripts/intro-benchmark.mjs";
import {prepareDeepAuditPacket} from "../src/index";
const packet=prepareDeepAuditPacket({targetContent:"房间不够。时间太短。人手不足。"});
const a={stakes:"T1",gap:"T2",bridge:null},b={...a,gap:"T3"};
const c={stakes:["T2","T1"],gap:["T2"],bridge:["T1"]};
test("disagreement, rank, abstention and false leads have separate denominators",()=>{
 const v=totals(grade(packet,a,b,c)).model.all;
 expect(v.annotatorA).toEqual([2,2]);expect(v.annotatorB).toEqual([1,2]);
 expect(v.agreedTop1).toEqual([0,1]);expect(v.agreedTop3).toEqual([1,1]);
 expect(v.predictionsOnBothEmpty).toEqual([1,1]);
});
test("reject ids outside the corpus and inflated candidate sets",()=>{
 for(const gap of [["T9"],["T1","T1"],["T1","T2","T3","T4"]])
  expect(()=>grade(packet,a,b,{...c,gap})).toThrow();
 expect(()=>grade(packet,{...a,stakes:"T0"},b,c)).toThrow();
});
