import {test,expect} from 'bun:test';
import {mkdtempSync,readFileSync,rmSync,appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {demo} from '../scripts/defense-demo.mjs';
test('demo replays through the actual CLI, refuses overwrite and stale material',()=>{
  const root=mkdtempSync(join(tmpdir(),'mil-demo-'));
  const dir=join(root,'sample');
  const path=(file:string)=>join(dir,file);
  try{
    expect(demo(dir)).toEqual({answered:0,narrowed:1,open:0,disputed:1});
    expect(()=>demo(dir)).toThrow();
    const replay=()=>execFileSync('node',['scripts/defense-panel.mjs',path('intro.md'),path('evidence.md'),'A,B',
      path('forms.json'),path('response.json'),path('ballots.json'),'--markdown'],{encoding:'utf8',stdio:'pipe'});
    expect(replay().trim()).toBe(readFileSync(path('rehearsal.md'),'utf8'));
    appendFileSync(path('evidence.md'),'\n\n另有候补名单。');
    expect(replay).toThrow(/Stale/);
  }finally{rmSync(root,{recursive:true,force:true})}
});
