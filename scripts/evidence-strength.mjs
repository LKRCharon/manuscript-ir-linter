import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {evidence} from "./claim-evidence.mjs";
import {review} from "./intro-review.mjs";

const kinds={
  intervention:/消融|去掉|去除|干预实验|对照组|实验组|打乱|随机分配|ablation|randomized/i,
  human:/人工评|人工打分|人工标注者|人工比较|人工判断|人工排序|人类评|标注员|human evaluation/i,
  table:/表\s*\d+[.\-–]\d+|图\s*\d+[.\-–]\d+|table\s+\d+/i,
  number:/\d+(?:\.\d+)?\s*(?:%|％|个百分点|倍|\/\s*\d+)|(?:提升|下降|高出|降低)(?:了)?\s*[\d.]+/i,
  result:/实验表明|实验结果|对比发现|提高了|提升了|优于|表明|表现出|we found|outperform/i,
  method:/设计|提出|架构|构造|定义|框架|引入|模型|propose/i
};
const tags=t=>Object.keys(kinds).filter(k=>kinds[k].test(t));
const concrete=signals=>signals.some(s=>["intervention","human","table","number"].includes(s));
const tokens=s=>new Set((s.normalize("NFKC").toLowerCase().match(/[a-z][a-z0-9-]{2,}|[\u4e00-\u9fa5]+/g)||[])
  .flatMap(w=>/^[a-z]/.test(w)?[w]:Array.from(w.slice(1),(_,i)=>w.slice(i,i+2)))
  .filter(w=>!/^(生成|一个|提出|进行|任务|结果|表明|显著|提高|本文|研究|实验|方法|本章|模型|性能|通过|使得|提升|能力|可以|能够|高了|升了|基线|学习|语言|数据|使用|以及|中的|方面|的方|的模|the|and|our|for)$/.test(w)));
export function caution(claim,passage){
  const signals=tags(passage),questions=[];
  if(!concrete(signals))questions.push("LOOK_FOR_OBSERVATIONS");
  if(/导致|归因|引起|因果|使得|causes?|due to/i.test(claim)&&!signals.includes("intervention"))questions.push("CHECK_CAUSAL_DESIGN");
  if(/成本|高效|效率|开销|耗时|faster/i.test(claim)&&!/(?:成本|耗时|内存|显存|费用|延迟|吞吐|时间|预算|秒|latency|runtime)/i.test(passage))questions.push("CHECK_COST");
  if(/流畅|连贯|自然度|偏好|fluency/i.test(claim)&&!signals.includes("human"))questions.push("CHECK_PROXY");
  if(/显著|significant/i.test(claim)&&!/(?:置信区间|p\s*[=<≤]|显著性检验|confidence interval)/i.test(passage))questions.push("CHECK_UNCERTAINTY");
  return {signals,questions,status:"UNKNOWN"};
}
export function strength(intro,body,plan){
  const base=evidence(intro,body,plan);
  const pool=review(body).candidates.filter(x=>concrete(tags(x.text))).map(u=>({u,t:tokens(u.text)}));
  const reviewRows=base.results.map(({source,candidates})=>{
    const keys=tokens(source.text);
    const hits=candidates.map(({u})=>({...u,...caution(source.text,u.text)}));
    const extensions=[];
    for(const {u,t} of pool){
      if(u.text===source.text||hits.some(h=>h.id===u.id))continue;
      const overlap=[...keys].filter(k=>t.has(k));
      const named=overlap.filter(k=>/^[a-z]/.test(k));
      if(overlap.length<2&&!named.length)continue;
      const details=caution(source.text,u.text);
      const weight=(overlap.length+named.length*2)/(1+t.size/100)*
        (details.signals.some(k=>k==="intervention"||k==="human")?1.5:1);
      extensions.push({...u,...details,overlap,weight});
    }
    const picked=[];
    for(const item of extensions.sort((a,b)=>b.weight-a.weight)){
      if(!picked.some(x=>x.section===item.section))picked.push(item);
      if(picked.length===3)break;
    }
    return {source,hits,additional: picked.map(({weight,...x})=>x),support:"UNKNOWN"};
  });
  return {source_sha256:base.source_sha256,evidence_sha256:base.evidence_sha256,findings:base.findings,reviewRows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const read=p=>JSON.parse(readFileSync(p,"utf8"));
  console.log(JSON.stringify(strength(...process.argv.slice(2,5).map(read)),null,2));
}