import test from 'node:test'
import assert from 'node:assert/strict'
import { packet } from '../scripts/prose-revision.mjs'
import { form, collect, summarize } from '../scripts/revision-decisions.mjs'

function sample(subject = '梨树', author = 'u1', family = 'orchard', split = 'dev') {
  const text = '以下示例以'+subject+'为例，演示如何记录株高。'
  const p = packet(text)
  const answers = p.template
  Object.assign(answers.decisions[0],{action:'rewrite',candidate:p.items[0].suggestion,reason:'省去重复'})
  const response = form(text,{},answers)
  Object.assign(response,{author,work:subject === '梨树' ? 'w1' : 'w2',family,split})
  Object.assign(response.choices[0],{choice:'accept',reason:'保留具体动作'})
  return [text,{},answers,response]
}
test('acceptance is explicit, never attributed to an author by default', () => {
  const args = sample()
  assert.equal(form(...args).choices[0].choice,'')
  assert.equal(collect(...args).rows[0].final,args[2].decisions[0].candidate)
  args[3].choices[0].choice = 'reject'
  assert.equal(collect(...args).rows[0].final,args[0])
  args[3].choices[0].choice = 'keep'
  assert.throws(()=>collect(...args))
  args[3].choices[0].choice = 'defer'
  assert.equal(collect(...args).rows[0].final,null)
})
test('author changes remain records even when they require factual review', () => {
  const args = sample()
  Object.assign(args[3].choices[0],{choice:'edit',final:'第 8 天记录梨树株高。'})
  const [row] = collect(...args).rows
  assert.equal(row.authorEditCheck.status,'blocked')
  assert.equal(row.unresolved,true)
  args[3].binding = ''
  assert.throws(()=>collect(...args),/stale/)
})
test('blocked suggestions cannot be marked accepted', () => {
  const args = sample()
  args[2].decisions[0].candidate = '第 7 天记录梨树株高。'
  args[3].binding = form(...args).binding
  assert.throws(()=>collect(...args),/invalid choice/)
})
test('prevent double counting, cross-split works, authors, or repeated text', () => {
  assert.throws(()=>summarize([sample(),sample()]))
  for (const other of [sample('橘树','u1','mountain','evaluation'),
    sample('橘树','u2','orchard','evaluation'),sample('梨树','u2','mountain','evaluation')])
    assert.throws(()=>summarize([sample(),other]),/overlap/)
})
test('summary has counts only including unanswered logic issues', () => {
  const first = sample(), second = sample('橘树','u2','mountain','evaluation')
  second[3].choices[0].choice = 'defer'
  const stats = summarize([first,second])
  assert.equal(stats.dev.choices.accept,1)
  assert.equal(stats.evaluation.unresolved,1)
  assert.doesNotMatch(JSON.stringify(stats),/梨树|橘树|保留具体动作|orchard|u2/)
})
