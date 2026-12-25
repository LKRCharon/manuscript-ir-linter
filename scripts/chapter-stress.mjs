// Counterfactual outline checks on an author-supplied map. No prose is scored.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {review} from './intro-review.mjs';
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const named=s=>typeof s==='string' && s.trim().length>0;
export function stress(packet,plan) {
  const {source_sha256,candidates}=review(packet);
  check(plan?.source_sha256===source_sha256,'Stale map');
  const lines=new Map(candidates.map(c=>[c.id,c.text]));
  const {works,promises,links,trials}=plan;
  check(Array.isArray(works) && works.length>=2 && works.every(named) &&
    new Set(works).size===works.length,'Bad chapter order');
  const ids=new Set();
  check(Array.isArray(promises)&&promises.length,'Missing promises');
  const claims=promises.map(({name,anchor,providers})=>{
    check(named(name)&& !ids.has(name) && lines.has(anchor),'Invalid claim or anchor');
    ids.add(name);
    check(Array.isArray(providers) && new Set(providers).size===providers.length &&
      providers.every(p=>works.includes(p)),'Unknown or repeated provider');
    return {name,anchor,text:lines.get(anchor),providers};
  });
  check(Array.isArray(links)&&Array.isArray(trials),'Supply links and trial orders');
  const edges=new Set();
  for(const {from,to,kind,anchor} of links){
    const edge=JSON.stringify([from,to]);
    check(!edges.has(edge) && works.includes(from) && works.includes(to) && from!==to,'Invalid edge');
    edges.add(edge);
    check(['dependency','transfer','parallel'].includes(kind) && lines.has(anchor),'Missing relation or anchor');
  }
  const technical=links.filter(e=>e.kind==='dependency');
  // Simulate deletion, including transitive dependency loss.
  const broken=removed=>{
    const lost=new Set([removed]);
    let changed=true;
    while(changed){
      changed=false;
      for(const e of technical) if(lost.has(e.from)&&!lost.has(e.to)){
        lost.add(e.to); changed=true;
      }
    }
    return {removed,blocked:[...lost].slice(1),uncovered:claims.filter(c=>c.providers.length &&
      c.providers.every(p=>lost.has(p))).map(c=>c.name)};
  };
  const orders=[works,...trials].map(order=>{
    check(Array.isArray(order) && order.length===works.length && works.every(w=>order.includes(w)),'Invalid permutation');
    const before=e=>order.indexOf(e.from)<order.indexOf(e.to);
    const missing=[];
    order.slice(1).forEach((to,i)=>{
      const from=order[i];
      if(!links.some(e=>(e.from===from&&e.to===to)||(e.kind==='parallel'&&e.from===to&&e.to===from)))
        missing.push({from,to});
    });
    return {order,backReferences:technical.filter(e=>!before(e)),
      reversedTransfers:links.filter(e=>e.kind==='transfer'&&!before(e)),unmappedTransitions:missing};
  });
  return {source_sha256,claims,unassigned:claims.filter(c=>!c.providers.length).map(c=>c.name),
    removal:works.map(broken),orders,semantic_support:'UNKNOWN'};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const [packet,map,...extra]=process.argv.slice(2);
  check(map&&!extra.length,'Pass a deep packet and a map');
  const read=p=>JSON.parse(readFileSync(p,'utf8'));
  console.log(JSON.stringify(stress(read(packet),read(map)),null,2));
}
