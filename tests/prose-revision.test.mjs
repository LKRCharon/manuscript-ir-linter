import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { packet, preview, review } from '../scripts/prose-revision.mjs'

const line = '以下示例以种子发芽为例，记录第 3 天的株高。'
const src = ['# 观察',line,'下文将详细阐述怎样浇水。','\\begin{ourcode}',line,'\\end{ourcode}',''].join('\r\n')
const brief = {voice:['保留具体动作'],limits:['不推断因果'],locks:['株高'], works:['sensitive-note']}
function answer() {
  const p = packet(src,brief)
  const a = p.template
  Object.assign(a.decisions[0],{action:'rewrite',candidate:p.items[0].suggestion,reason:'重复举例'})
  Object.assign(a.decisions[1],{action:'keep',reason:'保留章节导读'})
  return a
}

test('private study notes, headings, inline examples and code stay out of hints', () => {
  const p = packet(src,brief)
  assert.equal(JSON.stringify(p).includes('sensitive-note'),false)
  assert.deepEqual(p.items.map(i=>i.id),['L2','L3'])
  assert.equal(p.items[1].next,null)
  assert.ok(p.examples.every(e=>e.split === 'dev'))
  assert.deepEqual(packet('\\texttt{'+line+'}\n'+ '\x60'+line+'\x60').items,[])
  for (const i of p.items) for (const h of i.hints)
    assert.equal(src.slice(i.start+h.start,i.start+h.end),h.quote)
})
test('preview only selected candidates, preserve CRLF and identically worded code', () => {
  const a = answer(), approval = review(src,brief,a).approvalTemplate
  assert.equal(preview(src,brief,a,approval),src)
  approval.accept = ['L2']
  assert.equal(preview(src,brief,a,approval),src.replace('以下示例以','以'))
  for (const accept of [['L3'],['L2','L2'],['L5'],['UNSEEN']])
    assert.throws(()=>preview(src,brief,a,{...approval,accept}))
})
test('reject stale source, configuration, response and unsupported actions', () => {
  const a = answer(), approval = review(src,brief,a).approvalTemplate
  assert.throws(()=>review(src.trim(),brief,a),/stale/)
  assert.throws(()=>review(src,{...brief,limits:[]},a),/stale/)
  a.decisions[0].candidate = '第 3 天测量株高。'
  assert.throws(()=>preview(src,brief,a,approval),/stale/)
  for (const patch of [{id:'L3'}, {id:'L999'}, {candidate:line}, {reason:' '}, {action:'accept'}, {extra:1}]) {
    const candidate = answer()
    Object.assign(candidate.decisions[0],patch)
    assert.throws(()=>review(src,brief,candidate))
  }
  a.decisions.pop()
  assert.throws(()=>review(src,brief,a))
})
test('locked tokens and questions about evidence never enter a preview', () => {
  for (const repl of ['第 4 天记录株高。','第 3 天记录结果。','仅第 3 天记录株高。']) {
    const a = answer()
    a.decisions[0].candidate = repl
    const result = review(src,brief,a)
    assert.notEqual(result.decisions[0].status,'author-review')
    assert.throws(()=>preview(src,brief,a,{...result.approvalTemplate,accept:['L2']}))
  }
  const risk = '由此可见所有学校都能受益。'
  const a = packet(risk).template
  Object.assign(a.decisions[0],{action:'keep',reason:'待复核'})
  assert.equal(review(risk,{},a).decisions[0].status,'logic-review')
})
test('focus allows agency beyond patterns, without unlocking protected text', () => {
  assert.equal(packet('朴素的叙述。',{focus:['L1']}).items.length,1)
  assert.throws(()=>packet(src,{focus:['L5']}))
  assert.equal(packet(line,{locks:['示例']}).items[0].suggestion,null)
  assert.deepEqual(packet('朴素的叙述。').items,[])
})
test('real CLI round trip, no writes to source, malformed JSON fails without echo', () => {
  const dir = mkdtempSync(join(tmpdir(),'mil-revision-'))
  try {
    const file = join(dir,'input.md'), cfg = join(dir,'brief.json')
    const ans = join(dir,'answers.json'), approve = join(dir,'approve.json')
    const invoke = (...args) => spawnSync(process.execPath,['scripts/prose-revision.mjs', ...args], {encoding:'utf8'})
    writeFileSync(file,src)
    writeFileSync(cfg,JSON.stringify(brief))
    assert.deepEqual(JSON.parse(invoke('packet',file,cfg).stdout),packet(src,brief))
    writeFileSync(ans,JSON.stringify(answer()))
    const report = JSON.parse(invoke('check',file,cfg,ans).stdout)
    writeFileSync(approve,JSON.stringify({ ...report.approvalTemplate,accept:['L2'] }))
    assert.equal(invoke('preview',file,cfg,ans,approve).stdout,src.replace('以下示例以','以'))
    assert.equal(readFileSync(file,'utf8'),src)
    writeFileSync(cfg,'private-fragment')
    const bad = invoke('packet',file,cfg)
    assert.equal(bad.status,1)
    assert.ok(!bad.stderr.includes('private-fragment'))
  } finally { rmSync(dir,{recursive:true,force:true}) }
})
test('a counterexample cannot hide a later claim; UTF-16 quote offsets remain exact', () => {
  const text = '“一定能”只是选项。🍏不一定能赶上。但它一定能提高周转率。'
  const [hit] = packet(text).items[0].hints
  assert.equal(hit.start,text.lastIndexOf('一定能'))
  assert.equal(text.slice(hit.start,hit.end),'一定能')
  for (const keep of ['并不一定能赶上。','尚未证明两种处理完全等效。','原文写道：「这充分体现了责任感。」',
    "\x60\x60一定能''在量表中表示同意。", '响应时间降低了 3 秒，费用增加 2 元，体现了延迟与开销的工程权衡。'])
    assert.equal(packet(keep).items.length,0,keep)
})
