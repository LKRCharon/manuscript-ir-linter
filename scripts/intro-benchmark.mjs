import {readFileSync} from "node:fs";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath,pathToFileURL} from "node:url";
import {corpus} from "./intro-corpus.mjs";
import {extract} from "./intro-strategy.mjs";
import {necessity} from "./necessity.mjs";
import {links} from "./implicit-links.mjs";
import {review} from "./intro-review.mjs";

const roles=["stakes","gap","bridge"];
const assert=(ok,why)=>{if(!ok)throw Error(why)};
const read=p=>JSON.parse(readFileSync(p,"utf8"));
export function grade(packet,a,b,semantic){
  const known=new Set(review(packet).candidates.map(u=>u.id));
  const old=extract(packet).roles,focused=necessity(packet).roles;
  const ids=arr=>arr.map(u=>u.id);
  const auto=links(packet).automatic;
  return roles.map(role=>{
    const labels=[a[role],b[role]];
    assert(labels.every(x=>x===null||known.has(x)),"Invalid label "+role);
    const outputs={baseline:ids(old[role]),focused:ids(role==="bridge"?auto:focused[role])};
    if(semantic)outputs.model=semantic[role];
    for(const x of Object.values(outputs))
      assert(Array.isArray(x)&&x.length<=3&&new Set(x).size===x.length&&x.every(t=>known.has(t)),"Bad top three "+role);
    return {role,labels,outputs};
  });
}
export function totals(rows){
  const out={};
  for(const name of Object.keys(rows[0].outputs)){
    const bucket=out[name]={};
    for(const [key,subset] of [["all",rows],...roles.map(k=>[k,rows.filter(x=>x.role===k)])]){
      const agree=subset.filter(x=>x.labels[0]===x.labels[1]&&x.labels[0]!==null);
      const empty=subset.filter(x=>x.labels.every(v=>v===null));
      function hits(group,i,k){
        const eligible=group.filter(x=>x.labels[i]!==null);
        return [eligible.filter(x=>x.outputs[name].slice(0,k).includes(x.labels[i])).length,eligible.length];
      }
      bucket[key]={annotatorA:hits(subset,0,3),annotatorB:hits(subset,1,3),
        agreedTop1:hits(agree,0,1),agreedTop3:hits(agree,0,3),
        predictionsOnBothEmpty:[empty.filter(x=>x.outputs[name].length>0).length,empty.length]};
    }
  }
  return out;
}
export async function benchmark(folder,annotation,predictions){
  const load=path=>read(new URL("../fixtures/independent-intros/"+path,import.meta.url));
  const sources=load("sources.json");
  const labels=annotation??load("anchors.json");
  await corpus("check",folder);
  const rows=[];
  for(const {id,source_sha256} of sources){
    const cli=fileURLToPath(new URL("../bin/manuscript-ir-linter.mjs",import.meta.url));
    const packet=JSON.parse(execFileSync(process.execPath,[cli,"deep-packet","--profile","academic","--json",join(folder,id+".tex")],
      {maxBuffer:64*1024*1024,encoding:"utf8"}));
    const gold=labels[id],pred=predictions?.[id];
    assert(packet.binding.source_sha256===source_sha256&&gold?.source_sha256===source_sha256,"Source mismatch "+id);
    const ids=review(packet).candidates.map(u=>[u.id,u.text]);
    assert(hash(ids)===gold.units_sha256,"Segmentation changed. Re-annotate "+id);
    if(predictions)assert(pred?.units_sha256===gold.units_sha256,"Stale or missing predictions "+id);
    for(const x of grade(packet,gold.a,gold.b,pred)) rows.push({id,...x});
  }
  return {summary:totals(rows),rows};
}
import {createHash} from "node:crypto";
export const hash=value=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [folder,predictions]=process.argv.slice(2);
  if(!folder)throw Error("Pass the verified corpus folder, optionally a semantic predictions file");
  console.log(JSON.stringify(await benchmark(folder,undefined,predictions?read(predictions):undefined),null,2));
}
