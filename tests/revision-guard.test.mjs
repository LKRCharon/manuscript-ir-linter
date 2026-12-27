import test from 'node:test'
import assert from 'node:assert/strict'
import { checkLine, proseLines } from '../scripts/revision-guard.mjs'
import { loadCorpus } from '../scripts/revision-corpus.mjs'

test('exact UTF-16 offsets survive emoji and mixed line endings', () => {
  const src = '🍐段落一。\r\n下一段。\r最后一段。\n'
  const rows = proseLines(src)
  assert.deepEqual(rows.map(r => r.id), ['L1','L2','L3'])
  for (const r of rows) assert.equal(src.slice(r.start, r.end), r.text)
})
test('skip headings, raw code, tables, displays, and nested shorter fences', () => {
  const src = [
    '# 标题','    代码', '正文', '~~~~js', '~~~', 'code', '~~~~', '\x60\x60\x60', 'code', '\x60\x60\x60',
    '\\begin{ourcode}[CLI]', '假正文', '\\end{ourcode}', '\\begin{align*}', 'abc', '\\end{align*}',
    '\\[','formula','\\]', '$$','formula','$$','a | b','<!--','hidden','-->', '% 注释',
    '\\subsection{标题}', '最后一段', '~~~','unclosed',
  ]
  assert.deepEqual(proseLines(src.join('\n')).map(r => r.text), ['正文','最后一段'])
})
test('preserve display of citations, math, links and inline code', () => {
  for (const token of [
    '\\cite[第2页]{li}', '\\autoref{fig:a}', '\\textbf{词{甲}尾}', '\\(a+b\\)', '$a+b$',
    '[指南](./README.md)', 'https://site.invalid/help', '\x60wm.close()\x60',
  ]) {
    assert.ok(checkLine('参见' + token, '见' + token.replace(/[a-z甲]/,'Q')).blocked.includes('markup'),token)
    assert.equal(checkLine('请参见' + token, '见' + token).status,'author-review')
  }
})
test('protect values, signs, scales, units, and order', () => {
  for (const [a,b] of [['-3.5%','3.5%'], ['2秒','2分钟'],['1e-5','1e-4'],['< 3','> 3'],
    ['9与12','12与9'],['10 km','10 m'],['10%','10个百分点'],['.5','.6'],['6 人','7 人']])
    assert.ok(checkLine('记录'+a,'记下'+b).blocked.includes('quantity'),a)
})
test('route qualifiers and lexical reversals to logic review', () => {
  for (const [a,b] of [['可能有效','有效'],['不超过','超过'],['尚未检出','检出'],['仅本地','全部'],
    ['相关','导致'],['may help','must help'],['温度下降','温度升高'],['甲组 A，乙组 B','甲组 B，乙组 A']])
    assert.equal(checkLine(a,b).status, 'logic-review')
})
test('stop explicit term count changes and changes to line structure', () => {
  assert.ok(checkLine('苹果和苹果','苹果',['苹果']).blocked.includes('locked-term'))
  for (const v of ['首句\n插入', '首句\r插入', '### 首句', '  首句', '首句\u2028插入'])
    assert.equal(checkLine('首句',v).status,'blocked')
  assert.throws(() => checkLine('正文',''))
})
test('all synthetic reasoning changes stay out of prose-only review', () => {
  for (const r of loadCorpus().filter(r => r.issue === 'review'))
    assert.equal(checkLine(r.source, r.candidate).status,
      r.work === 'clinic' ? 'blocked' : 'logic-review', r.work)
})
test('preserving anchors alone cannot prove unchanged meaning', () => {
  assert.equal(checkLine('甲组胜过乙组。','乙组胜过甲组。').meaning, 'UNKNOWN')
})
test('skip front matter and reject bidi controls or a changed denominator', () => {
  assert.deepEqual(proseLines('---\ntitle: 题目\n---\n示例').map(r=>r.text), ['示例'])
  assert.equal(checkLine('原文','例\u202e文').status,'blocked')
  assert.equal(checkLine('测得3,4','测得34').status,'blocked')
})
test('escalate pure reorders and group-label swaps with the same measurements', () => {
  assert.ok(checkLine('红队超过蓝队','蓝队超过红队').review.includes('permutation'))
  const r = checkLine('处理组占8%，对照组占5%。','对照组占8%，处理组占5%，详见附表。')
  assert.ok(r.review.includes('group-labels'))
})
test('guard Chinese numeral-classifier pairs, including removed and decimal amounts', () => {
  for (const [a,b] of [['二点五秒','五点二秒'],['十一份','一份'],['两种方案','方案']])
    assert.ok(checkLine(a,b).blocked.includes('number-classifier'))
})
