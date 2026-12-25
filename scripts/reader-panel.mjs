// Keep assignments outside the scoring stage. Commit to rubric and scores first.
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
const ok=(v,why)=>{if(!v)throw Error(why)};
const name=v=>typeof v==="string"&&v.trim()===v&&v.length>0;
export const digest=v=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
const sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>sum(a)/a.length;
const columns=rows=>[0,1,2].map(i=>mean(rows.map(r=>r[i])));

export function lockPanel(rubric,raters){
  ok(typeof rubric==="string"&&rubric.trim(),"Missing frozen rubric");
  ok(Array.isArray(raters)&&raters.length>=2,"At least two raters");
  const names=new Set();
  let codes;
  const panels=raters.map(({rater,grades})=>{
    ok(name(rater)&&!names.has(rater),"Duplicate or missing rater");
    names.add(rater);
    ok(Array.isArray(grades)&&grades.length>0,"Empty panel");
    const rows=grades.map(({code,scores,reason})=>{
      ok(name(code)&&typeof reason==="string"&&reason.trim(),"Missing code or reason");
      ok(Array.isArray(scores)&&scores.length===3&&scores.every(x=>Number.isInteger(x)&&x>=0&&x<=2),"Expected three integer scores in 0..2");
      return {code,scores,reason};
    });
    const ids=rows.map(x=>x.code).sort();
    ok(new Set(ids).size===ids.length,"Repeated code");
    if(codes)ok(digest(codes)===digest(ids),"Unmatched response ids");
    codes=ids;
    return {rater,grades:rows};
  });
  return {rubric,raters:panels};
}
export function summarize(frozen,expected,pairs){
  ok(digest(frozen)===expected,"Score lock changed");
  const {raters}=lockPanel(frozen.rubric,frozen.raters);
  const maps=raters.map(r=>new Map(r.grades.map(g=>[g.code,g.scores])));
  const seen=new Set(),used=new Set();
  let agreement=0;
  function side(code){
    ok(!used.has(code)&&maps[0].has(code),"Repeated or unknown assignment");
    used.add(code);
    const rows=maps.map(m=>m.get(code));
    for(let i=0;i<3;i++)if(rows.every(r=>r[i]===rows[0][i]))agreement++;
    return {code,byRater:rows.map(sum),items:columns(rows),total:mean(rows.map(sum))};
  }
  ok(Array.isArray(pairs)&&pairs.length,"No assignments");
  const rows=pairs.map(({id,before,after})=>{
    ok(name(id)&&!seen.has(id),"Repeated or missing pair");
    seen.add(id);
    const x=side(before),y=side(after);
    return {id,before:x,after:y,delta:y.total-x.total};
  });
  ok(used.size===maps[0].size,"Omitted response");
  const describe=k=>({total:mean(rows.map(r=>r[k].total)),items:columns(rows.map(r=>r[k].items))});
  return {rubric_sha256:digest(frozen.rubric),raters:raters.map(x=>x.rater),rows,
    before:describe("before"),after:describe("after"),meanDelta:mean(rows.map(r=>r.delta)),
    higher:rows.filter(r=>r.delta>0).length,lower:rows.filter(r=>r.delta<0).length,
    tied:rows.filter(r=>r.delta===0).length,unanimousItems:[agreement,used.size*3]};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [op,a,b,c,...extra]=process.argv.slice(2);
  const read=p=>JSON.parse(readFileSync(p,"utf8"));
  if(!c||extra.length)throw Error("lock rubric.md grades.json frozen.json | reveal frozen.json digest assignments.json");
  if(op==="lock"){
    const frozen=lockPanel(readFileSync(a,"utf8"),read(b));
    writeFileSync(c,JSON.stringify(frozen,null,2),{flag:"wx",mode:0o600});
    console.log(digest(frozen));
  }else if(op==="reveal"){
    console.log(JSON.stringify(summarize(read(a),b,read(c)),null,2));
  }else throw Error("Choose lock or reveal");
}
