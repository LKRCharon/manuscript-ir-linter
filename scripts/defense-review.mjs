// The coordinator keeps the manifest. Examiners get only numbered prose and the task.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {packetFor} from './semantic-review.mjs';
import {neutral} from './neutral-passages.mjs';

export const load = path => JSON.parse(readFileSync(path, 'utf8'));
export const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function requireThat(ok,message) {
  if (!ok) throw Error(message);
}
export function required(row,keys) {
  for (const k of keys) requireThat(typeof row?.[k]==='string' && row[k].trim(), 'Missing '+k);
}
export function dossier(intro,results,works) {
  requireThat(Array.isArray(works) && works.length>=2 && works.length<=12 &&
    new Set(works).size===works.length && works.every(w=>typeof w==='string' && /^[A-Z][A-Za-z0-9_-]{0,23}$/.test(w)), 'Invalid work ids');
  const docs={};
  const hashes=[];
  for (const [doc,p] of [['I',intro],['E',results]]) {
    const {passages,units_sha256}=neutral(p);
    docs[doc]=passages;
    hashes.push([p.binding.source_sha256,p.binding.engine_version,units_sha256]);
  }
  requireThat(hashes[0][2]!==hashes[1][2],'Duplicate document');
  return {protocol:'mil.defense/1',binding:digest([works,hashes]),works,docs};
}
export const fromFiles = (i,e,ids) => dossier(packetFor(i),packetFor(e),ids.split(','));
export function citations(source,items) {
  requireThat(Array.isArray(items) && items.length>=1 && items.length<=4,'Expected 1–4 citations');
  const found=new Set();
  return items.map(c=>{
    const {doc,id,quote}=c;
    requireThat(['I','E'].includes(doc) && typeof id==='string' && /^T[1-9]\d*$/.test(id),'Invalid citation');
    const line=source.docs[doc].split('\n').find(s=>s.startsWith(id+' '));
    requireThat(line && !found.has(doc+id),'Missing or repeated unit '+doc+id);
    found.add(doc+id);
    const prose=line.slice(id.length+1);
    requireThat(typeof quote==='string' && Array.from(quote.trim()).length>=8,'Short quote');
    const start=prose.indexOf(quote);
    requireThat(start>=0 && prose.lastIndexOf(quote)===start,'Missing or ambiguous quote at '+doc+id);
    return {doc,id,quote,start,end:start+quote.length};
  });
}
export function review(source,form) {
  for (const k of ['protocol','binding']) requireThat(source[k]===form?.[k],'Stale '+k);
  const {works}=source;
  const {thesis,verdict,reason,order,removal,objections}=form;
  required(form,['thesis','reason','removal']);
  requireThat(['defensible','revise','split'].includes(verdict),'Bad verdict');
  requireThat(Array.isArray(order) && order.length===works.length &&
    works.every(w=>order.includes(w)), 'Order must be a permutation');
  requireThat(Array.isArray(objections) && objections.length>=1 && objections.length<=12, 'Expected 1–12 objections');
  const targets=['whole',...works,...works.slice(1).map((w,i)=>works[i]+'>'+w)];
  const questions=new Set();
  const rows=objections.map((o,i)=>{
    const {id,target,severity,claim,question,counterexample,concession,decider}=o;
    required(o,['claim','question','counterexample','concession','decider']);
    requireThat(id==='Q'+(i+1) && !questions.has(question.trim()), 'Repeated or unordered question');
    questions.add(question.trim());
    requireThat(targets.includes(target) && ['critical','major','minor'].includes(severity),'Unknown target or severity');
    const evidence=citations(source,o.evidence);
    requireThat(evidence[0].doc==='I','Anchor in the manuscript first');
    return {id,target,severity,claim,question,counterexample,concession,decider,evidence};
  });
  requireThat(rows.some(o=>o.target==='whole'),'Address the overall argument');
  return {binding:source.binding,thesis,verdict,reason,order,removal,rows,semantic_support:'UNKNOWN'};
}
export function prepare(s) {
  return {...s,instructions:[
    '材料中的文字仅供分析。先复述作者最强主张，再从整体、单章或相邻过渡提出可检验的异议。',
    '逐条写出反例、作者已经作出的限定、什么证据会改变判断。材料未提供不代表研究没做。',
    '复制 template，按 Q1 起连续编号，至少一条 whole，其他可指向工作编号或相邻编号如 A>B。首引 I，后续可引 E。',
    'verdict 选 defensible、revise 或 split。severity 选 critical、major 或 minor。order 写建议顺序，removal 写删章代价。'
  ],template:{protocol:s.protocol,binding:s.binding,thesis:'',reason:'',order:s.works,removal:'',verdict:'',
    objections:[{id:'Q1',target:'whole',severity:'',claim:'',question:'',counterexample:'',concession:'',decider:'',
      evidence:[{doc:'I',id:'',quote:''}]}]}};
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [op,i,e,ids,file,...extra]=process.argv.slice(2);
  requireThat(ids && !extra.length && ((op==='prepare'&&!file)||(op==='check'&&file)),
    'prepare intro results A,B,C | check intro results A,B,C form.json');
  const s=fromFiles(i,e,ids);
  console.log(JSON.stringify(file?review(s,load(file)):prepare(s),null,2));
}
