import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluate } from '../scripts/evaluate-revision.mjs'

test('report denominators and unknowns, never infer reader preference', () => {
  const r = evaluate()
  assert.equal(r.independent,false)
  assert.equal(r.readerPreference,'NOT_MEASURED')
  assert.equal(r.splits.dev.expectedHint.total,24)
  assert.equal(r.splits.regression.expectedHint.total,12)
  assert.equal(r.splits.regression.surfaceEscalated.total,10)
  assert.equal(r.splits.regression.evidenceRouted.total,2)
  assert.equal(r.challenge.inspectionHits.total,12)
  assert.equal(r.challenge.flaggedKeep.total,12)
  assert.equal(r.challenge.escalated.total,12)
  assert.equal(r.challenge.escalated.count + r.challenge.missedMutations.length,12)
})
test('retain every false alarm and missing case in its own group', () => {
  const r = evaluate([], {inspect:['普通句'],keep:['对表进行整理，对纸进行分类。'],mutations:[]})
  assert.deepEqual(r.challenge.flaggedKeep.positions,[1])
  assert.equal(r.challenge.inspectionHits.total,1)
  assert.equal(r.challenge.inspectionHits.count,0)
  assert.equal(r.challenge.escalated.total,0)
})
test('keep the stress denominator fixed and recover all current mutation examples', () => {
  const {challenge:c} = evaluate()
  assert.equal(c.escalated.count,12)
  assert.equal(c.flaggedKeep.count,0)
  assert.ok(c.inspectionHits.count >= 11)
})
