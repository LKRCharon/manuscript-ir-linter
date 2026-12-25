// Derive only logical bounds from author-supplied counts. No effect estimation.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const check=(v,s)=>{if(!v)throw Error(s)};
const text=s=>typeof s==='string' && s.trim().length>0;
const fraction=(num,den)=>({num,den,rate:den?num/den:null});

export function audit({population,total,events,joint}) {
  check(text(population) && Number.isSafeInteger(total) && total>0,'Name a nonempty population');
  check(Array.isArray(events) && events.length>=2,'Need at least two events');
  const names=new Set();
  for(const e of events) {
    check(text(e.name) && e.name===e.name.trim() && !names.has(e.name),'Bad or repeated event');
    names.add(e.name);
    check(e.population===population && e.total===total,'Different populations or denominators');
    check(text(e.reference),'Missing source reference');
    check(Number.isSafeInteger(e.count) && e.count>=0 && e.count<=total,'Invalid count');
  }
  const result={population,total,events,semantic_support:'UNKNOWN'};
  if (joint==null) {
    return {...result,state:'UNDEFINED',prompt:'请先写出联合指标的定义。同为零不能推出包含关系。'};
  }
  check(text(joint.definition) && text(joint.reference),'Document the joint definition and its source');
  const {requires,kind,count}=joint;
  check(['exact','necessary'].includes(kind),'Use exact conjunction or necessary gates');
  check(Array.isArray(requires) && requires.length>=2 &&
    new Set(requires).size===requires.length && requires.every(k=>names.has(k)),'Invalid required events');
  const gates=events.filter(e=>requires.includes(e.name));
  const max=gates.reduce((a,e)=>Math.min(a,e.count),total);
  // Iterative lower bound avoids large intermediate sums.
  const min=kind==='exact'?gates.reduce((a,e)=>Math.max(0,a-(total-e.count)),total):0;
  if (count!=null) check(Number.isSafeInteger(count) && min<=count && count<=max,'Impossible joint count');
  const zeroGates=gates.filter(e=>e.count===0).map(e=>e.name);
  const out={...result,joint,min,max,zeroGates,
    state:max===0?'FORCED_ZERO':count!=null?'CONSISTENT':min===max?'DETERMINED':'BOUNDED'};
  if(kind==='exact' && gates.length===2 && (count!=null||min===max)) {
    const both=count??min;
    out.strata=gates.map((e,i)=>{
      const other=gates[1-i];
      return {condition:e.name,outcome:other.name,
        overall:fraction(other.count,total),
        inside:fraction(both,e.count),
        outside:fraction(other.count-both,total-e.count)};
    });
  }
  return out;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [file,...extra]=process.argv.slice(2);
  check(file && !extra.length,'Pass one JSON audit file');
  console.log(JSON.stringify(audit(JSON.parse(readFileSync(file,'utf8'))),null,2));
}
