import {test,expect} from "bun:test";
import {lockPanel,digest,summarize} from "../scripts/reader-panel.mjs";
function grades(rater:string,n:number){
 return {rater,grades:[{code:"L",scores:[0,n,1],reason:"partial"},{code:"R",scores:[1,2,2],reason:"almost"}]};
}
const a=grades("one",1),b=grades("two",2);
b.grades.reverse();
const f=lockPanel("rubric",[a,b]);
const ids=[{id:"1",before:"L",after:"R"}];
test("pair by code and count disagreement at the item level",()=>{
 const s=summarize(f,digest(f),ids);
 expect(s.meanDelta).toBe(2.5);
 expect(s.unanimousItems).toEqual([5,6]);
 expect(s.higher).toBe(1);
});
test("no stale grades or hidden omissions",()=>{
 expect(()=>summarize({...f,rubric:"changed"},digest(f),ids)).toThrow();
 expect(()=>summarize(f,digest(f),[{id:"1",before:"L",after:"L"}])).toThrow();
 expect(()=>lockPanel("v1",[a,a])).toThrow();
 expect(()=>lockPanel("v1",[a,grades("two",3)])).toThrow();
 expect(()=>lockPanel("v1",[a,{...b,grades:b.grades.slice(1)}])).toThrow();
});
