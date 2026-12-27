// Local, conservative line edits. These are lexical checks, never proof of equivalence.
import { createHash } from 'node:crypto'

export const digest = value => createHash('sha256').update(value, 'utf8').digest('hex')
const codeEnv = /\\begin\{(ourcode|lstlisting\*?|Verbatim|verbatim\*?|minted|equation\*?|align\*?|gather\*?|displaymath|table\*?|figure\*?|tabular\*?|array|math|multline\*?)\}/
const structural = /^\s*(?:#{1,6}\s|[>|]|[-*+]\s|\d+[.)]\s|\\(?:begin|end|(?:sub)*section|chapter|label|caption|mypara|paragraph|input|include|newcommand|def|documentclass|usepackage)\b|%|<|~~~)/
const tick = '\x60'
const fenceStart = /^ {0,3}(\x60{3,}|~{3,})/
const escaped = (s,i) => {
  let n = 0
  while (i > 0 && s[--i] === '\\') n++
  return n % 2 === 1
}

// Whole-line units preserve exact source offsets, CRLF, and adjacent protected regions.
// Refuse ambiguous multi-line inline markup instead of guessing where prose resumes.
export function proseLines(text) {
  if (typeof text !== 'string' || !text.trim()) throw Error('expected nonempty manuscript')
  const rows = []
  let fence, end, line = 0
  for (const match of text.matchAll(/([^\r\n]*)(\r\n|\r|\n|$)/g)) {
    const raw = match[1]
    const start = match.index
    line++
    if (fence) {
      const close = raw.trim()
      if (close.length >= fence.length && [...close].every(c => c === fence[0])) fence = null
      continue
    }
    if (end) {
      if (end === '---' ? raw.trim() === end : raw.includes(end)) end = null
      continue
    }
    if (!raw.trim() || /^\s*%/.test(raw)) continue
    if (line === 1 && /^\uFEFF?---\s*$/.test(raw)) { end = '---'; continue }
    fence = raw.match(fenceStart)?.[1]
    if (fence) continue
    const env = raw.match(codeEnv)?.[1]
    const open = env ? '\\begin{' + env + '}' : ['\\[', '$$', '<!--', '<pre','<script','<style','<code'].find(s => raw.includes(s))
    if (open) {
      const closer = env ? '\\end{' + env + '}' :
        open === '\\[' ? '\\]' : open === '<!--' ? '-->' : open === '$$' ? '$$' : '</' + open.slice(1) + '>'
      if (!raw.slice(raw.indexOf(open) + open.length).includes(closer)) end = closer
      continue
    }
    if (/^(?: {4}|\t)/.test(raw) || structural.test(raw) || raw.includes('|') ||
        raw.includes('<!--') || /\\(?:begin|end|verb)\b/.test(raw)) continue
    if ([...raw.matchAll(/%/g)].some(m => !escaped(raw,m.index))) {
      // In plain text 15% is a quantity. In TeX keep the comment and its line untouched.
      if (/\\[a-zA-Z]+/.test(raw) || /(^|[^\d])%/.test(raw)) continue
    }
    if ([...raw.matchAll(/\$/g)].filter(m => !escaped(raw,m.index)).length % 2 ||
        (raw.split(tick).length - 1) % 2 || /\\\((?!.*\\\))/.test(raw)) continue
    if (raw.includes(tick + tick) && !raw.includes("''")) continue
    if (!/[\p{L}]/u.test(raw)) continue
    rows.push({ id:'L' + line, start, end:start + raw.length, text:raw })
  }
  return rows
}

// Keep protected inline spans byte-for-byte, including nested TeX arguments.
function markup(s, mask = false) {
  const items = []
  const token = /\\(?:[a-zA-Z@]+\*?|.)|\x60[^\x60]*\x60|\$[^$]*\$|https?:\/\/[^\s，。；）]+|\[[^\]]*\](?:\([^)]*\))?|<[^>]*>|[{}$%#&~^_|]|\*+|\x60/g
  for (let m; (m = token.exec(s));) {
    if (m[0][0] === '\\') {
      if (m[0] === '\\(') {
        const close = s.indexOf('\\)', token.lastIndex)
        token.lastIndex = close < 0 ? s.length : close + 2
      } else {
        while (token.lastIndex < s.length) {
          const group = s.slice(token.lastIndex).match(/^[ \t]*([{[])/)
          if (!group) break
          const open = group[1], close = open === '{' ? '}' : ']'
          let depth = 1
          token.lastIndex += group[0].length
          while (token.lastIndex < s.length && depth) {
            const i = token.lastIndex++
            if (escaped(s,i)) continue
            if (s[i] === open) depth++
            if (s[i] === close) depth--
          }
        }
      }
    }
    items.push({ start:m.index, end:token.lastIndex })
  }
  if (!mask) return items.map(m => s.slice(m.start,m.end))
  let pos = 0, text = ''
  for (const m of items) {
    text += s.slice(pos,m.start) + ' '.repeat(m.end - m.start)
    pos = m.end
  }
  return text + s.slice(pos)
}

export const proseMask = text => markup(text, true)

const quantity = /(?:[<>＝≥≤≈=]\s*)?[+−-]?(?:\d+(?:,\d{3})*(?:\.\d+)?|\.\d+)(?:[eE][+−-]?\d+)?(?:[ \t]*(?:\\?%|％|‰|个百分点|分钟|小时|千克|公里|毫秒|厘米|毫米|公斤|秒|天|年|月|日|克|米|次|篇|组|人|个|[a-zA-Zµμ°]+(?:\/[a-zA-Z]+)?))?/g
const qualifiers = /不(?:一定|代表|足以|能|可|会|支持|适用|显著|等于|超过|低于|少于)?|没有|未(?:能|必|见|发现|达到|检出|验证)?|无(?:法|效)?|只(?:有|能|限|适用|涉及|覆盖)?|仅(?:在|限|有|当|适用|覆盖)?|尚|除非|如果|若|至少|至多|最多|可能|或许|有望|推测|表明|证明|证实|严格控制|所有|全部|任何|均|都|一定|必然|完全|总是|显著|因果|导致|相关|因此|由此可见|改善|下降|升高|降低|增加|高于|低于|超过|小于|大于|优于|劣于|[?？]|\b(?:not|never|only|except|may|might|must|always|all|prove[sd]?|causes?|significant(?:ly)?|associated)\b/gi
const same = (a,b) => a.length === b.length && a.every((x,i) => x === b[i])
const clean = s => typeof s === 'string' && s.trim().length > 0

export function checkLine(original, candidate, locks = []) {
  if (![original,candidate].every(clean) || !Array.isArray(locks) || !locks.every(clean))
    throw Error('invalid line or locks')
  const blocked = [], review = []
  if (proseLines(candidate).length !== 1 || /[\u202a-\u202e\u2066-\u2069\u200b\ufeff]/i.test(candidate))
    blocked.push('unsupported')
  if (/[\r\n\u2028\u2029\0]/.test(candidate) || structural.test(candidate) ||
      original.match(/^\s*/)[0] !== candidate.match(/^\s*/)[0] ||
      original.match(/\s*$/)[0] !== candidate.match(/\s*$/)[0]) blocked.push('structure')
  if (!same(markup(original), markup(candidate))) blocked.push('markup')
  if (!same(original.match(quantity) ?? [],candidate.match(quantity) ?? [])) blocked.push('quantity')
  if (locks.some(term => original.split(term).length !== candidate.split(term).length)) blocked.push('locked-term')
  if (!same(original.match(qualifiers) ?? [],candidate.match(qualifiers) ?? [])) review.push('claim-or-scope')
  const names = s => s.match(/[A-Za-z][A-Za-z0-9_.-]*/g) ?? []
  if (!same(names(original), names(candidate))) review.push('term-or-order')
  if ((original.match(/[。！？!?]/g)?.length ?? 0) > (candidate.match(/[。！？!?]/g)?.length ?? 0))
    review.push('sentence-loss')
  return { status:blocked.length ? 'blocked' : review.length ? 'logic-review' : 'author-review',
    blocked, review, meaning:'UNKNOWN' }
}
