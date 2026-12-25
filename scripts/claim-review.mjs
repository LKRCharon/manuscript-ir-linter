// Usage: node scripts/claim-review.mjs '平均得分提升' abstract.json body.json
// Input: one or more MIL lint --json reports for sections of ONE manuscript.
// Output: local review candidates only. Check metric, baseline, split, precision
// and units against the source table before editing. Never auto-correct values.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function review(label, reports) {
  const key = label.trim().replace(/[ \t\r\n]+/g, "");
  if (!key) throw new Error("Provide an explicit metric phrase");
  const groups = new Map();
  for (const { file, report } of reports) {
    const blocks = report.prose?.blocks;
    if (report.tool !== "manuscript-ir-linter" || !Array.isArray(blocks))
      throw new Error("Expected MIL lint --json with prose enabled: " + file);
    for (const { kind, text, nodeId, lineStart, lineEnd } of blocks) {
      if (kind === "code" || kind === "heading") continue;
      const compact = text.replace(/(\d)\s+(?=\d)/g, "$1·").replace(/[ \t\r\n]+/g, "");
      let pos = 0;
      while ((pos = compact.indexOf(key, pos)) >= 0) {
        pos += key.length;
        const match = compact.slice(pos).match(/^(?:了|为|[:：])?([+−-]?\d+(?:\.\d+)?)(?!\d|\.\d|[eE][+-]?\d)(个百分点|百分点|[%％]|分|倍|毫秒|秒|ms|s\b)?/);
        if (!match) continue;
        const [, raw, suffix = ""] = match;
        const unit = suffix.replace("％", "%").replace("个百分点", "百分点");
        if (!suffix && /^[a-zA-Z]/.test(compact.slice(pos + match[0].length))) continue;
        const hits = groups.get(unit) ?? [];
        hits.push({ file, nodeId, lineStart, lineEnd, raw,
          context: compact.slice(Math.max(0, pos - key.length - 26), pos + match[0].length + 16) });
        groups.set(unit, hits);
      }
    }
  }
  return [...groups].map(([unit, hits]) => {
    const values = new Set(hits.map(h => Number(h.raw.replace("−", "-"))));
    return { label, unit, review: values.size > 1, hits };
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [, , label, ...files] = process.argv;
  if (!label || !files.length) throw new Error("Usage: node scripts/claim-review.mjs <phrase> <lint.json> ...");
  const reports = files.map(file => ({ file, report: JSON.parse(readFileSync(file, "utf8")) }));
  console.log(JSON.stringify(review(label, reports), null, 2));
}
