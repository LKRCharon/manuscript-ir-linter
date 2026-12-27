import test from 'node:test'
import assert from 'node:assert/strict'
import { exampleFor, inventory, loadCorpus, parseCorpus } from '../scripts/revision-corpus.mjs'

const rows = loadCorpus()
const read = items => parseCorpus(items.map(r => JSON.stringify(r)).join('\r\n'))
test('paired Chinese examples cover both splits and all six decisions', () => {
  const { dev, regression } = inventory(rows)
  assert.equal(dev.works, 24)
  assert.equal(regression.works, 12)
  assert.ok(Object.values(dev.byIssue).every(n => n === 4))
  assert.ok(Object.values(regression.byIssue).every(n => n === 2))
  assert.equal(read(rows).length, 36)
})
test('work boundaries and normalized text include candidates and keep controls', () => {
  assert.throws(() => read([rows[0], {...rows[4], work:rows[0].work}]), /crosses/)
  assert.throws(() => read([rows[0], {...rows[4], contrast:rows[0].candidate + ' ！'}]), /repeated/)
  for (const bad of [{origin:'unknown'}, {author:'name'}, {reason:' '}, {split:'test'}])
    assert.throws(() => read([{...rows[0], ...bad}]))
  assert.throws(() => parseCorpus(''))
  assert.throws(() => parseCorpus('not-json'), /row 1/)
})
test('no regression fallback, even on a better genre match', () => {
  const held = rows.filter(r => r.split === 'regression')
  for (const r of held) {
    assert.equal(exampleFor(held, r.issue, r.genre), null)
    assert.equal(exampleFor([...held, ...rows], r.issue, r.genre).split, 'dev')
  }
})
