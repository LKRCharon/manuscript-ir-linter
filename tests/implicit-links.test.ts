import {test,expect} from "bun:test";
import {prepareDeepAuditPacket} from "../src/index";
import {links} from "../scripts/implicit-links.mjs";
const doc=(targetContent:string)=>prepareDeepAuditPacket({targetContent});
const intro=doc("我们选择水质采样站点。水质采样决定污染预警的覆盖范围。我们建立污染预警系统。");
const anchors={source_sha256:intro.binding.source_sha256,responses:["T1","T3"]};
test("recover an unstated link without discourse markers",()=>{
 const out=links(intro,anchors,doc("污染预警系统配置见附录。"));
 expect(out.pairs[0].candidates[0].id).toBe("T2");
 expect(out.trace[1].passage.id).toBe("T1");
 expect(out.relation).toBe("UNKNOWN");
 expect(out.automatic).toEqual(links(intro).automatic);
});
test("no inferred dependency when there is no overlap",()=>{
 const q=doc("雨量计布设在城市西部。单车停靠集中在公园。");
 expect(links(q,{source_sha256:q.binding.source_sha256,responses:["T1","T2"]}).pairs[0].candidates).toEqual([]);
});
test("reject duplicate, stale and missing ids",()=>{
 for(const bad of [{responses:["T1","T1"]},{source_sha256:"x"},{responses:["T1","T88"]}])
   expect(()=>links(intro,{...anchors,...bad})).toThrow();
});
