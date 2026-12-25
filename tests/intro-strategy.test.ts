import {test, expect} from "bun:test";
import {extract, guided, transfer} from "../scripts/intro-strategy.mjs";
import {prepareDeepAuditPacket} from "../src/index";
const packet=prepareDeepAuditPacket({targetContent:"# 文稿\n\n例如，用户需要核对课程。用户若错过报名便会增加成本。已有方法仍然无法判断课程是否可用。本文关心如何解决选课问题。本文提出选课判断方法。"});
test("rank locatable candidates without a plan, do not infer truth",()=>{
  const r=extract(packet);
  expect(r.roles.scene[0].id).toBe("T1");
  expect(r.roles.question[0].id).toBe("T4");
  expect(r.semantic_review).toBe("UNKNOWN");
  expect(r.strategies[0].kind).toBe("actor");
  for(const role of Object.values(r.roles)) expect(role.length).toBeLessThanOrEqual(3);
});
test("unmatched roles remain empty and no score is emitted",()=>{
  const empty=extract(prepareDeepAuditPacket({targetContent:"No result."}));
  expect(empty.unresolved.length).toBe(7);
  expect(transfer(extract(packet),empty)[0].target[0].candidates).toEqual([]);
  expect(transfer(extract(packet),empty)[0].status).toBe("REVIEW_REQUIRED");
});
test("manual notes stay separate from the unlabelled ranking",()=>{
  const plan={source_sha256:packet.binding.source_sha256,scene:"T2",stakes:"T2",gap:"T3",question:"T4",works:[{name:"选课",problem:"T3",response:"T5"}]};
  const r=guided(packet,plan);
  expect(r.roles).toEqual(extract(packet).roles);
  expect(transfer(r,r)[0].targetNotes[0].unit).toBe("T2");
  expect(()=>guided(packet,{...plan,source_sha256:"old"})).toThrow();
});
test("do not turn a table-of-contents summary or fenced code into responses",()=>{
  const r=extract(prepareDeepAuditPacket({targetContent:"# A\n\n第三章介绍本文提出的一种系统性新方法。\n\n```\n本文提出多项新方法。\n```"}));
  expect(r.roles.response).toEqual([]);
});