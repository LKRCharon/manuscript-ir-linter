import type { UnifiedAnalysisBundle } from "./index";
import type { RegressionDiagnostic } from "./regression";
import { splitSentences } from "./prose";

type Row = { id: string; text: string };
function rows(doc: UnifiedAnalysisBundle): Row[] {
  return doc.result.nodes.flatMap(({ id, node }) =>
    node.text && node.block_kind !== "code" && node.block_kind !== "heading"
      ? splitSentences(node.text).map(text => ({ id, text })) : []);
}

// Same counter, explicit subset wording, no fractions, decimals, ranges or units
// of another kind. This does not validate counts against a source table.
const subset = /(?<![\d.,\-−至到第])(\d{1,9})\s*(条|个|篇|项|例|名|次|份|组|人|张|种|所|家|段)[\u4e00-\u9fffA-Za-z]{1,14}?中[，,]?\s*(?:仅有|只有|共有|有|仅|恰有|其中有)\s*(\d{1,9})\s*\2(?!月|年|小时|百分点)/gu;
const modal = /无法|不能|不可以|不可|可以|能够|不足以|足以|并不能|并非|未能|未发现|发现|不支持|支持|不成立|成立|不证明|证明|不意味着|意味着|不具备|具备/g;
const negative = /^(?:无|不|并不|并非|未)/;
const scope = /(?:仅限于|限于|仅适用于|只有在|仅在|在)[^，。！？；\n]{3,76}?(?:条件下|前提下|情况下|范围内|场景下|样本上|数据集上)[，,]?/g;
const compact = (text: string) => text.replace(/\s/g,"");

function uniqueIndex(list: Row[], pattern: RegExp) {
  const index = new Map<string, Row | null>();
  for (const row of list) {
    const key = compact(row.text.replace(pattern, ""));
    if (key.length >= 6) index.set(key, index.has(key) ? null : row);
  }
  return index;
}

export function revisionSignals(base: UnifiedAnalysisBundle, head: UnifiedAnalysisBundle) {
  const before = rows(base), after = rows(head);
  const out: RegressionDiagnostic[] = [];
  const newTexts = new Set(after.map(r => compact(r.text)));
  const oldTexts = new Set(before.map(r => compact(r.text)));
  const oldClaims = uniqueIndex(before, /\d+/g);
  const oldCounts = new Set(before.flatMap(r => [...r.text.matchAll(subset)].map(m=>compact(m[0]))));
  for (const row of after) {
    if (oldTexts.has(compact(row.text))) continue;
    for (const m of row.text.matchAll(subset)) {
      if (oldCounts.has(compact(m[0]))) continue;
      if (Number(m[3]) <= Number(m[1])) {
        const prev = oldClaims.get(compact(row.text.replace(/\d+/g,"")));
        if (prev && [...prev.text.matchAll(subset)].length === 1)
          out.push({ code:"SUBSET_COUNT_CHANGED",severity:"warning",status:"introduced",
            before:prev.text,after:row.text,locations:["base:"+prev.id,"head:"+row.id],
            message:"组内计数有修改，尚未核实原表。",reason:"请确认样本版本、筛选规则和原始分组计数。这条提示不判定数字错误。" });
        continue;
      }
      out.push({ code: "SUBSET_EXCEEDS_TOTAL", severity: "error", status: "introduced",
        message: "子集数量 " + m[3] + " 超过总数 " + m[1] + "。", after: row.text,
        locations: [row.id], reason: "回查原表，确认分子和分母是否属于同一批对象。若是不同对象，请分别写清计数单位。" });
    }
  }
  // Compare marker presence on unchanged prose. Renumbering and grouped
  // citations do not count as deletions. Ignore code and ambiguous duplicates.
  const marker=/(?<![A-Za-z0-9_])\[[ \t]*[1-9]\d*(?:[ \t]*[-–—,，、][ \t]*[1-9]\d*)*[ \t]*\]|(?<=[A-Za-z0-9])\[[1-9]\d*\](?=[\u4e00-\u9fff（），、。,])|(?<=[A-Z][A-Za-z0-9\-]{1,36})\[[1-9]\d*\](?=\))|\\(?:cite[pt]?|autocite|parencite)\{[^}]+\}/gu;
  const current=uniqueIndex(after,marker);
  for(const [key,old] of uniqueIndex(before,marker)) {
    const now=current.get(key);
    if(!old || !now || old.text.search(marker)<0 || now.text.search(marker)>=0) continue;
    if(!/[\u4e00-\u9fff]{3}|[a-z]{4}\s+[a-z]{3}/i.test(now.text)) continue;
    out.push({code:"CITATION_REMOVED",severity:"warning",status:"introduced",
      before:old.text,after:now.text,locations:["base:"+old.id,"head:"+now.id],
      message:"原句的引文标记已消失。",
      reason:"检查引文是否移到同段其他位置、脚注或改用作者年份制。仅在原归因仍成立时恢复来源。"});
  }
  for (const pattern of [modal, scope]) {
    const next = uniqueIndex(after,pattern);
    for (const [key, old] of uniqueIndex(before,pattern)) {
      const now = next.get(key);
      if (!old || !now || newTexts.has(compact(old.text))) continue;
      const from = old.text.match(pattern) ?? [], to = now.text.match(pattern) ?? [];
      const polarity = pattern === modal;
      if (polarity) {
        if (from.length !== to.length || !from.some((t,i) => negative.test(t) !== negative.test(to[i]))) continue;
      } else if (from.length <= to.length) continue;
      out.push({ code: polarity ? "CLAIM_POLARITY_CHANGED" : "QUALIFIER_REMOVED",
        severity:"warning",status:"introduced",before:old.text,after:now.text,
        locations:["base:"+old.id,"head:"+now.id],
        message:polarity ? "结论的肯定或否定发生变化。" : "限定条件被移除。",
        reason:polarity ? "请逐项对照实验与结论，判断改动是否有新证据支持。" : "请核对限定条件是否已移到上文。若论断扩大到未验证的场景，请恢复原范围。" });
    }
  }
  return out;
}
