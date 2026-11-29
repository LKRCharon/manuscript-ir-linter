import demo from "../examples/demo.json";
import {
  analyzeManuscript,
  countBySeverity,
  findImpact,
  type AnalysisResult,
  type DensityType,
  type LogicNode,
  type ManuscriptIR,
  type NodeRecord,
} from "./engine";
import { createAuditReport } from "./report";
type Tab = "diagnostics" | "concepts" | "density" | "impact";
type Filter = "all" | "error" | "warning";
const sample = demo as unknown as ManuscriptIR;
const state = {
  ir: sample,
  result: analyzeManuscript(sample),
  fileName: "demo.json",
  selected: sample.document.id,
  tab: "diagnostics" as Tab,
  filter: "all" as Filter,
  impactTarget: "",
};
const el = <T extends HTMLElement>(id: string): T => {
  const x = document.getElementById(id);
  if (!x) throw Error("Missing #" + id);
  return x as T;
};
const esc = (x: unknown) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
let toastTimer = 0;
function toast(s: string) {
  const x = el<HTMLDivElement>("toast");
  x.textContent = s;
  x.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => x.classList.remove("show"), 2200);
}
function title(n?: NodeRecord) {
  return n ? n.node.title || n.id : "Unknown node";
}
function treeNode(n: LogicNode): string {
  if (!n || typeof n !== "object" || typeof n.id !== "string") return "";
  const r = state.result.nodeById.get(n.id);
  if (!r) return "";
  const f = state.result.findings.filter((x) => x.node_id === r.id),
    errors = f.filter((x) => x.severity === "error").length,
    total = f.length;
  return (
    '<li><button class="tree-node ' +
    (state.selected === r.id ? "selected" : "") +
    '" data-node="' +
    esc(r.id) +
    '" aria-current="' +
    (state.selected === r.id) +
    '"><span class=tree-kind>' +
    esc(n.kind[0]) +
    "</span><span class=tree-copy><span class=tree-title>" +
    esc(n.title || n.id) +
    "</span><span class=tree-mission>" +
    esc(n.mission || "") +
    '</span></span><span class="node-badge ' +
    (errors ? "" : "warning") +
    '">' +
    (total || "") +
    "</span></button>" +
    (Array.isArray(n.children) && n.children.length
      ? "<ul class=tree-list>" + n.children.map(treeNode).join("") + "</ul>"
      : "") +
    "</li>"
  );
}
function summary() {
  const c = countBySeverity(state.result.findings),
    selected = state.result.nodeById.get(state.selected);
  el<HTMLDivElement>("summary").innerHTML =
    "<div class=stat><strong>" +
    state.result.nodes.length +
    "</strong><span>Nodes</span></div><div class=stat><strong>" +
    state.result.concepts.length +
    "</strong><span>Concepts</span></div><div class=stat><strong class=error>" +
    c.error +
    "</strong><span>Errors</span></div><div class=stat><strong class=warning>" +
    c.warning +
    "</strong><span>Warnings</span></div><div class=selected-label>" +
    (selected ? "Selected: " + esc(title(selected)) : "") +
    "</div>";
  el<HTMLSpanElement>("node-count").textContent = String(
    state.result.nodes.length,
  );
  el<HTMLSpanElement>("finding-count").textContent = String(
    state.result.findings.length,
  );
  el<HTMLParagraphElement>("document-title").textContent =
    state.ir.document.title || "Untitled manuscript";
  el<HTMLSpanElement>("file-name").textContent = state.fileName;
}
function nodeLink(id: string) {
  const n = state.result.nodeById.get(id);
  return n
    ? '<button class=link data-node="' +
        esc(id) +
        '">' +
        esc(title(n)) +
        "</button>"
    : "<span class=caption>Missing: " + esc(id) + "</span>";
}
function diagnostics() {
  const list = state.result.findings.filter(
      (x) => state.filter === "all" || x.severity === state.filter,
    ),
    filters: Filter[] = ["all", "error", "warning"];
  const rows = list
    .map((x) => {
      const rel = x.related_ids
          .map((id) => (state.result.nodeById.has(id) ? nodeLink(id) : ""))
          .filter(Boolean)
          .join(", "),
        n = x.node_id ? state.result.nodeById.get(x.node_id) : undefined;
      return (
        '<article class=finding><span class="severity severity-' +
        x.severity +
        '">' +
        x.severity +
        "</span><div><span class=code>" +
        esc(x.code) +
        "</span><div class=message>" +
        esc(x.message) +
        "</div>" +
        (rel ? "<div class=related>Related: " + rel + "</div>" : "") +
        "</div>" +
        (n
          ? '<button class=location data-node="' +
            esc(n.id) +
            '">' +
            esc(title(n)) +
            "</button>"
          : "") +
        "</article>"
      );
    })
    .join("");
  return (
    "<div class=view-head><div><h2>Diagnostics</h2><p>Deterministic checks against the supplied IR.</p></div><span class=caption>" +
    list.length +
    " findings</span></div><div class=filters>" +
    filters
      .map(
        (f) =>
          '<button class=filter data-filter="' +
          f +
          '" aria-pressed="' +
          (state.filter === f) +
          '">' +
          (f === "all" ? "All" : f === "error" ? "Errors" : "Warnings") +
          "</button>",
      )
      .join("") +
    "</div>" +
    (rows
      ? "<div class=findings>" + rows + "</div>"
      : "<div class=empty>No findings for this filter.</div>")
  );
}
function concepts() {
  const data = [...state.result.concepts].sort(
    (a, b) =>
      (state.result.nodeById.get(a.defined_at || "")?.order ?? 999999) -
      (state.result.nodeById.get(b.defined_at || "")?.order ?? 999999),
  );
  const rows = data
    .map((c) => {
      const aliases = Array.isArray(c.banned_aliases) ? c.banned_aliases : [];
      const dependencies = Array.isArray(c.depends_on) ? c.depends_on : [];
      const uses = state.result.conceptUses.get(c.id) ?? [];
      const dependencyMarkup = dependencies
        .map(
          (id) =>
            "<span class=alias>requires " +
            esc(state.result.conceptById.get(id)?.term || id) +
            "</span>",
        )
        .join("");
      const aliasMarkup = aliases.length
        ? "<div class=alias>Avoid: " + esc(aliases.join(", ")) + "</div>"
        : "";
      const definitionMarkup = c.defined_at
        ? nodeLink(c.defined_at)
        : "<span class=caption>Undefined</span>";
      const usageMarkup =
        uses.map(nodeLink).join("") ||
        "<span class=alias>Not referenced</span>";
      return (
        "<article class=concept><div><div class=concept-name>" +
        esc(c.term || c.id) +
        "</div><div class=concept-id>" +
        esc(c.id) +
        "</div>" +
        aliasMarkup +
        "</div><div><span class=col-label>Defined at</span>" +
        definitionMarkup +
        "</div><div><span class=col-label>Prerequisites / references</span><div class=chips>" +
        (dependencyMarkup || "<span class=alias>No prerequisites</span>") +
        '</div><div class="chips uses">' +
        usageMarkup +
        "</div></div></article>"
      );
    })
    .join("");
  return (
    "<div class=view-head><div><h2>Concept graph</h2><p>Definitions, prerequisites, and references in reading order.</p></div><span class=caption>" +
    data.length +
    " concepts</span></div>" +
    (rows
      ? "<div class=concepts>" + rows + "</div>"
      : "<div class=empty>No concepts in this IR.</div>")
  );
}
const density: DensityType[] = [
    "abstract",
    "derivation",
    "example",
    "summary",
    "transition",
  ],
  densityLabel: Record<DensityType, string> = {
    abstract: "Abstract",
    derivation: "Derivation",
    example: "Example",
    summary: "Summary",
    transition: "Transition",
  };
function isDescendant(n: NodeRecord, parent: NodeRecord) {
  let id = n.parentId;
  while (id) {
    if (id === parent.id) return true;
    id = state.result.nodeById.get(id)?.parentId ?? null;
  }
  return false;
}
function densityView() {
  const sections = state.result.nodes.filter((x) => x.node.kind === "section"),
    legend = density
      .map(
        (d) =>
          '<span class=legend-item><i class="swatch density-' +
          d +
          '"></i>' +
          densityLabel[d] +
          "</span>",
      )
      .join("");
  const rows = sections
    .map((s) => {
      const ps = state.result.nodes.filter(
        (p) =>
          p.node.kind === "paragraph" &&
          p.order > s.order &&
          p.order <= s.end &&
          isDescendant(p, s),
      );
      const segments = ps
        .map((p) => {
          const d = p.node.density_type,
            cls = d && density.includes(d) ? "density-" + d : "density-none",
            issue = state.result.findings.some(
              (x) => x.node_id === p.id && x.code === "ABSTRACT_STREAK",
            );
          return (
            '<button class="segment ' +
            cls +
            (issue ? " density-alert" : "") +
            '" data-node="' +
            esc(p.id) +
            '" title="' +
            esc(
              (p.node.title || p.id) +
                "  " +
                (d ? densityLabel[d] : "Unclassified"),
            ) +
            '">' +
            esc(p.node.title || p.id) +
            "</button>"
          );
        })
        .join("");
      return (
        "<div class=density-row><div class=density-head><strong>" +
        esc(s.node.title || s.id) +
        "</strong><span class=caption>" +
        ps.length +
        " paragraphs</span></div><div class=strip>" +
        (segments || "<span class=caption>No paragraphs</span>") +
        "</div></div>"
      );
    })
    .join("");
  return (
    "<div class=view-head><div><h2>Abstract-to-concrete rhythm</h2><p>Paragraph tags in reading order. Red outlines mark abstract streaks.</p></div></div><div class=legend>" +
    legend +
    "</div>" +
    (rows || "<div class=empty>No sections found.</div>")
  );
}
function impactView() {
  const options: [string, string][] = [
      ...state.result.nodes.map(
        (n) =>
          ["node:" + n.id, "Node  " + (n.node.title || n.id)] as [
            string,
            string,
          ],
      ),
      ...state.result.concepts.map(
        (c) =>
          ["concept:" + c.id, "Concept  " + (c.term || c.id)] as [
            string,
            string,
          ],
      ),
    ],
    preferred = state.result.nodeById.has(state.selected)
      ? "node:" + state.selected
      : options[0]?.[0] || "",
    target = state.impactTarget || preferred,
    [kind, ...tail] = target.split(":"),
    id = tail.join(":"),
    items = id
      ? findImpact(state.result, id, kind === "concept" ? "concept" : "node")
      : [],
    rows = items
      .map(
        (x) =>
          "<div class=impact-row><div>" +
          nodeLink(x.node_id) +
          "</div><div class=reason>" +
          x.reasons.map(esc).join("<br>") +
          "</div></div>",
      )
      .join("");
  return (
    "<div class=view-head><div><h2>Change impact</h2><p>Follows sibling links, concept prerequisites, definitions, and references.</p></div></div><div class=impact-controls><label for=impact-target>Changed item</label><select id=impact-target>" +
    options
      .map(
        ([v, l]) =>
          '<option value="' +
          esc(v) +
          '" ' +
          (v === target ? "selected" : "") +
          ">" +
          esc(l) +
          "</option>",
      )
      .join("") +
    "</select></div><div class=caption style=margin-bottom:9px>" +
    items.length +
    " downstream nodes to review</div>" +
    (rows
      ? "<div class=impact-list>" + rows + "</div>"
      : "<div class=empty>No downstream nodes found.</div>")
  );
}
function renderView() {
  document
    .querySelectorAll<HTMLButtonElement>(".tab")
    .forEach((x) =>
      x.setAttribute("aria-selected", String(x.dataset.tab === state.tab)),
    );
  el<HTMLDivElement>("view").innerHTML =
    state.tab === "diagnostics"
      ? diagnostics()
      : state.tab === "concepts"
        ? concepts()
        : state.tab === "density"
          ? densityView()
          : impactView();
}
function render() {
  summary();
  el<HTMLDivElement>("tree").innerHTML =
    "<ul class=tree-list>" + treeNode(state.ir.document) + "</ul>";
  renderView();
}
function selectNode(id: string) {
  if (!state.result.nodeById.has(id)) return;
  state.selected = id;
  state.impactTarget = "node:" + id;
  render();
}
function load(value: unknown, name: string) {
  const result = analyzeManuscript(value);
  if (!result.nodes.length) {
    toast(result.findings[0]?.message || "No readable document tree.");
    return;
  }
  state.ir = value as ManuscriptIR;
  state.result = result;
  state.fileName = name;
  state.selected = result.nodes[0].id;
  state.filter = "all";
  state.tab = "diagnostics";
  state.impactTarget = "";
  render();
}
function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
el<HTMLButtonElement>("open-file").addEventListener("click", () =>
  el<HTMLInputElement>("file-input").click(),
);
el<HTMLButtonElement>("load-example").addEventListener("click", () =>
  load(sample, "demo.json"),
);
el<HTMLButtonElement>("export-report").addEventListener("click", () => {
  download(
    "audit-report.html",
    createAuditReport(state.ir, state.result, state.fileName),
    "text/html;charset=utf-8",
  );
  toast("Standalone audit report downloaded.");
});
el<HTMLInputElement>("file-input").addEventListener("change", async (e) => {
  const input = e.currentTarget as HTMLInputElement,
    file = input.files?.[0];
  if (!file) return;
  try {
    load(JSON.parse(await file.text()) as unknown, file.name);
  } catch (err) {
    toast(
      "Could not read JSON: " +
        (err instanceof Error ? err.message : "invalid file"),
    );
  }
  input.value = "";
});
document.querySelectorAll<HTMLButtonElement>(".tab").forEach((b) =>
  b.addEventListener("click", () => {
    state.tab = b.dataset.tab as Tab;
    renderView();
  }),
);
el<HTMLDivElement>("view").addEventListener("change", (e) => {
  if ((e.target as HTMLElement).id === "impact-target") {
    state.impactTarget = (e.target as HTMLSelectElement).value;
    renderView();
  }
});
document.addEventListener("click", (e) => {
  const t = e.target;
  if (!(t instanceof HTMLElement)) return;
  const n = t.closest<HTMLElement>("[data-node]");
  if (n?.dataset.node) {
    selectNode(n.dataset.node);
    return;
  }
  const f = t.closest<HTMLButtonElement>("[data-filter]");
  if (f?.dataset.filter) {
    state.filter = f.dataset.filter as Filter;
    renderView();
  }
});
render();
