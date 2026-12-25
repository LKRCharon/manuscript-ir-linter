import {expect,test} from 'bun:test';
import {prepareDeepAuditPacket} from '../src/index';
import {stress} from '../scripts/chapter-stress.mjs';
const p=prepareDeepAuditPacket({targetContent:"谁来登记？谁来核实？谁来发布？"});
function plan(){
  return {source_sha256:p.binding.source_sha256,works:['A','B','C'],
    promises:[{name:'post',anchor:'T3',providers:['B','C']},{name:'unclaimed',anchor:'T1',providers:[]}],
    links:[{from:'A',to:'B',kind:'transfer',anchor:'T2'},{from:'B',to:'C',kind:'dependency',anchor:'T3'}],
    trials:[['C','B','A']]};
}
test('editorial transfer is not a technical dependency',()=>{
  const r=stress(p,plan());
  expect(r.unassigned).toEqual(['unclaimed']);
  expect(r.removal[0].blocked).toEqual([]);
  expect(r.removal[1].uncovered).toEqual(['post']);
  expect(r.orders[1].backReferences.length).toBe(1);
  expect(r.orders[1].reversedTransfers.length).toBe(1);
});
test('propagate missing prerequisites and allow symmetric parallels',()=>{
  const a=plan();a.links[0].kind='dependency';
  expect(stress(p,a).removal[0].blocked).toEqual(['B','C']);
  a.links[0].kind='parallel';
  expect(stress(p,a).orders[1].unmappedTransitions).toEqual([{from:'C',to:'B'}]);
});
test('reject stale, invalid and unknown map entries',()=>{
  const a=plan();
  for(const patch of [{trials:[['B','A']]},{source_sha256:'bad'},{links:[...a.links,...a.links]},
    {promises:[{name:'x',anchor:'T99',providers:[]}]}])expect(()=>stress(p,{...a,...patch})).toThrow();
});
