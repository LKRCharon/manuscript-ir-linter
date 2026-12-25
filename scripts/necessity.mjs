// An objection is a reading task, never a verdict on novelty.
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {review} from "./intro-review.mjs";

const limits=/要求较高|较高的要求|亟待|仍是|不能|不足|无法|难以|仍需|并不能|不再|局限|仍然|落后|遗漏|不够|有限|缺陷|需要明确|受限|瓶颈|脆弱|不适用|并不|却可能|cannot|fails? to|limited/i;
const harm=/限制了|制约|平衡|亟需|迫切|失误|错误|风险|误认|损害|压力|负担|滞后|损失|代价|昂贵|成本|效率|耗时|混淆|瓶颈|造成|危害|误当|重复|矛盾|误判|cost|failure|harm/i;
const alt=/已有|现有|传统|常规|直接|基线|仅凭|只需|仅用|仅靠|简单|记录|人工|当前|通常|baseline|existing|manual/i;
const contrast=/虽然|尽管|然而|仍然|即使|却|但|不同于|however|despite/i;
const rankRules={
  stakes:[harm,/增加|加剧|代价|迫切|亟需|误认|将直接|限制了|实际|应用|导致|如果|影响|后果|阻碍|使得|损害|consequence/i,/限制了|一旦|若|将直接|仅凭|否则|不仅|就会|使得|从而|therefore/i],
  gap:[limits,/然而|尽管|已有|现有|传统|局限|但是|仍然|缺陷|限制|不足|面临|however|despite/i,/研究|技术|模型|系统|已有|现有|方法|要求|读数|应用|approach/i],
  alternative:[alt,/做法|策略|模型|记录|方式|方案|比较|指标|直接|方法|手段|approach/i,contrast],
  boundary:[/若|只要|除非|前提|条件下|在.+时|假设|仅当|依赖|assuming|only if/i,limits,alt]
};

export function necessity(packet,objections=[]){
  const {source_sha256,candidates:raw}=review(packet);
  // Older packets may expose tilde fences as prose.
  let fenced=false;
  const candidates=raw.filter(x=>{
    const inside=fenced;
    for(const line of x.text.split("\n"))if(/^\s*~{3,}/.test(line))fenced=!fenced;
    return !inside && !fenced && !/^\s*~{3,}/m.test(x.text);
  });
  const pool=candidates.filter(x=>x.text.length>=8 && !/^(?:[图表]\s*\d|第[一二三四五六七八九十\d]+章|chapter \d)/i.test(x.text));
  const roles={};
  for(const [name,rules] of Object.entries(rankRules)){
    const scored=pool.map((x,i)=>{
      const matched=rules.map(r=>x.text.match(r)?.[0]);
      const score=matched.filter(Boolean).length+(i<pool.length*.5 ? .6 : 0)
        -(x.text.length>200 ? .5 : 0)-( /本文提出|实验表明/.test(x.text)?1:0);
      // Prioritize articulated consequences over mentions of an efficiency metric.
      const consequence=/直接造成|加剧|误认|限制了|亟需|迫切|瓶颈|(?:之间的|兼顾).{0,4}平衡|损害/.test(x.text);
      const tension=contrast.test(x.text) && /要求|优势|亟待|缺陷|即使|尽管|落后/.test(x.text);
      const bonus=(name==="stakes"&&consequence?1.8:0)+(name==="gap"&&tension?1.5:0);
      const weak=/结果表明|证明了|已有研究表明|取得了/.test(x.text);
      return {...x,score:score+bonus-(weak?1:0),matched};
    }).filter(x=>x.matched[0]);
    roles[name]=scored.sort((a,b)=>b.score-a.score).slice(0,3)
      .map(({score,matched,...x})=>({...x,matched:matched.filter(Boolean)}));
  }
  if(!Array.isArray(objections))throw Error("Provide an array of objections");
  const checks=objections.map(({alternative,goal})=>{
    if([alternative,goal].some(s=>typeof s!=="string"||s.trim().length<2))throw Error("Name the alternative and the decision to be made");
    const passages=[];
    // Require the constraint to name at least one anchor. Stay in the same section.
    for(const [i,a] of candidates.entries()){
      if(!a.text.includes(alternative))continue;
      const pair=[a];
      for(const u of candidates.slice(i+1,i+3)){
        // A different subject can be a confounder even when the goal matches.
        if(u.section!==a.section || (!u.text.includes(alternative) &&
          /另一|另外一|其他(?:方法|方案|工具|系统)|换用|改用|替代方案|相反|another (?:method|approach)/i.test(u.text)))break;
        pair.push(u);
      }
      const direct=pair.findIndex(x=>limits.test(x.text)&&x.text.includes(goal)&&
        (x===a || !alt.test(x.text) || x.text.includes(alternative) || contrast.test(x.text)));
      // Two histories, one observable. Surface the comparison with its context.
      const identical=pair.findIndex((x,j)=>j>0&&
        /(?:相同|都一样|无从区分|无法区分|无法辨别|没有区别|indistinguishable)/i.test(x.text)&&
        /无论|两种|即使|不论|哪种|whether/i.test(x.text)&&
        pair.slice(0,j+1).some(u=>u.text.includes(goal)));
      const end=direct>=0?direct:identical;
      if(end>=0)passages.push(pair.slice(0,end+1));
    }
    const mentions=candidates.filter(x=>x.text.includes(alternative)).slice(0,3);
    return {alternative,goal,mentions,passages:passages.slice(0,3),
      status:passages.length?"VERIFY_LINK":mentions.length?"EXPLAIN_LIMIT":"CHECK_ALTERNATIVE",
      question:"直接用「"+alternative+"」能否完成「"+goal+"」？请写出它成功的条件和一个会失败的具体情形。"};
  });
  const prompts=[
    ["stakes","谁要做什么决定？维持现状会在哪一步付出什么代价？"],
    ["alternative","遮住本文方法，读者最先会尝试什么已有办法？"],
    ["gap","举两个常规办法区分不了、实际却应作不同判断的例子。"],
    ["boundary","增加哪些信息后已有方案就足够？相应缩小论文的适用范围。"]
  ].map(([role,question])=>({role,question,status:roles[role].length?"READ_CANDIDATES":"LOCATE_REASON"}));
  return {source_sha256,roles,prompts,checks,necessity:"UNKNOWN"};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const read=p=>JSON.parse(readFileSync(p,"utf8"));
  console.log(JSON.stringify(necessity(read(process.argv[2]),process.argv[3]?read(process.argv[3]):[]),null,2));
}
