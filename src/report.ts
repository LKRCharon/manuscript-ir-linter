import {
  countBySeverity,
  type AnalysisResult,
  type LogicNode,
  type ManuscriptIR,
} from "./engine";
const esc = (x: unknown) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function createAuditReport(
  ir: ManuscriptIR,
  a: AnalysisResult,
  source: string,
): string {
  const counts = countBySeverity(a.findings);
  const tree = (n: LogicNode): string => {
    if (!n || typeof n !== "object" || typeof n.id !== "string") return "";
    const badges = a.findings
      .filter((x) => x.node_id === n.id)
      .map(
        (x) =>
          '<span class="badge ' +
          esc(x.severity) +
          '">' +
          esc(x.code) +
          "</span>",
      )
      .join("");
    const children = Array.isArray(n.children)
      ? n.children.map(tree).join("")
      : "";
    return (
      "<li><div class=node><div><b>" +
      esc(n.title || n.id) +
      "</b><small>" +
      esc(n.kind) +
      "  " +
      esc(n.id) +
      (n.density_type ? "  " + esc(n.density_type) : "") +
      "</small><p>" +
      esc(n.mission || "") +
      "</p></div><div>" +
      badges +
      "</div></div>" +
      (children ? "<ul>" + children + "</ul>" : "") +
      "</li>"
    );
  };
  const issues =
    a.findings
      .map(
        (x) =>
          "<tr><td>" +
          esc(x.severity) +
          "</td><td><code>" +
          esc(x.code) +
          "</code></td><td>" +
          esc(x.node_id || "Document") +
          "</td><td>" +
          esc(x.message) +
          "</td></tr>",
      )
      .join("") || "<tr><td colspan=4>No findings.</td></tr>";
  const terms =
    a.concepts
      .map(
        (x) =>
          "<tr><td><b>" +
          esc(x.term) +
          "</b><small>" +
          esc(x.id) +
          "</small></td><td>" +
          esc(x.defined_at || "Undefined") +
          "</td><td>" +
          esc((a.conceptUses.get(x.id) ?? []).join(", ") || "Not referenced") +
          "</td><td>" +
          esc(x.depends_on?.join(", ") || "None") +
          "</td></tr>",
      )
      .join("") || "<tr><td colspan=4>No concepts.</td></tr>";
  return `<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Audit report - ${esc(ir.document.title)}</title><style>
:root{font:14px system-ui,sans-serif;color:#1c2927;background:#f1f4f2}*{box-sizing:border-box}body{margin:0}header{padding:20px 5vw;background:white;border-bottom:1px solid #dce4e1}h1{font-size:22px;margin:0 0 4px;overflow-wrap:anywhere}header p,small{color:#61716d}main{max-width:1180px;margin:auto;padding:20px}section{margin-bottom:22px}h2{font-size:16px}table{width:100%;border-collapse:collapse;background:#fff}th,td{text-align:left;vertical-align:top;padding:9px;border-bottom:1px solid #e2e8e5;overflow-wrap:anywhere}th{font-size:10px;text-transform:uppercase;color:#61716d;background:#f8faf9}.stats{display:flex;gap:26px;padding:14px 0;border-bottom:1px solid #dce4e1}.stats b{display:block;font-size:19px}.stats small{font-size:10px}.error{color:#b3453d}.warning{color:#94630d}.tree,.tree ul{list-style:none;margin:0;padding-left:17px}.tree{padding:12px;background:white}.tree li{margin:4px 0}.node{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid #edf0ef}.node small{display:block;margin-top:3px}.node p{margin:4px 0 0;color:#61716d;font-size:11px}.node b{overflow-wrap:anywhere}details{background:white;padding:12px}pre{max-height:520px;overflow:auto;white-space:pre-wrap;word-break:break-word;font-size:11px}footer{padding:10px 5vw;color:#61716d;font-size:10px}@media(max-width:650px){main{padding:12px}table{display:block;overflow-x:auto}.node{flex-direction:column}}</style>
<body><header><h1>${esc(ir.document.title || "Manuscript audit")}</h1><p>Manuscript IR audit  ${esc(source)}  ${esc(new Date().toISOString())}</p></header><main>
<section class=stats><div><b>${a.nodes.length}</b><small>Nodes</small></div><div><b>${a.concepts.length}</b><small>Concepts</small></div><div><b class=error>${counts.error}</b><small>Errors</small></div><div><b class=warning>${counts.warning}</b><small>Warnings</small></div></section>
<section><h2>Findings</h2><table><thead><tr><th>Level</th><th>Rule</th><th>Node</th><th>Details</th></tr></thead><tbody>${issues}</tbody></table></section>
<section><h2>Logic tree</h2><ul class=tree>${tree(ir.document)}</ul></section>
<section><h2>Concept graph</h2><table><thead><tr><th>Term</th><th>Defined at</th><th>Used at</th><th>Depends on</th></tr></thead><tbody>${terms}</tbody></table></section>
<section><h2>Source IR</h2><details><summary>Show JSON snapshot</summary><pre>${esc(JSON.stringify(ir, null, 2))}</pre></details></section></main><footer>Generated locally by Manuscript IR Review. Includes the supplied IR snapshot.</footer></body></html>`;
}
