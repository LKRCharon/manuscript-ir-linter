import {test,expect} from "bun:test";
import {prepareDeepAuditPacket} from "../src/index";
import {evidence} from "../scripts/claim-evidence.mjs";
const doc=(targetContent:string)=>prepareDeepAuditPacket({targetContent});
const intro=doc("实验结果表明，分层抽样提高了分类准确率。");
const body=doc("表 2 给出分层抽样条件下的分类准确率和方差。整体平均值没有增加。");
const plan={source_sha256:intro.binding.source_sha256,evidence_sha256:body.binding.source_sha256};
function check(meta:object){
  return evidence(intro,body,{...plan,claims:[{claim:"T1",metric:"正确率",denominator:30,
    evidence:[{unit:"T1",judgment:"supports",metric:"正确率",denominator:30,...meta}]}]});
}
test("candidate retrieval never implies support",()=>{
  const q=evidence(intro,body);
  expect(q.results[0].candidates[0].u.id).toBe("T1");
  expect(q.findings[0].code).toBe("UNMAPPED_CLAIM");
  expect(check({}).semantic_review).toBe("UNKNOWN");
});
test("distinguish contradictory and mismatched annotations",()=>{
  expect(check({metric:"召回率",denominator:12}).findings.map(x=>x.code)).toEqual(["CONTEXT_MISMATCH","CONTEXT_MISMATCH"]);
  expect(check({judgment:"contradicts"}).findings[0].code).toBe("COUNTEREVIDENCE");
  expect(check({metric:undefined}).findings[0].code).toBe("MISSING_CONTEXT");
});
test("reject invented evidence, duplicated claims, stale packets and self references",()=>{
  expect(()=>check({unit:"T9"})).toThrow();
  expect(()=>evidence(intro,body,{...plan,claims:[{claim:"T1"},{claim:"T1"}]})).toThrow();
  expect(()=>evidence(intro,doc("Changed."),plan)).toThrow();
  expect(()=>evidence(intro,intro,{...plan,evidence_sha256:plan.source_sha256,claims:[{claim:"T1",evidence:[{unit:"T1"}]}]})).toThrow();
});