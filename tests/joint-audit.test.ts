import {test,expect} from 'bun:test';
import {audit} from '../scripts/joint-audit.mjs';
const make=(n:number,x:number,y:number)=>({population:'hall',total:n,
  events:[x,y].map((count,i)=>({name:i?'present':'registered',count,population:'hall',total:n,reference:'table'})),
  joint:{kind:'exact',requires:['registered','present'],definition:'both',reference:'protocol'}});
test('no inference from coincident zeros or missing definition',()=>{
  const s=make(7,0,1);
  expect(audit({...s,joint:null}).state).toBe('UNDEFINED');
  expect(audit(s).zeroGates).toEqual(['registered']);
  expect(audit(s).strata[0].inside.rate).toBeNull();
  expect(()=>audit({...s,joint:{...s.joint,count:1}})).toThrow();
});
test('necessary conditions give no lower bound or complements',()=>{
  const s=make(9,8,8);
  expect(audit(s).min).toBe(7);
  const out=audit({...s,joint:{...s.joint,kind:'necessary',count:0}});
  expect(out.min).toBe(0);expect(out.strata).toBeUndefined();
});
test('reject different samples, unstable labels and missing provenance',()=>{
  for(const patch of [{population:'elsewhere'},{total:8},{count:3.5},{reference:' '},{name:'present'}]){
    const s=make(7,4,2);Object.assign(s.events[0],patch);expect(()=>audit(s)).toThrow();
  }
});
test('enumerate every small two-event table and recover both strata',()=>{
  for(let n=1;n<=8;n++) for(let x=0;x<=n;x++) for(let y=0;y<=n;y++){
    const s=make(n,x,y);
    for(let k=0;k<=n;k++){
      const valid=x-k>=0 && y-k>=0 && n-x-y+k>=0;
      const run=()=>audit({...s,joint:{...s.joint,count:k}});
      if(!valid){expect(run).toThrow();continue}
      const r=run().strata[0];
      expect([r.inside.num,r.inside.den,r.outside.num,r.outside.den]).toEqual([k,x,y-k,n-x]);
    }
  }
});
