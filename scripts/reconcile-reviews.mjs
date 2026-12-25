import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {packetFor,verify} from "./semantic-review.mjs";

export function reconcile(packet,first,second){
  const a=verify(packet,first),b=verify(packet,second);
  const rows=a.rows.map(left=>{
    const right=b.rows.find(x=>x.role===left.role);
    const signs=new Map(right.evidence.map(e=>[e.id,e.side]));
    const shared=left.evidence.filter(e=>signs.has(e.id));
    const opposing=shared.filter(e=>e.side!==signs.get(e.id));
    const flags=[];
    if(opposing.length)flags.push("OPPOSITE_USE");
    if(left.status!==right.status)flags.push("STATUS_DIFFERS");
    if([left,right].some(x=>["unresolved","conflict"].includes(x.status)))flags.push("OPEN_QUESTION");
    if(!shared.length)flags.push("NO_COMMON_UNIT");
    else if(shared.length!==left.evidence.length||shared.length!==right.evidence.length)flags.push("DIFFERENT_COVERAGE");
    return {role:left.role,flags,common:shared.map(e=>e.id),opposite:opposing.map(e=>e.id),left,right,
      decision:"HUMAN_REVIEW"};
  });
  return {binding:a.binding,semantic_support:"UNKNOWN",rows};
}
const escape=s=>String(s).replace(/\s+/g," ").replace(/[\\<>&*_\x60#!\[\]|~]/g,c=>"\\"+c);
export function markdown(result){
  const out=["# 两份语义审查的复核单","","原稿 SHA-256　"+result.binding.source_sha256,"",
    "同一位置可以支持不同解读。请逐项核实两方引用和反例，再决定是否改稿。"];
  const name={gap:"常规办法的局限",bridge:"研究之间的联系",boundary:"结论边界",stakes:"现实代价"};
  const messages={OPPOSITE_USE:"同一原句被用作相反方向的证据",STATUS_DIFFERS:"两人对明示程度或冲突的判断不同",
    OPEN_QUESTION:"仍有冲突或材料不足",NO_COMMON_UNIT:"没有共同引用位置",DIFFERENT_COVERAGE:"仅部分依据相同"};
  for(const row of result.rows){
    out.push("","## "+name[row.role],"",row.flags.length?row.flags.map(x=>messages[x]).join("。")+"。":"两方状态和位置相同，仍需核对语义。");
    for(const [label,r] of [["甲",row.left],["乙",row.right]]){
      out.push("","### "+label+" · "+r.status,"",escape(r.claim),"");
      for(const e of r.evidence)out.push("- "+escape(e.id)+" · "+e.side+"　"+escape(e.quote));
      out.push("","理由　"+escape(r.reason),"","其他解释　"+escape(r.alternative),"","改稿建议　"+escape(r.revision));
    }
    out.push("","- [ ] 已核对原文、反例和适用条件");
  }
  return out.join("\n");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [path,x,y,mode,...extra]=process.argv.slice(2);
  if(!y||extra.length||(mode&&mode!=="--markdown"))throw Error("source first.json second.json [--markdown]");
  const parse=p=>JSON.parse(readFileSync(p,"utf8"));
  const r=reconcile(packetFor(path),parse(x),parse(y));
  console.log(mode?markdown(r):JSON.stringify(r,null,2));
}
