// A fictional, deterministic walkthrough. No reader or model is invoked.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {fromFiles,prepare,review} from './defense-review.mjs';
import {hearing,questions} from './defense-reply.mjs';
import {panel,render} from './defense-panel.mjs';

export function demo(folder) {
  mkdirSync(folder,{mode:0o700});
  const put=(file,value)=>{
    const path=join(folder,file);
    writeFileSync(path,typeof value==='string'?value:JSON.stringify(value,null,2),{flag:'wx',mode:0o600});
    return path;
  };
  const intro=put('intro.md','# 活动容量研究\n\n申请人数超过礼堂座位总数。因此学校需要扩建礼堂。\n');
  const evidence=put('evidence.md','# 观察记录\n\n实际到场人数低于座位总数。工作人员未记录被拒绝的申请。\n');
  const source=fromFiles(intro,evidence,'A,B');
  const task=prepare(source);
  put('task.json',task);
  const references=[{doc:'I',id:'T1',quote:'申请人数超过礼堂座位总数'},
    {doc:'E',id:'T1',quote:'实际到场人数低于座位总数'}];
  const forms=['到场和报名能等同吗？','如何排除增加场次就能解决问题？'].map((question,i)=>({
    ...task.template,thesis:'报名人数用于规划场地',reason:'实际需求尚未确定',verdict:'revise',
    removal:'删除到场核查就失去真实使用量',objections:[{
      id:'Q1',target:'whole',severity:'major',question,claim:'需要扩建',evidence:references,
      concession:'已经统计申请',counterexample:i?'分两天举行':'报名者未出席',
      decider:i?'比较改期成本':'记录未能报名和缺席的人数'
    }]
  }));
  forms.forEach(f=>review(source,f));
  put('forms.json',forms);
  const q=questions(source,forms);
  put('questions.json',q);
  const response={...q.template,thesis:'报名反映意愿，实际容量缺口有待核对',
    replies:q.rows.map(row=>({code:row.code,action:'narrow',evidence:[references[1]],
      answer:'撤回扩建立场。'+(row.question===forms[0].objections[0].question?'报名人数无法代替到场人数。':'增开场次的效果未检查。'),
      remaining:'未测量未满足需求',next:row.decider}))};
  put('response.json',response);
  const task2=hearing(source,forms,response);
  put('hearing.json',task2);
  const ballots=['需要现场排队记录','先核查是否限制报名'].map((reason,i)=>({
    ...task2.template,reason,verdict:'revise',judgments:task2.cases.map(({code},k)=>({
      code,status:i===1&&k===0?'open':'narrowed',reason,followup:'是否登记未获座位的申请？'
    }))
  }));
  put('ballots.json',ballots);
  const result=panel(task2,ballots);
  put('rehearsal.md',render(result));
  return result.counts;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  if(process.argv.length!==3)throw Error('Supply a new output directory');
  console.log(demo(process.argv[2]));
}
