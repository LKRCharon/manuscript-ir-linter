import {test,expect} from "bun:test";
import {compareAnchors} from "../scripts/anchor-regression.mjs";
import {prepareDeepAuditPacket} from "../src/index";
const p=prepareDeepAuditPacket({targetContent:"一个问题。另一个问题。"});
const source_sha256=p.binding.source_sha256;
const v={source_sha256,works:[{bridge:"T1"},{bridge:"T1"},{bridge:"T2"}]};
const a={source_sha256,roles:{bridge:[p.units[0]],gap:[]}};
const b={source_sha256,roles:{bridge:[p.units[1]],gap:[]}};
test("same totals can hide losses and gains, missing labels are distinct",()=>{
 const r=compareAnchors(p,v,a,b);
 expect([r.labels,r.before,r.after,r.lost,r.gained]).toEqual([2,1,1,1,1]);
 expect(r.rows[1].unlabelled).toBe(true);
});
test("reject swapped content, duplicate predictions, and changed bindings",()=>{
 expect(()=>compareAnchors(p,v,a,{...b,source_sha256:"other"})).toThrow();
 for(const bridge of [[p.units[0],p.units[0]],[{...p.units[0],text:"new"}]])
   expect(()=>compareAnchors(p,v,a,{source_sha256,roles:{bridge}})).toThrow();
});