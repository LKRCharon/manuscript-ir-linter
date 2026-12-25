// Compare human-anchored reports by rhetorical purpose, never by method index.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const cells = [
  ["scene", "场景"], ["stakes", "代价"], ["gap", "局限"], ["question", "总问题"],
];
const relations = { parallel: "并列", transfer: "迁移", dependency: "依赖" };
function safe(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/[\\|`*_\[\]~]/g, char => "\\" + char).replace(/\s+/gu, " ").trim();
}
function column(r) {
  if (r?.semantic_review !== "UNKNOWN" || !Array.isArray(r.anchors) ||
      !Array.isArray(r.works) || !r.works.length || !r.source_sha256)
    throw Error("Expected intro-review output, not a plan or packet");
  const items = new Map();
  for (const a of r.anchors) {
    if (!a.where || items.has(a.where) || !a.unit || typeof a.text !== "string")
      throw Error("Invalid or duplicate locator");
    items.set(a.where, "【" + safe(a.section || "—") + " · " + safe(a.unit) + "】" + safe(a.text));
  }
  const get = key => items.get(key) ?? "（未标注）";
  const sequence = r.works.map(({ name, relation }, i) => {
    if (typeof name !== "string" || !name.trim() || (i && !Object.hasOwn(relations, relation)))
      throw Error("Invalid annotated work");
    return [safe(name), i ? relations[relation] + " · " + get(name + ".bridge") : "首项",
      get(name + ".problem"), get(name + ".response")];
  });
  return { get, sequence };
}

export function compare(reference, draft) {
  const ref = column(reference), target = column(draft);
  const lines = ["# 绪论对读", "", "按写作任务对照。序号只在各自文稿内有效，未标注不代表正文缺失。", "",
    "| 任务 | 范本 | 目标稿 |", "|---|---|---|"];
  for (const [key, label] of cells) {
    const id = "opening." + key;
    lines.push("| " + [label, ref.get(id), target.get(id)].join(" | ") + " |");
  }
  for (const [label, doc] of [["范本", ref], ["目标稿", target]]) {
    lines.push("", "## " + label + "的研究顺序", "", "| 研究 | 与上项的关系及依据 | 困难 | 回应 |", "|---|---|---|---|");
    for (const row of doc.sequence) lines.push("| " + row.join(" | ") + " |");
  }
  lines.push("", "## 人工复核", "", "1. 遮住方法名，从场景能推出哪些困难？",
    "2. 删去中间一项，哪条理由随之消失？", "3. 换序后，所依赖的证据是否已经出现？", "",
    "范本与目标的语义对应仍需人工判断。以下为两份输入文稿的来源摘要。", "",
    "- " + safe(reference.source_sha256), "- " + safe(draft.source_sha256), "");
  return lines.join("\n");
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [ref, draft, extra] = process.argv.slice(2);
  if (!ref || !draft || extra) throw Error("Usage: node scripts/intro-compare.mjs reference.review.json draft.review.json");
  const load = p => JSON.parse(readFileSync(p, "utf8"));
  process.stdout.write(compare(load(ref), load(draft)));
}
