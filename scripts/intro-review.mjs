// Offline companion to MIL deep-packet. All relations are author annotations.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const questions = {
  scene: "谁在什么情况下需要做判断？",
  stakes: "判断失误或维持现状有什么代价？",
  gap: "已有做法为什么还不够？",
  question: "哪一个问题能够统领后续工作？",
  problem: "这个子问题从何而来？",
  response: "论文具体研究什么？",
  bridge: "上一项工作留下了什么问题，或哪条标准可以迁移？",
};
const stages = ["scene", "stakes", "gap", "question"];
const kinds = ["parallel", "transfer", "dependency"];

export function review(packet, plan) {
  if (!packet || packet.mode !== "single" || !Array.isArray(packet.units) ||
      !/^[a-f0-9]{64}$/.test(packet.binding?.source_sha256 ?? "")) {
    throw Error("Use a single-document MIL deep-packet with a source binding");
  }
  const { source_sha256 } = packet.binding;
  const units = new Map();
  for (const u of packet.units) {
    if (u.doc !== "target" || !u.id || typeof u.text !== "string" || units.has(u.id))
      throw Error("Invalid or duplicate target unit");
    if (u.block_kind === "paragraph") units.set(u.id, { ...u, index: units.size });
    else units.set(u.id, null);
  }
  if (plan === undefined) {
    return {
      source_sha256, scene: "", stakes: "", gap: "", question: "",
      works: [{ name: "", problem: "", response: "" }],
      guide: questions,
      candidates: [...units.values()].filter(Boolean).map(({ id, text, section }) => ({ id, section, text })),
    };
  }
  if (plan?.source_sha256 !== source_sha256) throw Error("STALE: re-anchor against current packet");
  if (!Array.isArray(plan.works) || !plan.works.length) throw Error("Expected at least one work");
  const findings = [], anchors = [];
  const flag = (code, where, prompt) => findings.push({ code, where, prompt });
  function resolve(obj, key, prefix) {
    const where = prefix + "." + key;
    if (!obj[key]) {
      flag("UNMAPPED", where, questions[key]);
      return;
    }
    const u = units.get(obj[key]);
    if (!u) throw Error("Missing or non-prose anchor: " + where);
    anchors.push({ where, unit: u.id, section: u.section, text: u.text });
    return u;
  }
  const opening = stages.map(key => resolve(plan, key, "opening"));
  const names = new Set();
  let previous;
  for (const [i, work] of plan.works.entries()) {
    const name = work?.name;
    if (typeof name !== "string" || !name.trim() || names.has(name.trim()))
      throw Error("Each work needs a unique name");
    names.add(name.trim());
    const problem = resolve(work, "problem", name);
    const response = resolve(work, "response", name);
    if (problem && response && response.index < problem.index)
      flag("RESPONSE_FIRST", name, "先给方案、后讲困难是否有意为之？");
    if (response && opening[3] && response.index < opening[3].index)
      flag("LATE_QUESTION", name, "提出方案时读者是否已经理解总问题？");
    if (i) {
      if (!kinds.includes(work.relation)) throw Error("Use parallel, transfer or dependency");
      const bridge = resolve(work, "bridge", name);
      if (work.relation === "dependency" && previous && response &&
          previous.index >= response.index)
        flag("DEPENDENCY_ORDER", name, "正文是否先说明了被依赖的工作？");
      if (bridge && response && bridge.index > response.index)
        flag("LATE_BRIDGE", name, "承接理由是否可以移到新方法前？");
    }
    previous = response;
  }
  return { source_sha256, semantic_review: "UNKNOWN", works: plan.works.map(({ name, relation }, i) => i ? { name, relation } : { name }), anchors, findings };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [file, plan, extra] = process.argv.slice(2);
  if (!file || extra) throw Error("Usage: node scripts/intro-review.mjs packet.json [plan.json]");
  const read = f => JSON.parse(readFileSync(f, "utf8"));
  console.log(JSON.stringify(review(read(file), plan ? read(plan) : undefined), null, 2));
}
