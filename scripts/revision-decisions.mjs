// Local study sidecar. Nothing written by this module becomes a long-term preference.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { digest, checkLine } from './revision-guard.mjs'
import { review } from './prose-revision.mjs'

const actions = ['keep','accept','edit','reject','defer']
const requireThat = (condition, reason) => { if (!condition) throw Error(reason) }
const filled = s => typeof s === 'string' && !!s.trim()
const alias = s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(s)

export function form(text, brief, answers) {
  const report = review(text, brief, answers)
  return {
    binding:report.binding, author:'', work:'', family:'', split:'', use:'local-only',
    choices:report.decisions.map(({id})=>({id,choice:'',reason:'',final:null}))
  }
}

export function collect(text, brief, answers, response) {
  const {decisions,binding} = review(text,brief,answers)
  const {author,work,family,split,use,choices} = response
  requireThat(response.binding === binding,'stale response')
  requireThat([author,work,family].every(alias) && ['dev','evaluation'].includes(split) &&
    use === 'local-only','expected aliases, split and local-only use')
  requireThat(Array.isArray(choices) && choices.length === decisions.length &&
    choices.every(c=>filled(c?.id)), 'expected one decision per item')
  const indexed = new Map(choices.map(c=>[c.id,c]))
  const rows = decisions.map(d => {
    const item = indexed.get(d.id)
    requireThat(filled(item?.reason) && actions.includes(item.choice), 'missing author choice or reason')
    const {choice,reason,final} = item
    const suggested = d.action === 'rewrite'
    requireThat(choice === 'defer' || (choice === 'keep' && !suggested) ||
      (suggested && choice === 'reject') || choice === 'edit' ||
      (d.status === 'author-review' && choice === 'accept'), 'invalid choice for ' + d.id)
    if (choice === 'edit') {
      requireThat(filled(final) && !/[\r\n\u2028\u2029]/.test(final) &&
        final !== d.original && final !== d.candidate, 'expected a distinct final line')
    } else requireThat(final === null,'only an edit supplies final text')
    const result = choice === 'edit' ? final : choice === 'accept' ? d.candidate :
      choice === 'defer' ? null : d.original
    const check = choice === 'edit' ? checkLine(d.original,final,brief.locks) : null
    return {
      id:d.id, issues:d.issues, original:d.original, candidate:d.candidate, status:d.status,
      choice, reason, final:result, authorEditCheck:check,
      unresolved:choice === 'defer' || d.status === 'logic-review' || d.status === 'blocked' ||
        (check !== null && check.status !== 'author-review')
    }
  })
  return {version:1, binding, source:digest(text), author, work, family, split, use,
    genre:brief.genre ?? 'textbook', rows}
}

// Rebuild from original files before counting. Never ingest a detached report as truth.
export function summarize(runs) {
  const seen = new Set(), splits = new Map(), works = new Map(), totals = {}
  requireThat(Array.isArray(runs) && runs.length,'no runs')
  for (const run of runs) {
    const record = collect(...run)
    const {author,work,family,split,source,rows} = record
    const key = author + '/' + work
    requireThat(!works.has(key) || works.get(key) === family, 'work family changed')
    works.set(key,family)
    requireThat(!seen.has(author+'/'+source),'same author and manuscript counted twice')
    seen.add(author+'/'+source)
    const groups = ['author/'+author,'family/'+family,'source/'+source,
      ...rows.map(r=>'line/'+digest(r.original.normalize('NFKC').replace(/\s+/g,'')))]
    for (const group of groups) {
      requireThat(!splits.has(group) || splits.get(group) === split, 'overlap between development and evaluation')
      splits.set(group,split)
    }
    const counts = totals[split] ??= { manuscripts:0, items:0, candidates:0, unresolved:0,
      choices:Object.fromEntries(actions.map(a=>[a,0])) }
    counts.manuscripts++
    counts.items += rows.length
    for (const r of rows) {
      counts.choices[r.choice]++
      if (r.candidate !== null) counts.candidates++
      if (r.unresolved) counts.unresolved++
    }
  }
  return totals
}

const read = path => readFileSync(path,'utf8')
const inputs = files => files.map((f,i)=>i === 0 ? read(f) : JSON.parse(read(f)))
function run([action,...files]) {
  if (action === 'form' && files.length === 3) return form(...inputs(files))
  if (action === 'collect' && files.length === 4) return collect(...inputs(files))
  if (action === 'summary' && files.length && files.length % 4 === 0) {
    const batches = []
    for (let i=0;i<files.length;i+=4) batches.push(inputs(files.slice(i,i+4)))
    return summarize(batches)
  }
  throw Error('form TEXT BRIEF ANSWERS | collect TEXT BRIEF ANSWERS CHOICES | summary TEXT BRIEF ANSWERS CHOICES [...]')
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(JSON.stringify(run(process.argv.slice(2)),null,2)) }
  catch (e) {
    console.error(e instanceof SyntaxError ? 'invalid JSON' : e.message)
    process.exitCode = 1
  }
}
