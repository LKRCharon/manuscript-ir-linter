import {expect, test} from "bun:test";
import {compare} from "../scripts/intro-compare.mjs";
import {review} from "../scripts/intro-review.mjs";
import {prepareDeepAuditPacket} from "../src/index";
const packet = prepareDeepAuditPacket({targetContent:"# Title\n\nWho? Cost. Gap. Question? A. Bridge. B."});
const plan = {source_sha256:packet.binding.source_sha256,scene:"T1",stakes:"T2",gap:"T3",question:"T4",
  works:[{name:"A",problem:"T3",response:"T5"},{name:"B",relation:"transfer",problem:"T6",bridge:"T6",response:"T7"}]};
const ref = review(packet, plan);
test("compare rhetorical functions without padding or pairing the works",()=>{
  const target = review(packet,{...plan,stakes:"",works:[plan.works[0]]});
  const md = compare(ref,target);
  expect(md).toContain("（未标注）");
  expect(md.match(/迁移 · /g)?.length).toBe(1);
  expect(md).toContain("T6】Bridge.");
  expect(md).not.toContain("/100");
});
test("escape source Markdown in table cells and reject raw packets",()=>{
  const doc = {...ref,anchors:ref.anchors.map(a=>({...a,text:"[x](url)|a\nb<script>"}))};
  const result = compare(doc,ref);
  expect(result).toContain("\\[x\\](url)\\|a b&lt;script&gt;");
  expect(()=>compare(packet,ref)).toThrow();
  expect(()=>compare({...doc,anchors:[...doc.anchors,...doc.anchors]},ref)).toThrow();
});