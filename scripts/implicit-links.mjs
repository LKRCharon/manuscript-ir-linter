// Local bridge retrieval. No supervision from prior bridge annotations.
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {review} from "./intro-review.mjs";

const vocabulary=s=>new Set((s.normalize("NFKC").toLowerCase().match(/[a-z]{3,}|[\u4e00-\u9fff]+/gu)??[])
  .flatMap(w=>/^[a-z]/.test(w)?[w]:Array.from(w.slice(1),(_,i)=>w.slice(i,i+2)))
  .filter(w=>!/^(本文|研究|方法|我们|使用|一个|提出|通过|技术|模型|问题|工作|进行|生成|基础|分别|中的|能力|过程|任务|具体|为了|方法|the|this|and|for|our|with)$/.test(w)));
const intersect=(a,b)=>[...a].filter(w=>b.has(w));
const rules=[
  ["dimensions",/两个角度|三个角度|两个方面|不同方面|分别是|从.{2,30}和.{2,24}入手|与.{1,10}两个|分别从|既要.+也要|一方面.+另一方面|在.{2,10}方面[,，].{0,20}(?:除了|还需)/],
  ["carry",/上述研究|前[一两]个|前[一两]项研究|之前研究|在此基础|已有研究.{1,15}可以为|前述|preceding|building on/i],
  ["switch",/另一方面|相比|与.{2,40}不同|推广到|还需要|转向|从.{1,22}扩展到|除了.{1,32}还|若.{1,25}(?:其他|仍然)|instead|unlike/i],
  ["residual",/无法|难以|不足|不再适用|不能|却|更广泛|仅凭|仍需|局限|cannot|insufficient/i],
  ["joint",/上述挑战|上述环节|上述问题|上述三个|兼顾|同时|以及|既.{0,24}也|两者|二者|同一|both/i],
  ["rationale",/为.{1,28}提供|有助于|使得|考虑到|鉴于此|因此|针对|以便|进而|therefore/i]
];
const prompt={
  dimensions:"两项工作对应同一目标的哪些不同要求？只满足一项会留下什么问题？",
  carry:"前章究竟给后章提供了数据、方法，还是评价标准？删去前章后什么会失效？",
  switch:"保留了哪个判断目标？改变哪些可见信息或约束后必须重做判断？",
  residual:"哪种情况下前章结论不足以回答后章问题？",
  joint:"若打乱两章，哪一步论证需要补写？",
  rationale:"什么证据支持把这项工作放在这里？",
  lexical:"共同术语能否换成一句包含具体条件和变化的过渡？"
};
function features(u){
  const text=u.text;
  const signals=rules.filter(([,r])=>r.test(text)).map(([name])=>name);
  const score=signals.reduce((s,k)=>s+({dimensions:3,carry:3,switch:2,residual:1,joint:1,rationale:1}[k]),0)
    + Number(/上述研究|研究的基础|从.{1,12}角度|方面[,，]既要|既无法|若.{1,30}其他|从.{1,10}方面展开/.test(text))*2
    - Number(/实验(?:结果|表明)|提高了|数据集上/.test(text))*2;
  return {...u,signals,score,words:vocabulary(text)};
}
function visible({id,section,text,signals},side={}){
  return {id,section,text,signals,...side,ask:prompt[signals[0]??"lexical"]};
}
function corpus(packet){
  return review(packet).candidates.filter(u=>u.text.length>=9 && !/^(?:图|表)\s*\d|^第[一二三四五六七八九十\d]+章|^chapter \d/i.test(u.text)).map(features);
}
export function links(packet,anchors,body){
  const data=review(packet);
  const pool=corpus(packet);
  const result={source_sha256:data.source_sha256,relation:"UNKNOWN",
    automatic:pool.filter(u=>u.score>=2).sort((a,b)=>b.score-a.score).slice(0,3).map(u=>visible(u))};
  if(anchors===undefined)return result;
  if(anchors.source_sha256!==result.source_sha256)throw Error("STALE anchors");
  const {responses}=anchors;
  if(!Array.isArray(responses)||responses.length<2||new Set(responses).size!==responses.length)throw Error("Choose distinct response ids");
  const query=responses.map(id=>{
    const u=data.candidates.find(x=>x.id===id);
    if(!u)throw Error("Unknown response "+id);
    return features(u);
  });
  if(body){
    result.body_sha256=review(body).source_sha256;
    const target=corpus(body);
    result.trace=query.map(q=>{
      const ranked=target.map(u=>({u,terms:intersect(q.words,u.words)}))
        .filter(x=>x.terms.length>=2 && x.u.text!==q.text)
        .sort((a,b)=>b.terms.length/(30+b.u.words.size)-a.terms.length/(30+a.u.words.size));
      const hit=ranked[0];
      return {response:q.id,passage:hit?{id:hit.u.id,text:hit.u.text,section:hit.u.section,terms:hit.terms}:null};
    });
  }
  result.pairs=query.slice(1).map((r,i)=>{
    const l=query[i];
    const diff=(a,b)=>new Set([...a].filter(w=>!b.has(w)));
    const A=diff(l.words,r.words),B=diff(r.words,l.words);
    const ranks=[];
    for(const u of pool){
      const left=intersect(u.words,A),right=intersect(u.words,B);
      const both=left.length && right.length;
      const endpoint=u.id===l.id||u.id===r.id;
      // An endpoint can itself state a connection. Never use its self-overlap.
      if(endpoint&&!u.signals.some(k=>["carry","switch","dimensions"].includes(k)))continue;
      if(!both && (u.score<2||!(left.length+right.length)))continue;
      // A broad survey sentence can outscore the actual link. Reserve room for
      // transitions that name an evaluation limit or a concrete change of setting.
      const moves=/推广到|不再适用|上述挑战|还需要.{1,16}以适应|既无法/.test(u.text);
      const weight=u.score+(moves?3:0)+(endpoint?0:Math.min(3,left.length)+Math.min(3,right.length)+(both?2:0));
      ranks.push({weight,candidate:visible(u,{left:endpoint&&u.id===l.id?[]:left,right:endpoint&&u.id===r.id?[]:right,endpoint})});
    }
    const ranked=ranks.sort((a,b)=>b.weight-a.weight).map(x=>x.candidate);
    // Include an independent discourse cue if it connects to either endpoint.
    const chosen=ranked.slice(0,3);
    const extra=ranked.find(x=>result.automatic.some(a=>a.id===x.id) && !chosen.includes(x));
    if(extra && chosen.length===3 && !chosen.some(x=>result.automatic.some(a=>x.id===a.id)))
      chosen[2]=extra;
    return {left:l.id,right:r.id,shared:intersect(l.words,r.words),status:"REVIEW_REQUIRED",candidates:chosen};
  });
  return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const read=p=>p?JSON.parse(readFileSync(p,"utf8")):undefined;
  console.log(JSON.stringify(links(...process.argv.slice(2,5).map(read)),null,2));
}
