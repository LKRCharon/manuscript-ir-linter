import {test,expect} from "bun:test";
import {caution,strength} from "../scripts/evidence-strength.mjs";
import {prepareDeepAuditPacket} from "../src/index";
test("do not equate restatement or a proxy with support",()=>{
 const a=caution("该模块使得生成流畅性显著提升，成本下降。","我们提出分类模块。");
 expect(a.questions).toEqual(["LOOK_FOR_OBSERVATIONS","CHECK_CAUSAL_DESIGN","CHECK_COST","CHECK_PROXY","CHECK_UNCERTAINTY"]);
 expect(caution("流畅度升高","指标提高了20%。").questions).toContain("CHECK_PROXY");
 expect(caution("结果改善","消融实验见表 2.3。").status).toBe("UNKNOWN");
});
test("carry the denominator check through without blessing an observation",()=>{
 const doc=(targetContent:string)=>prepareDeepAuditPacket({targetContent});
 const i=doc("实验结果表明，信息抽取准确率提升了。"),b=doc("表 3.1 报告信息抽取准确率。");
 const r=strength(i,b,{source_sha256:i.binding.source_sha256,evidence_sha256:b.binding.source_sha256,claims:[{claim:"T1",denominator:5,evidence:[{unit:"T1",judgment:"supports",denominator:10}]}]});
 expect(r.findings.some(x=>x.code==="CONTEXT_MISMATCH")).toBe(true);
 expect(r.reviewRows[0].support).toBe("UNKNOWN");
});