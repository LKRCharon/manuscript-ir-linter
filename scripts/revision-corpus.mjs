import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const issues = ['preview', 'echo', 'nominal', 'flourish', 'capability', 'review']
export const genres = ['guide', 'paper', 'textbook']
const splits = ['dev', 'regression']
const fields = ['work', 'origin', 'split', 'genre', 'issue', 'source', 'candidate', 'contrast', 'reason']
const canonical = s => s.normalize('NFKC').replace(/[\s\p{P}]/gu, '').toLowerCase()

// This loader is for shareable, synthetic fixtures. Do not put author material here.
export function parseCorpus(raw) {
  const seen = new Set(), works = new Map(), result = []
  const lines = raw.split(/\r?\n/)
  if (!lines.at(-1)?.trim()) lines.pop()
  if (!lines.length) throw Error('empty corpus')
  for (const [n, line] of lines.entries()) {
    const fail = msg => { throw Error('row ' + (n+1) + ': ' + msg) }
    let row
    try { row = JSON.parse(line) } catch { fail('expected JSON') }
    if (!row || Object.keys(row).length !== fields.length ||
        fields.some(k => typeof row[k] !== 'string' || !row[k].trim())) fail('invalid fields')
    if (!/^[a-z][a-z0-9-]*$/.test(row.work) || row.origin !== 'synthetic' ||
        !issues.includes(row.issue) || !genres.includes(row.genre) || !splits.includes(row.split))
      fail('invalid metadata')
    if (works.has(row.work) && works.get(row.work) !== row.split) fail('work crosses splits')
    works.set(row.work, row.split)
    for (const key of ['source','candidate','contrast']) {
      const id = canonical(row[key])
      if (!id || seen.has(id)) fail('empty or repeated passage')
      seen.add(id)
    }
    result.push(Object.freeze(row))
  }
  return Object.freeze(result)
}

const fixture = new URL('../examples/revision/zh.jsonl', import.meta.url)
export function loadCorpus(file = fixture) {
  return parseCorpus(readFileSync(file, 'utf8'))
}

export function exampleFor(rows, issue, genre) {
  const dev = rows.filter(r => r.split === 'dev' && r.issue === issue)
  return dev.find(r => r.genre === genre) ?? dev[0] ?? null
}

export function inventory(rows) {
  return Object.fromEntries(splits.map(split => {
    const items = rows.filter(r => r.split === split)
    return [split, {
      works: new Set(items.map(r => r.work)).size,
      pairs: items.length,
      keep: items.length,
      byIssue: Object.fromEntries(issues.map(k => [k, items.filter(r => r.issue === k).length])),
      byGenre: Object.fromEntries(genres.map(k => [k, items.filter(r => r.genre === k).length])),
    }]
  }))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(inventory(loadCorpus(process.argv[2])), null, 2))
}
