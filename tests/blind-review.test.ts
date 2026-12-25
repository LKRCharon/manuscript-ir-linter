import {test,expect} from "bun:test";
import {split,mask,lock,reveal} from "../scripts/blind-review.mjs";
const input=Array.from({length:7},(_,i)=>({id:"id"+i,before:"初"+i,after:"改"+i,author:"hidden"}));
const {forms,key}=split(input);
const answers=forms.map(f=>f.map(x=>({code:x.code,answers:["未说明","并列","仅限本任务"],reader:"hidden"})));
const blind=mask(forms,answers);
const grades=blind.map(x=>({code:x.code,scores:[1,2,0],reason:"第三题无依据"}));
const frozen=lock(blind,grades);
test("no allocation metadata, one version per form and pair",()=>{
 expect(Object.keys(forms[0][0]).sort()).toEqual(["code","questions","text"]);
 expect(JSON.stringify(blind)).not.toContain("hidden");
 for(const f of forms){
  expect(new Set(f.map(x=>x.text.slice(1))).size).toBe(7);
  expect([3,4]).toContain(f.filter(x=>x.text.startsWith("初")).length);
 }
 expect(reveal(key,forms,blind,frozen).every(r=>r.delta.every(x=>x===0))).toBe(true);
});
test("reject duplicate, missing, invalid and stale records",()=>{
 expect(()=>split([...input,input[0]])).toThrow();
 expect(()=>mask(forms,[answers[0]])).toThrow();
 expect(()=>mask(forms,[answers[0],answers[0]])).toThrow();
 expect(()=>lock(blind,grades.map(x=>({...x,scores:[1,3,1]})))).toThrow();
 expect(()=>reveal(key,forms,blind.slice(1),frozen)).toThrow();
 const changed=structuredClone(forms);
 changed[0][0].text="changed";
 expect(()=>reveal(key,changed,blind,frozen)).toThrow();
});
test("pair after minus before by code, independent of answer order",()=>{
 const g=grades.map(x=>({...x,scores:key.find(k=>k.code===x.code).version==="after"?[1,0,2]:[2,0,0]})).reverse();
 expect(reveal(key,forms,blind,lock(blind,g))[0].delta).toEqual([-1,0,2]);
});
