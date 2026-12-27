import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { loadCorpus } from './revision-corpus.mjs'
import { checkLine } from './revision-guard.mjs'
import { detect } from './prose-revision.mjs'

const challenge = JSON.parse(readFileSync(new URL('../examples/revision/challenge.json', import.meta.url), 'utf8'))

function fraction(sets, condition) {
  const matched = sets.flatMap((item,i) => condition(item) ? [i+1] : [])
  return { count:matched.length, total:sets.length, positions:matched }
}

export function evaluate(rows = loadCorpus(), stress = challenge) {
  const splits = {}
  for (const split of ['dev','regression']) {
    const group = rows.filter(r => r.split === split)
    const evidence = group.filter(r => r.issue === 'review')
    const surface = group.filter(r => r.issue !== 'review')
    splits[split] = {
      expectedHint:fraction(group,r => detect(r.source).some(h=>h.issue === r.issue)),
      flaggedKeep:fraction(group,r => detect(r.contrast).length > 0),
      evidenceRouted:fraction(evidence,r => checkLine(r.source,r.candidate).status !== 'author-review'),
      surfaceEscalated:fraction(surface,r => checkLine(r.source,r.candidate).status !== 'author-review'),
    }
  }
  const decisions = stress.mutations.map(([name,a,b])=>({ name,status:checkLine(a,b).status }))
  return {
    synthetic:true, independent:false, splits,
    challenge:{
      inspectionHits:fraction(stress.inspect,t => detect(t).length > 0),
      flaggedKeep:fraction(stress.keep,t => detect(t).length > 0),
      escalated:fraction(decisions,d => d.status !== 'author-review'),
      missedMutations:decisions.filter(d => d.status === 'author-review').map(d => d.name),
      decisions,
    },
    readerPreference:'NOT_MEASURED', semanticEquivalence:'UNKNOWN'
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(evaluate(),null,2))
