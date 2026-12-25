// Compare two sets of location candidates on the *same* unit inventory.
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {review} from "./intro-review.mjs";

export function compareAnchors(packet,plan,before,after,k=3){
  const src=review(packet);
  if(!Number.isInteger(k)||k<1||k>20)throw Error("Expected top k from 1 through 20");
  for(const input of [plan,before,after])
    if(input?.source_sha256!==src.source_sha256)throw Error("STALE candidate set or plan");
  const units=new Map(src.candidates.map(u=>[u.id,u.text]));
  const roles=Object.keys(after.roles);
  if(!roles.length || !Array.isArray(plan.works))throw Error("Missing comparison roles or plan");
  const rows=roles.map(role=>{
    if(!["stakes","scene","gap","question","problem","response","bridge"].includes(role))
      throw Error("Unsupported role: "+role);
    const target=["problem","response","bridge"].includes(role)?plan.works.map(w=>w[role]):[plan[role]];
    const truth=[...new Set(target.filter(Boolean))];
    if(truth.some(id=>!units.has(id)))throw Error("Unknown annotation");
    const hits=[before,after].map(v=>{
      const candidates=v.roles[role];
      if(!Array.isArray(candidates))throw Error("Missing candidate role: "+role);
      const ids=candidates.map(x=>{
        if(!units.has(x.id)||x.text!==units.get(x.id))throw Error("Unknown or stale candidate text");
        return x.id;
      });
      if(new Set(ids).size!==ids.length)throw Error("Duplicate prediction");
      return new Set(ids.slice(0,k));
    });
    return {role,unlabelled:!truth.length,anchors:truth.map(id=>({
      id,before:hits[0].has(id),after:hits[1].has(id),text:units.get(id)}))};
  });
  const all=rows.flatMap(x=>x.anchors);
  return {source_sha256:src.source_sha256,k,rows,labels:all.length,
    before:all.filter(x=>x.before).length,after:all.filter(x=>x.after).length,
    lost:all.filter(x=>x.before&&!x.after).length,gained:all.filter(x=>!x.before&&x.after).length};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2);
 if(args.length!==4)throw Error("Expected packet plan before after");
 console.log(JSON.stringify(compareAnchors(...args.map(x=>JSON.parse(readFileSync(x,"utf8")))),null,2));
}