// Keep individual dissent visible even when the other readers agree.
import {pathToFileURL} from 'node:url';
import {load,fromFiles,required,requireThat as check,digest} from './defense-review.mjs';
import {complete,hearing} from './defense-reply.mjs';

export function panel(task,ballots) {
  check(Array.isArray(ballots) && ballots.length>=2,'At least two judgments required');
  const seen=new Set();
  const votes=ballots.map(b=>{
    check(b?.binding===task.template.binding,'Stale hearing');
    required(b,['reason']);
    const {order,verdict,reason}=b;
    check(['defensible','revise','split'].includes(verdict),'Invalid verdict');
    check(Array.isArray(order) && order.length===task.works.length &&
      task.works.every(w=>order.includes(w)),'Invalid order');
    const m=complete(b.judgments,task.cases);
    const scores=task.cases.map(({code})=>{
      const item=m.get(code);
      required(item,['reason','followup']);
      const {status,reason,followup}=item;
      check(['answered','narrowed','open'].includes(status),'Invalid judgment');
      return {status,reason,followup};
    });
    const key=digest(scores);
    check(!seen.has(key),'Identical ballot content. Check independence.');
    seen.add(key);
    return {verdict,reason,order,scores};
  });
  const counts={answered:0,narrowed:0,open:0,disputed:0};
  const rows=task.cases.map((o,i)=>{
    const judgments=votes.map(v=>v.scores[i]);
    const statuses=new Set(judgments.map(s=>s.status));
    const outcome=statuses.size===1?judgments[0].status:'disputed';
    counts[outcome]++;
    return {...o,judgments,outcome,has_open:statuses.has('open')};
  });
  return {binding:task.template.binding,thesis:task.thesis,counts,rows,
    panel:votes.map(({order,verdict,reason})=>({order,verdict,reason})),semantic_support:'UNKNOWN'};
}
const clean=s=>s.replace(/\s+/gu,' ').trim().replace(/[\\&<>`*_{}\[\]~!|#$]/g,x=>'&#'+x.charCodeAt(0)+';');
const label={answered:'原问题已答',narrowed:'缩小主张后成立',open:'仍有缺口',disputed:'意见分歧',
  defensible:'可成立',revise:'修改后再审',split:'建议拆分'};
function refs(list) {
  return list.map(e=>'- '+e.doc+' '+e.id+'　'+clean(e.quote));
}
export function render(result) {
  const out=['# 答辩复核记录','',clean(result.thesis),'',
    '仅汇总评委意见。缩小主张与回答原问题分开记录，不能用票数代替证据。','',
    Object.entries(result.counts).map(([k,v])=>label[k]+' '+v).join('　')];
  result.panel.forEach((v,i)=>out.push('','## 评委 '+(i+1)+'　'+label[v.verdict],
    '',v.order.join(' → '),'',clean(v.reason)));
  const priority={open:0,disputed:1,narrowed:2,answered:3};
  for (const r of [...result.rows].sort((a,b)=>priority[a.outcome]-priority[b.outcome])) {
    out.push('','## '+r.code+'　'+label[r.outcome],'',clean(r.question),'',
      '主张　'+clean(r.claim),'','原有限定　'+clean(r.concession),'','反例　'+clean(r.counterexample),
      '','判断依据　'+clean(r.decider),'',...refs(r.evidence),'','答辩　'+clean(r.reply.answer),'',
      ...refs(r.reply.evidence),'','未决　'+clean(r.reply.remaining),'','下一步　'+clean(r.reply.next));
    r.judgments.forEach((v,i)=>out.push('','### 评委 '+(i+1)+'　'+label[v.status],
      '',clean(v.reason),'','追问　'+clean(v.followup)));
  }
  return out.join('\n');
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [i,e,ids,forms,reply,ballots,mode,...extra]=process.argv.slice(2);
  check(ballots && !extra.length && (!mode||mode==='--markdown'),
    'intro evidence A,B forms.json response.json ballots.json [--markdown]');
  const task=hearing(fromFiles(i,e,ids),load(forms),load(reply));
  const result=panel(task,load(ballots));
  console.log(mode?render(result):JSON.stringify(result,null,2));
}
