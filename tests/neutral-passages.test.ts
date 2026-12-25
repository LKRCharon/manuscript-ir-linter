import {test,expect} from "bun:test";
import {neutral} from "../scripts/neutral-passages.mjs";
import {prepareDeepAuditPacket} from "../src/index";
const doc=prepareDeepAuditPacket({targetContent:"一条观察。另一条观察。",targetTitle:"private-name"});
test("strip metadata, never leak model hints or role assignments",()=>{
 const redacted=neutral(doc);
 expect(redacted.passages).toBe("T1 一条观察。\nT2 另一条观察。");
 expect(neutral({...doc,units:doc.units.map(u=>({...u,heuristic_reason:"leak",section:"secret"}))})).toEqual(redacted);
});
test("reject empty or invalid passage sets and bind the text",()=>{
 expect(()=>neutral({...doc,units:[]})).toThrow();
 expect(()=>neutral({...doc,units:[{...doc.units[0],id:"secret"}]})).toThrow();
 expect(neutral({...doc,units:doc.units.slice(1)}).units_sha256).not.toBe(neutral(doc).units_sha256);
});
