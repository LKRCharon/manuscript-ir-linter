// Inspect claim/evidence pairs in two locally generated MIL packets.
// Retrieval is a reading shortcut. Only author-supplied annotations are compared.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { review } from "./intro-review.mjs";

const resultCue = /\d+\s*(?:条|个|项|篇|例|份|组|次|名).{0,20}(?:只有|其中|比例|共有|占|达到|有\s*\d)|实验(?:结果|表明|显示|验证)|结果(?:表明|显示|说明)|对比发现|观察到(?!的)|提升了|超过了|优于|提高了|显著(?:提升|降低|提高)|we (?:find|show|observe)|outperform|improv(?:es|ed) by/i;
const numbers = text=>new Set(text.match(/\d+(?:\.\d+)?%?/g)??[]);
function terms(text){
  const words=text.normalize("NFKC").toLowerCase().match(/[a-z][a-z\d-]+|[\u4e00-\u9fff]+/g)??[];
  return new Set(words.flatMap(w=>/^[a-z]/.test(w)?[w]:Array.from(w.slice(1),(_,i)=>w.slice(i,i+2)))
    .filter(w=>! /^(?:实验|结果|本文|研究|本章|提出|方法|表明|了本|进行|模型|性能|对于|我们|可以|一个|在实|分别|通过|算法|the|than|for|with|that|from|show|results|this)$/.test(w)));
}

export function evidence(claimPacket,bodyPacket,plan){
  const intro=review(claimPacket), body=review(bodyPacket);
  const key={source_sha256:intro.source_sha256,evidence_sha256:body.source_sha256};
  if(plan!==undefined && (plan?.source_sha256!==key.source_sha256 || plan.evidence_sha256!==key.evidence_sha256))
    throw Error("STALE: regenerate both packets and verify the mappings");
  const source=new Map(intro.candidates.map(x=>[x.id,x]));
  const target=new Map(body.candidates.map(x=>[x.id,x]));
  const candidates=intro.candidates.filter(x=>resultCue.test(x.text) && !/[?？]$/.test(x.text));
  const claims=plan===undefined ? candidates.map(x=>({claim:x.id})) : plan.claims;
  if(!Array.isArray(claims)) throw Error("Provide a claims array");
  const seen=new Set(),freq=new Map();
  const docs=body.candidates.map(u=>{
    const vocab=terms(u.text);
    for(const term of vocab) freq.set(term,(freq.get(term)??0)+1);
    return {u,vocab,values:numbers(u.text)};
  });
  function retrieve(x){
    const vocab=terms(x.text),values=numbers(x.text);
    const scored=[];
    for(const {u,vocab:other,values:nums} of docs){
      if(x.text===u.text || (key.source_sha256===key.evidence_sha256 && u.id===x.id)) continue;
      const shared=[...vocab].filter(t=>other.has(t));
      if(shared.length<2) continue;
      const common=[...values].filter(v=>nums.has(v) && (v.length>1 || v.endsWith("%")));
      const lexical=shared.reduce((sum,t)=>sum+Math.log((docs.length+1)/freq.get(t)),0);
      const score=(lexical+common.length*12)/(1+other.size/90)*(resultCue.test(u.text)||/表\s*\d|对照|消融|评测|实验|数据集|baseline|accuracy/i.test(u.text)?1.3:1);
      const measurement=/(?:表\s*\d+[.\-–]\d+|[\d.]+\s*(?:%|％|个百分点|倍|分\b)|\d+\.\d+\s*(?:个|条|点)|p\s*[<≤])/i.test(u.text);
      scored.push({score,u,measurement,shared:shared.slice(0,8),numbers:common});
    }
    // Keep the lexical leader and reserve space for quantitative traces
    // rather than returning three near-duplicate chapter introductions.
    scored.sort((a,b)=>b.score-a.score);
    const picked=scored.slice(0,1);
    for (const x of scored) {
      if (picked.length>=3) break;
      if (x.measurement && x.score>=scored[0].score*.22 && !picked.some(p=>p.u.section===x.u.section))
        picked.push(x);
    }
    for (const x of scored) {
      if (picked.length>=3) break;
      if (!picked.includes(x)) picked.push(x);
    }
    return picked.map(({score,...item})=>item);
  }
  const findings=[];
  function check(c){
    const x=source.get(c?.claim);
    if(!x || seen.has(c.claim)) throw Error("Unknown or duplicate claim");
    seen.add(c.claim);
    const hits=retrieve(x);
    const pairs=c.evidence??[];
    if(!Array.isArray(pairs)) throw Error("Evidence must be an array");
    const flag=(priority,code,why,action,id)=>findings.push({priority,code,claim:x.id,evidence:id,why,action});
    if(!pairs.length) flag("P1","UNMAPPED_CLAIM","尚未确认这项主张的证据。","在正文中核对表格、样本和条件，记录支持或反驳的原句。");
    const ids=new Set();
    const checked=pairs.map(p=>{
      const y=target.get(p?.unit);
      if(!y || ids.has(p.unit) || (key.source_sha256===key.evidence_sha256 && p.unit===x.id)) throw Error("Invalid evidence unit or self-link");
      ids.add(p.unit);
      if(!["supports","contradicts","unclear"].includes(p.judgment)) throw Error("Expected human judgment");
      if(p.judgment==="contradicts") flag("P0","COUNTEREVIDENCE","标注中有反例或反向结果。","保留反例，收窄结论，分别报告各适用条件。",y.id);
      if(p.judgment==="unclear") flag("P1","UNCERTAIN","标注者尚无法判断支持方向。","回查原表和误差区间，避免直接作肯定结论。",y.id);
      if(clean(x.text)===clean(y.text)) flag("P1","REPEATED_CLAIM","对应位置只是原句重复。","改为指向表、推导或独立观测。",y.id);
      const facets=["unitOfAnalysis","population","metric","baseline","denominator","scope"];
      const compared=[];
      for(const f of facets){
        const a=c[f],b=p[f];
        for(const value of [a,b]) if(value!==undefined && !["string","number"].includes(typeof value)) throw Error("Invalid annotation: "+f);
        if(a===undefined || a==="") continue;
        if(b===undefined || b==="") flag("P1","MISSING_CONTEXT","缺少证据侧标注 "+f,"对照实验定义，标明是否可比。",y.id);
        else {
          compared.push(f);
          if(clean(String(a))!==clean(String(b)))
            flag("P0","CONTEXT_MISMATCH",f+" 对应不同（"+a+" / "+b+"）。","核对是否存在跨组或跨指标外推，无法换算时分开报告。",y.id);
        }
      }
      if(!compared.length) flag("P1","NO_CONTEXT","没有可对照的上下文字段。","至少填写观察单位、指标或样本范围。",y.id);
      return {source:y,annotation:p,compared};
    });
    return {source:x,annotation:c,candidates:hits,checked};
  }
  const results=claims.map(check);
  return {...key,semantic_review:"UNKNOWN",results,findings:findings.sort((a,b)=>a.priority.localeCompare(b.priority)),
    template:{...key,claims:claims.map(c=>({claim:c.claim,evidence:[]}))}};
}
const clean = s=>s.normalize("NFKC").trim();
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const [src,body,plan,extra]=process.argv.slice(2);
  if(!src || !body || extra) throw Error("Usage: node scripts/claim-evidence.mjs intro.packet.json results.packet.json [plan.json]");
  const read=f=>JSON.parse(readFileSync(f,"utf8"));
  console.log(JSON.stringify(evidence(read(src),read(body),plan?read(plan):undefined),null,2));
}
