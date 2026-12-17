import {
  checksFor,
  countByLayer,
  countBySeverity,
  type AnalysisResult,
  type LogicNode,
  type ManuscriptIR,
} from "./engine";

const esc = (x: unknown) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c]!,
  );

export function createAuditReport(
  ir: ManuscriptIR,
  a: AnalysisResult,
  source: string,
): string {
  const counts = countBySeverity(a.findings);
  const layers = countByLayer(a.findings);

  const tree = (n: LogicNode): string => {
    if (!n || typeof n !== "object" || typeof n.id !== "string") return "";
    const badges = a.findings
      .filter((x) => x.node_id === n.id)
      .map(
        (x) =>
          `<span class="tag ${esc(x.severity)}">${esc(x.code)}</span>`,
      )
      .join("");
    const children = Array.isArray(n.children)
      ? n.children.map(tree).join("")
      : "";
    return (
      `<li><div class=node><div><b>${esc(n.title || n.id)}</b>` +
      `<small>${esc(n.kind)} · ${esc(n.id)}${n.density_type ? " · " + esc(n.density_type) : ""}</small>` +
      (n.mission ? `<p>${esc(n.mission)}</p>` : "") +
      `</div><div class=tags>${badges}</div></div>` +
      (children ? `<ul>${children}</ul>` : "") +
      `</li>`
    );
  };

  const issues =
    a.findings
      .map(
        (x) =>
          `<tr><td><span class="tag ${esc(x.severity)}">${esc(x.severity)}</span></td>` +
          `<td><span class="layer">${esc(x.layer)}</span></td>` +
          `<td><code>${esc(x.code)}</code></td>` +
          `<td><code>${esc(x.node_id || "document")}</code></td>` +
          `<td>${esc(x.message)}${x.suggestion ? `<div class=hint>→ ${esc(x.suggestion)}</div>` : ""}</td></tr>`,
      )
      .join("") || "<tr><td colspan=5>No findings.</td></tr>";

  const terms =
    a.concepts
      .map(
        (x) =>
          `<tr><td><b>${esc(x.term)}</b><small>${esc(x.id)}</small>` +
          (x.banned_aliases?.length
            ? `<div class=hint>Avoid: ${esc(x.banned_aliases.join(", "))}</div>`
            : "") +
          `</td><td>${esc(x.defined_at || "Undefined")}</td>` +
          `<td>${esc((a.conceptUses.get(x.id) ?? []).join(", ") || "—")}</td>` +
          `<td>${esc(x.depends_on?.join(", ") || "—")}</td></tr>`,
      )
      .join("") || "<tr><td colspan=4>No concepts.</td></tr>";

  const proseSection = a.prose
    ? `<section><h2>Prose Argument Summary (${esc(a.prose.profile)})</h2>
<div class=stats>
<div><b>${a.prose.metrics.blocks}</b><small>Blocks</small></div>
<div><b>${a.prose.metrics.paragraphs}</b><small>Paragraphs</small></div>
<div><b>${a.prose.metrics.claims}</b><small>Claims</small></div>
<div><b>${a.prose.metrics.evidence}</b><small>Evidence</small></div>
<div><b>${a.prose.metrics.bridges}</b><small>Bridges</small></div>
<div><b>${a.prose.metrics.cited}</b><small>Cited</small></div>
</div></section>`
    : "";

  return `<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Audit report — ${esc(ir.document.title)}</title><style>
:root{--paper:#faf8f4;--ink:#1b1d24;--soft:#595e6a;--quiet:#8a8f9a;--rule:rgba(27,29,36,.12);--cobalt:#2d4fd6;--vermilion:#c23b2b;--ochre:#9a6b12;font:14.5px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;color:var(--ink);background:var(--paper)}*{box-sizing:border-box}body{margin:0;padding:clamp(24px,4vw,52px) clamp(18px,5vw,64px)}main{max-width:1040px;margin:auto}header{padding-bottom:18px;border-bottom:1px solid var(--rule);margin-bottom:24px}h1{font:500 clamp(1.5rem,2.6vw,2.1rem)/1.2 "Newsreader","Songti SC",Georgia,serif;margin:0 0 6px;letter-spacing:-.02em}header p,small{color:var(--soft);margin:0;font-size:12.5px}section{margin-bottom:32px}h2{font:500 1.05rem/1.3 "Newsreader","Songti SC",Georgia,serif;margin:0 0 12px;padding-bottom:6px;border-bottom:1px solid var(--rule)}.stats{display:flex;flex-wrap:wrap;gap:14px 32px;padding:12px 0;border-bottom:1px solid var(--rule)}.stats b{display:block;font:600 22px/1.1 "Newsreader",Georgia,serif;font-variant-numeric:tabular-nums}.stats small{font-size:11px;color:var(--quiet)}.error{color:var(--vermilion)}.warning{color:var(--ochre)}.info{color:var(--cobalt)}table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:10px 10px 10px 0;border-bottom:1px solid var(--rule);overflow-wrap:anywhere}th{font-size:11px;font-weight:500;color:var(--quiet)}code{font:12px ui-monospace,SFMono-Regular,Menlo,monospace}.tag{font:600 10.5px ui-monospace,monospace;text-transform:uppercase;letter-spacing:.04em}.tag.error{color:var(--vermilion)}.tag.warning{color:var(--ochre)}.tag.info{color:var(--cobalt)}.layer{font-size:11.5px;color:var(--quiet)}.hint{margin-top:4px;font-size:12.5px;color:var(--soft)}.tree,.tree ul{list-style:none;margin:0;padding-left:16px}.tree{padding-left:0}.tree ul{border-left:1px solid var(--rule)}.node{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--rule)}.node small{display:block;color:var(--quiet);font-family:ui-monospace,monospace;font-size:11px}.node p{margin:3px 0 0;color:var(--soft);font-size:12.5px}.tags{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;align-content:flex-start}details{padding:10px 0}pre{max-height:520px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:11.5px/1.6 ui-monospace,monospace;background:rgba(27,29,36,.04);padding:14px;border-radius:4px}footer{margin-top:28px;padding-top:12px;border-top:1px solid var(--rule);color:var(--quiet);font-size:11.5px}</style>
<body><main><header><h1>${esc(ir.document.title || "Manuscript audit")}</h1><p>Manuscript IR + Prose Logic Audit · ${esc(source)} · IR ${esc(ir.ir_version)} · Profile: ${esc(a.proseProfile)} · ${esc(new Date().toISOString())}</p></header>
<section class=stats><div><b>${a.nodes.length}</b><small>Nodes</small></div><div><b>${a.concepts.length}</b><small>Concepts</small></div><div><b class=error>${counts.error}</b><small>Errors</small></div><div><b class=warning>${counts.warning}</b><small>Warnings</small></div><div><b class=info>${counts.info}</b><small>Info</small></div><div><b>${layers.structure} / ${layers.prose}</b><small>IR / Prose</small></div></section>
<p>Structure: ${checksFor(a).structure} · Evidence consistency: UNKNOWN · Semantic review: UNKNOWN</p>
${proseSection}
<section><h2>Findings</h2><table><thead><tr><th>Level</th><th>Layer</th><th>Rule</th><th>Node</th><th>Details</th></tr></thead><tbody>${issues}</tbody></table></section>
<section><h2>Logic tree</h2><ul class=tree>${tree(ir.document)}</ul></section>
<section><h2>Concept graph</h2><table><thead><tr><th>Term</th><th>Defined at</th><th>Used at</th><th>Depends on</th></tr></thead><tbody>${terms}</tbody></table></section>
<section><h2>Source IR</h2><details><summary>Show JSON snapshot</summary><pre>${esc(JSON.stringify(ir, null, 2))}</pre></details></section>
<footer>Generated locally by Manuscript IR Linter. Includes the supplied IR snapshot.</footer></main></body></html>`;
}
