// Offline, unlabelled candidate search. No plan, document names or thesis-specific ids.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { review } from "./intro-review.mjs";

const cues = {
  scene: [/为例|例如|设想|假设|考虑一|设一|场景下|场景中|for example|consider a/i,
    /用户|使用者|服务商|读者|患者|法官|医生|企业|管理者|平台|操作者|users?|operators?/i,
    /希望|面临|协助|需要|负责|要求|旨在|目标|must|need to/i],
  stakes: [/误认|误判|代价|损害|风险|成本|负担|压力|妨碍|危害|严重|迫切|亟需|risk|cost/i,
    /造成|导致|加剧|增加|限制|损失|耗费|影响|浪费|降低了|阻碍|制约|consequence|restrict/i,
    /实际|应用|效率|质量|决策|价值|安全|可靠|公平|可信|performance/i],
  gap: [/然而|尽管|但是|仍然|依然|尚未|还存在|现有|已有|传统|however|existing|despite/i,
    /无法|不能|难以|未能|不足|不够|还需|缺乏|限制|忽略|不可|受限|落后|remain|lack|cannot/i,
    /问题|挑战|瓶颈|局限|缺陷|差距|错误|偏差|gap|limitation/i],
  question: [/本文|本研究|本论文|本工作|我们关注|this (?:paper|thesis)|we (?:ask|study)/i,
    /如何|怎样|何种|能否|能在|旨在|聚焦|围绕|关心|研究内容|研究问题|致力于|[?？]|whether|how to/i,
    /解决|关键|核心|挑战|目的|目标|考察|关注|围绕|方面|角度|aims?/i],
  problem: [/如何|怎样|能否|为何|为什么|[?？]|how|whether/i,
    /难以|问题|挑战|困难|无法|不足|缺少|还需|缺乏|限于|limited|challenge/i,
    /[一二三四五六\d]个问题|挑战[一二三四五]|第[一二三四五]|方面|[①②③]|RQ\d/i],
  response: [/提出|构建|设计|开发|本文研究|研究了|探索了|引入|实现了|本研究|propose|introduce/i,
    /本文|本章|我们|贡献|工作|方法|框架|研究|策略|机制|our |we /i,
    /第一|第二|第三|首先|其次|最后|为此|针对|基于|first|second/i],
  bridge: [/即使|在此基础上|另一方面|前一个|上一|前述|上述|基于此|进一步|除了|进而|一方面|此后|in addition|even if/i,
    /问题|仍|还|然而|除了|若|同时|扩展|需要|依赖|条件|基础|条件下|remains|extends/i,
    /同一|相比|转向|场景|其他|变化|对于|迁移|推广|不同|已有|允许|上下文|从.+到|transfer/i],
};
const words = s => new Set((s.toLowerCase().match(/[a-z]{4,}|[\u4e00-\u9fa5]+/g) || [])
  .flatMap(w=> /^[a-z]/.test(w) ? [w] : Array.from(w.slice(1), (_,i)=>w.slice(i,i+2)))
  .filter(w=>! /^(?:本文|研究|问题|提出|方法|结果|工作|利用|基于|通过|进行|任务|实现|如何|我们|以及|主要|分析|该方|模型|一个|使用|设计|了对|对于|with|this|that|from|into|based|method|paper|propose|study|their)$/.test(w)));

export function extract(packet, limit=3) {
  if (!Number.isInteger(limit) || limit<1 || limit>20) throw Error("Expected 1–20 candidates");
  const { candidates, source_sha256 } = review(packet);
  // Ignore the chapter tour when looking for prose that motivates a method.
  const tour = candidates.findIndex((u,i)=>i>candidates.length*.55 &&
    /(?:^|\d)(?:本文|论文|章节|文章)?(?:组织结构|章节安排|结构安排)|^(?:本论文|本文)共分为/.test(u.text));
  const pool = (tour<0 ? candidates : candidates.slice(0,tour)).filter(u=>
    u.text.length>=10 && !/^(图|表)\s*\d|^第[一二三四五六七八九十\d]+章(?:研究|为|将|介绍|分析)|^chapter \d+\b/i.test(u.text));
  function rank(role, rules) {
    const opening = ["question","gap","scene","stakes"].includes(role);
    return pool.map((u,i)=>{
      const matched = rules.map(r=>u.text.match(r)?.[0]).filter(Boolean);
      const early = i / Math.max(1,pool.length);
      const t = u.text;
      const explicit = {
        problem: /^(?:[•●]|挑战|难点)|提出第.{1,3}个问题|方面.{0,5}需要|困难在于/.test(t),
        response: /^(?:(?:第[一二三四五]|首先|其次|最后)[，,])?本文(?:在|从|将|构建|研究|提出|设计)|这方面工作|针对.+分别提出|研究方法[一二三四]/.test(t),
        question: /本文.{0,14}(?:聚焦|研究内容|关心|围绕|旨在|集中)|总问题/.test(t),
        stakes: /成本|压力|制约|实际应用|代价|造成|损害/.test(t),
        gap: /已有|现有|传统|尽管|但是|仍然|还需/.test(t) && early<.5,
        scene: /为例|典型|在.{1,8}场景|设想/.test(t) && early<.5,
        bridge: /(?:^另一方面|在此基础上|上述研究|前一个|基于上述|^若.{0,22}另|在.{1,24}提升后|从.{1,30}角度|针对上述|从.{1,12}转向)/.test(t),
      }[role];
      const weight = matched.length + (opening ? .75*(1-early) : .05*(1-early))
        + (explicit ? 1.8 : 0)
        - (t.length>250 || /^(?:\(\d\))?实验结果|如表/.test(t) ? 1 : 0)
        + (role==="question" && rules[0].test(u.text) ? .8 : 0)
        + (role==="scene" && rules[0].test(u.text) ? .5 : 0);
      return {...u, matched, weight, explicit};
    }).filter(u=>u.matched.length>=2 || (u.explicit && u.matched.length))
      .sort((a,b)=>b.weight-a.weight).slice(0,limit)
      .map(({weight,...u})=>u);
  }
  const roles=Object.fromEntries(Object.entries(cues).map(([r,rules])=>[r,rank(r,rules)]));
  const links=[];
  // Compare anchors inside this document only. Identical vocabulary is not entailment.
  for (const [a,b] of [["scene","stakes"],["stakes","gap"],["gap","question"],["question","problem"],["problem","response"]]) {
    for (const to of roles[b]) {
      const tokens=words(to.text);
      const options=roles[a].filter(x=>x.id!==to.id).map(x=>({
        from:x.id, to:to.id, relation:a+" -> "+b, shared:[...words(x.text)].filter(t=>tokens.has(t))
      })).sort((x,y)=>y.shared.length-x.shared.length);
      if(options[0]?.shared.length) links.push({...options[0],shared:options[0].shared.slice(0,5)});
    }
  }
  const strategies=[];
  const detect = (kind,rule,check,action)=>{
    const evidence=pool.filter(u=>rule.test(u.text));
    if (kind==="actor" && evidence.length<2) return;
    const hits=evidence.slice(0,limit);
    if(hits.length) strategies.push({kind,hits,check,action});
  };
  detect("actor",/用户|法官|医生|客户|服务商|管理人员|users?|operators?/i,
    "谁要作哪个决定？维持现状有什么损失？","固定决策者，按决策过程引入工作。角色更换时明示新的观测权限。");
  detect("tradeoff",/尽管.+(?:但|仍|却)|虽然.+(?:但|仍|却)|然而.{0,20}(?:仍|却)|一方面.+另一方面|trade.off|although/i,
    "同一个技术选择能否同时解释收益和代价？","并列写出选择带来的收益和它新增的限制，逐项给出对照。");
  detect("dimensions",/(?:维度|方面|角度|层面|挑战).{0,12}(?:包括|分别|展开|工作|研究)|两个维度|多个方面|several aspects/i,
    "每个维度能否回到同一个具体例子？","列出同一对象上的不同失效条件，让结论按同一组维度逐项回答。");
  detect("transfer",/推广到|扩展到|将.+应用于|迁移到|应用场景|从.{2,20}到.{2,20}场景|extend.{0,24}to /i,
    "换场景后多了什么旧方法无法满足的约束？","在切换方法之前，说明旧条件为何消失、仍保留哪个评价标准。");
  return {source_sha256,semantic_review:"UNKNOWN",roles,links,strategies,
    unresolved:Object.keys(roles).filter(r=>!roles[r].length)};
}

// Confirmed mappings may be added without replacing or scoring the automatic candidates.
export function guided(packet, plan) {
  const result=extract(packet);
  const {anchors,findings,works}=review(packet,plan);
  result.annotations={anchors,findings,works};
  return result;
}

export function transfer(ref, target) {
  const routes={actor:["scene","stakes"],tradeoff:["stakes","gap"],dimensions:["question","problem"],transfer:["bridge","response"]};
  return ref.strategies.map(({kind,hits,check,action})=>({
    kind, reference:hits, check, action,
    target:routes[kind].map(role=>({role, candidates:target.roles[role].slice(0,2)})),
    referenceNotes:ref.annotations?.anchors.filter(a=>routes[kind].includes(a.where.split(".").at(-1))),
    targetNotes:target.annotations?.anchors.filter(a=>routes[kind].includes(a.where.split(".").at(-1))),
    status:"REVIEW_REQUIRED"
  }));
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const [file,example,draftPlan,refPlan,extra]=process.argv.slice(2);
  if(!file || extra || (draftPlan && !refPlan)) throw Error("Usage: node scripts/intro-strategy.mjs draft.packet.json [reference.packet.json [draft.plan.json reference.plan.json]]");
  const read=f=>JSON.parse(readFileSync(f,"utf8"));
  const from=(f,plan)=>plan ? guided(read(f),read(plan)) : extract(read(f));
  const result=from(file,draftPlan);
  if(example){
    const ref=from(example,refPlan);
    result.reference_sha256=ref.source_sha256;
    result.transfer=transfer(ref,result);
  }
  console.log(JSON.stringify(result,null,2));
}
