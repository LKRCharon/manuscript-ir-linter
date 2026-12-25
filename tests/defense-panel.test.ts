import {test,expect} from 'bun:test';
import {panel,render} from '../scripts/defense-panel.mjs';
const row={code:'abc',question:'<b>Exam</b>',claim:'claim',concession:'already',
  decider:'decider',counterexample:'counter',evidence:[],reply:{answer:'ok',remaining:'left',next:'next',evidence:[]}};
const task={thesis:'[link](test)',template:{binding:'key'},cases:[row],works:['A','B']};
const vote=(status:string,reason:string)=>({binding:'key',order:['B','A'],verdict:'revise',reason,
  judgments:[{code:'abc',status,reason,followup:'why?'}]});
test('a minority concern stays visible and Markdown is escaped',()=>{
  const r=panel(task,[vote('answered','a'),vote('answered','b'),vote('open','c')]);
  expect(r.counts.disputed).toBe(1);
  expect(r.rows[0].has_open).toBe(true);
  expect(render(r)).not.toContain('<b>');
  expect(render(r)).not.toContain('[link]');
  expect(render(r)).toContain('评委 3　仍有缺口');
});
test('unanimous concessions never count as defending the initial claim',()=>{
  const r=panel(task,[vote('narrowed','a'),vote('narrowed','b')]);
  expect(r.counts.narrowed).toBe(1);
  expect(r.counts.answered).toBe(0);
});
test('reject stale hearings, duplicate ballots and missing codes',()=>{
  const a=vote('open','a'),b=vote('open','b');
  for(const x of [a,{...b,binding:'other'},{...b,judgments:[]},{...b,order:['A','A']},vote('ok','c')])
    expect(()=>panel(task,[a,x])).toThrow();
});
