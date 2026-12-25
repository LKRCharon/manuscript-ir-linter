// Chapter-level checks use reviewed locators, never infer a dependency by proximity.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { review } from "./intro-review.mjs";

const clean = text => text.normalize("NFKC").replace(/\s+/gu,"");
const list = (items, label) => {
  if (!Array.isArray(items) || items.some(x=>typeof x!=="string" || !x.trim()) ||
      new Set(items).size!==items.length) throw Error("Invalid or duplicate "+label);
  return items;
};

export function chapters(packet,plan,revision) {
  const r=review(packet,plan);
  const works=plan.works, names=works.map(w=>w.name);
  const dependencies=[], questions=new Map(), findings=[];
  const units=new Map(review(packet).candidates.map(u=>[u.id,u]));
  const track=[...r.anchors];
  function flag(priority,code,where,why,action) {
    findings.push({priority,code,where,why,action});
  }
  for(const f of r.findings) flag("P1",f.code,f.where,f.prompt,"回查原句和前后两段，确认后更新定位。");
  for(const [i,w] of works.entries()) {
    const prerequisites=new Set(list(w.dependsOn??[],"dependencies"));
    if (i && w.relation==="dependency") prerequisites.add(names[i-1]);
    for(const from of prerequisites) {
      if (!names.includes(from) || w.name===from) throw Error("Unknown or self dependency: "+from);
      dependencies.push({from,to:w.name});
    }
    if (w.problem) {
      if (!questions.has(w.problem)) questions.set(w.problem,[]);
      questions.get(w.problem).push(w.name);
    }
    if ("conclusion" in w) {
      if (!w.conclusion) flag("P1","NO_RETURN",w.name,"尚未标注对应结论。","检查结论章是否回答这项研究问题，未验证的内容保留为局限。");
      else {
        const unit=units.get(w.conclusion);
        if (!unit) throw Error("Invalid conclusion anchor");
        track.push({where:w.name+".conclusion",unit:unit.id,text:unit.text,section:unit.section});
        if (w.response && (w.response===unit.id || [...units.keys()].indexOf(unit.id)<[...units.keys()].indexOf(w.response)))
          flag("P1","CHECK_RETURN",w.name,"结论定位与方法相同或出现在方法之前。","对照研究问题，补充正文或结论章的独立回应位置。");
      }
    }
  }
  function violations(order) {
    const position=new Map(order.map((k,i)=>[k,i]));
    return dependencies.filter(e=>position.get(e.from)>=position.get(e.to));
  }
  const blocked=violations(names);
  for(const edge of blocked) flag("P0","PREREQUISITE_LATE",edge.to,
    edge.to+" 声明需要 "+edge.from+" 的产物，但正文安排在它之前。","提前介绍被复用的产物，或将关系改为并列并写清实际共享的条件。");
  const remaining=new Set(names);
  while(remaining.size) {
    const ready=[...remaining].filter(n=>!dependencies.some(e=>e.to===n && remaining.has(e.from)));
    if(!ready.length) {
      flag("P0","DEPENDENCY_CYCLE",[...remaining].join(" / "),"有环或被环阻塞，无法按声明排序。","拆开产物和共用概念，再核实依赖方向。");
      break;
    }
    for(const n of ready) remaining.delete(n);
  }
  const removal=works.map(w=>({
    omit:w.name, orphanProblem:questions.get(w.problem)?.length===1 ? w.problem : null,
    directDependents:dependencies.filter(e=>e.from===w.name).map(e=>e.to),
    replacementTest:"替代工作也能回答该问题并提供下游所需的产物吗？写明哪一项证据会消失。"
  }));
  const orders=[];
  function visit(prefix,left) {
    if(!left.length) {
      const recheck=prefix.filter((n,i)=> {
        const old=names.indexOf(n);
        return i ? names[old-1]!==prefix[i-1] : old!==0;
      });
      orders.push({order:prefix,blocked:violations(prefix),rewriteIncoming:recheck});
    } else for(const n of left) visit([...prefix,n],left.filter(m=>m!==n));
  }
  if(names.length<=6) visit([],names);
  else {
    visit(names,[]);
    for(let i=1;i<names.length;i++) {
      const order=[...names];
      [order[i-1],order[i]]=[order[i],order[i-1]];
      visit(order,[]);
    }
  }
  const changes=[];
  if(revision) {
    const now=review(revision).candidates;
    const byText=new Map();
    for(const u of now) {
      const key=clean(u.text);
      if(!byText.has(key)) byText.set(key,[]);
      byText.get(key).push(u.id);
    }
    for(const a of track) {
      const matches=byText.get(clean(a.text))??[];
      changes.push({where:a.where,old:a.unit,matches});
      if(matches.length!==1) flag("P1",matches.length?"ANCHOR_AMBIGUOUS":"ANCHOR_CHANGED",a.where,
        matches.length?"多处出现相同原句。":"原句已删除、改写或重新断句。",
        a.where.endsWith(".bridge")?"核对新段是否仍说明换场景的理由，重新定位过渡句。":"检查承诺、证据或结论在新稿中的对应位置。");
    }
    const linked=new Map(changes.filter(c=>c.matches.length===1).map(c=>[c.where,c.matches[0]]));
    const pos=new Map(now.map((u,i)=>[u.id,i]));
    for(const {from,to} of dependencies) {
      const a=linked.get(from+".response"), b=linked.get(to+".response");
      if(a && b && pos.get(a)>=pos.get(b))
        flag("P0","REVISION_DEPENDENCY_ORDER",to,"新稿中的方法顺序不满足已声明依赖。","先交代 "+from+" 的产物，再引出 "+to+"。");
    }
  }
  return {source_sha256:r.source_sha256,revision_sha256:revision?.binding.source_sha256,
    semantic_review:"UNKNOWN",anchors:track,dependencies,removal,
    orderMode:names.length<=6?"all":"adjacent",orders,changes,
    findings:findings.sort((a,b)=>a.priority.localeCompare(b.priority))};
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const [p,a,b,extra]=process.argv.slice(2);
  if(!p || !a || extra) throw Error("Usage: node scripts/chapter-review.mjs base.packet.json base.plan.json [revision.packet.json]");
  const read=x=>JSON.parse(readFileSync(x,"utf8"));
  console.log(JSON.stringify(chapters(read(p),read(a),b?read(b):undefined),null,2));
}
