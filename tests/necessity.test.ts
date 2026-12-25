import {test,expect} from "bun:test";
import {prepareDeepAuditPacket} from "../src/index";
import {necessity} from "../scripts/necessity.mjs";
const ask=[{alternative:"签到表",goal:"到场时间"}];
const run=(targetContent:string)=>necessity(prepareDeepAuditPacket({targetContent}),ask);
test("one objection, three levels of evidence",()=>{
  expect(run("本文提出了一种方法。").checks[0].status).toBe("CHECK_ALTERNATIVE");
  expect(run("签到表可以核对姓名。打印机无法正常工作。").checks[0].status).toBe("EXPLAIN_LIMIT");
  const v=run("现有签到表可以核对姓名。但是无法获知到场时间。");
  expect(v.checks[0].passages[0].map(x=>x.id)).toEqual(["T1","T2"]);
  expect(v.necessity).toBe("UNKNOWN");
});
test("don't join across sections or use code",()=>{
  const r=run("# 会议\n\n签到表可以核对姓名。\n\n## 排程\n\n无法核实到场时间。\n\n~~~\n签到表无法核实到场时间。\n~~~");
  expect(r.checks[0].status).toBe("EXPLAIN_LIMIT");
});
test("empty or malformed objections fail closed",()=>{
  expect(()=>necessity(prepareDeepAuditPacket({targetContent:"hi"}),[{}])).toThrow();
  expect(()=>necessity({})).toThrow();
});
test("a different method sharing a goal cannot supply this limitation",()=>{
  expect(run("我们采用签到表。另一种打卡方案无法获知到场时间。").checks[0].status).toBe("EXPLAIN_LIMIT");
  expect(run("我们采用签到表。无论到场时间早晚，纸上记录都一样。").checks[0].status).toBe("VERIFY_LINK");
});
