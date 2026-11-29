// examples/demo.json
var demo_default = {
  ir_version: "0.1.0",
  document: {
    id: "book",
    kind: "book",
    title: "Watermark Security: A Structured Review",
    mission: "Explain the threat model and a two-stage defense.",
    scope: "Scoring-stage red-green watermarking",
    children: [
      {
        id: "chapter-foundations",
        kind: "chapter",
        title: "1. Foundations",
        mission: "Establish the threat model and notation.",
        scope: "Scoring-stage red-green watermarking",
        edges_to_siblings: [
          {
            to_id: "chapter-defense",
            relation: "builds_on",
            anchor: "The threat model established here"
          }
        ],
        children: [
          {
            id: "section-threat",
            kind: "section",
            title: "1.1 Threat model",
            mission: "Define the attacker and protected signal.",
            promises_made: [
              {
                id: "promise-two-stages",
                text: "Compare both stages of the attack."
              }
            ],
            children: [
              {
                id: "p-threat",
                kind: "paragraph",
                title: "Attacker capabilities",
                mission: "Bound what the attacker can observe and change.",
                density_type: "abstract",
                scope: "Scoring-stage red-green watermarking"
              },
              {
                id: "p-score",
                kind: "paragraph",
                title: "Scoring stage",
                mission: "Introduce the scoring operation.",
                density_type: "derivation",
                concepts_used: ["theft-attack"],
                scope: "Scoring-stage red-green watermarking"
              },
              {
                id: "p-example",
                kind: "paragraph",
                title: "Worked example",
                mission: "Make the scoring rule concrete.",
                density_type: "example",
                concepts_used: ["green-list-bias"],
                promises_fulfilled: ["promise-two-stages"],
                scope: "Scoring-stage red-green watermarking"
              }
            ]
          },
          {
            id: "section-open-question",
            kind: "section",
            title: "1.2 Open question",
            mission: "Record a question for the defense chapter.",
            promises_made: [
              {
                id: "promise-auxiliary-case",
                text: "Explain when auxiliary erasure applies."
              }
            ],
            children: [
              {
                id: "p-question",
                kind: "paragraph",
                title: "Unresolved case",
                mission: "State the case requiring follow-up.",
                density_type: "abstract",
                concepts_used: ["theft-assisted-erasure"],
                scope: "Scoring-stage red-green watermarking"
              }
            ]
          }
        ]
      },
      {
        id: "chapter-defense",
        kind: "chapter",
        title: "2. Defense mechanisms",
        mission: "Compare auxiliary erasure with the scoring-stage threat.",
        scope: "Auxiliary erasure under a different observation model",
        children: [
          {
            id: "section-mechanism",
            kind: "section",
            title: "2.1 Auxiliary erasure",
            mission: "Define the operation and its prerequisites.",
            children: [
              {
                id: "p-prerequisites",
                kind: "paragraph",
                title: "Prerequisites",
                mission: "Introduce concepts required by the mechanism.",
                density_type: "abstract",
                concepts_used: ["theft-attack", "green-list-bias"],
                scope: "Auxiliary erasure under a different observation model"
              },
              {
                id: "p-mechanism",
                kind: "paragraph",
                title: "Mechanism",
                mission: "Explain how the operation changes the signal.",
                density_type: "derivation",
                concepts_used: [
                  "theft-attack",
                  "green-list-bias",
                  "erasure-window",
                  "auxiliary-budget"
                ],
                scope: "Auxiliary erasure under a different observation model"
              },
              {
                id: "p-mechanism-example",
                kind: "paragraph",
                title: "Numerical example",
                mission: "Show one concrete application.",
                density_type: "example",
                scope: "Auxiliary erasure under a different observation model"
              }
            ]
          }
        ]
      }
    ]
  },
  concepts: [
    {
      id: "theft-attack",
      term: "Theft attack",
      banned_aliases: ["model copying"],
      defined_at: "p-score",
      depends_on: []
    },
    {
      id: "green-list-bias",
      term: "Green-list bias",
      banned_aliases: ["green-token preference"],
      defined_at: "p-example",
      depends_on: ["theft-attack"]
    },
    {
      id: "theft-assisted-erasure",
      term: "Theft-assisted erasure",
      banned_aliases: ["assisted deletion"],
      defined_at: "p-mechanism",
      depends_on: ["theft-attack", "green-list-bias"]
    },
    {
      id: "erasure-window",
      term: "Erasure window",
      defined_at: "p-mechanism",
      depends_on: ["theft-assisted-erasure"]
    },
    {
      id: "auxiliary-budget",
      term: "Auxiliary budget",
      defined_at: "p-mechanism",
      depends_on: ["green-list-bias"]
    },
    {
      id: "erasure-limit",
      term: "Erasure limit",
      defined_at: "p-mechanism",
      depends_on: ["auxiliary-budget", "erasure-window"]
    }
  ],
  analysis: {
    max_new_concepts_per_node: 3,
    max_abstract_streak: 1
  }
};

// src/engine.ts
var IR_VERSION = "0.1.0";
var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isText = (v) => typeof v === "string";
var arr = (v) => Array.isArray(v) ? v : [];
var allowedKinds = new Set(["book", "chapter", "section", "paragraph"]);
var allowedDensity = new Set([
  "abstract",
  "derivation",
  "example",
  "summary",
  "transition"
]);
var allowedRelations = new Set([
  "builds_on",
  "continues",
  "contrasts",
  "causes",
  "parallel",
  "elaborates"
]);
var childKind = {
  book: "chapter",
  chapter: "section",
  section: "paragraph",
  paragraph: null
};
function analyzeManuscript(input) {
  const findings = [], nodes = [], nodeById = new Map, concepts = [], conceptById = new Map, conceptUses = new Map;
  const add = (code, severity, message, node_id, related_ids = []) => findings.push({
    code,
    severity,
    message,
    ...node_id ? { node_id } : {},
    related_ids
  });
  const empty = () => ({
    findings,
    nodes,
    nodeById,
    concepts,
    conceptById,
    conceptUses
  });
  if (!isObj(input)) {
    add("IR_ROOT_INVALID", "error", "The IR root must be a JSON object.");
    return empty();
  }
  if (input.ir_version !== IR_VERSION)
    add("IR_VERSION_UNSUPPORTED", "error", "Expected ir_version " + IR_VERSION + ".");
  if (!isObj(input.document)) {
    add("IR_DOCUMENT_MISSING", "error", "The IR must contain a document object.");
    return empty();
  }
  const walk = (value, parent) => {
    if (!isObj(value)) {
      add("NODE_INVALID", "error", "Expected a node object.", parent?.id);
      return;
    }
    const id = isText(value.id) && value.id.trim() ? value.id.trim() : "@invalid-" + (nodes.length + 1);
    if (id.startsWith("@invalid-"))
      add("NODE_ID_MISSING", "error", "A node needs a non-empty id.", id);
    const kind = isText(value.kind) ? value.kind : "paragraph";
    if (!allowedKinds.has(kind))
      add("NODE_KIND_INVALID", "error", "Node " + id + " has an unknown kind.", id);
    if (!parent && kind !== "book")
      add("ROOT_KIND_INVALID", "error", "The document root must be a book node.", id);
    if (parent && childKind[parent.node.kind] !== kind)
      add("NODE_HIERARCHY_INVALID", "error", "Invalid child kind under " + parent.node.kind + ".", id, [parent.id]);
    if (!isText(value.title) || !value.title.trim())
      add("NODE_TITLE_MISSING", "warning", "Node " + id + " has no title.", id);
    if (!isText(value.mission) || !value.mission.trim())
      add("MISSION_MISSING", "warning", "Node " + id + " has no mission.", id);
    for (const key of [
      "children",
      "concepts_used",
      "promises_made",
      "promises_fulfilled",
      "edges_to_siblings"
    ])
      if (value[key] !== undefined && !Array.isArray(value[key]))
        add("NODE_FIELD_INVALID", "error", key + " on " + id + " must be an array.", id);
    if (value.scope !== undefined && value.scope !== null && !isText(value.scope))
      add("NODE_FIELD_INVALID", "error", "scope on " + id + " must be text or null.", id);
    if (value.density_type !== undefined && !allowedDensity.has(String(value.density_type)))
      add("DENSITY_TYPE_INVALID", "error", "Unsupported density type on " + id + ".", id);
    const rec = {
      id,
      node: value,
      parentId: parent?.id ?? null,
      order: nodes.length,
      end: nodes.length,
      depth: parent ? parent.depth + 1 : 0
    };
    if (nodeById.has(id))
      add("NODE_ID_DUPLICATE", "error", "Node id " + id + " is duplicated.", id);
    else
      nodeById.set(id, rec);
    nodes.push(rec);
    for (const child of arr(value.children))
      walk(child, rec);
    rec.end = nodes.length - 1;
  };
  walk(input.document, null);
  if (!Array.isArray(input.concepts))
    add("CONCEPTS_INVALID", "error", "The IR must contain a concepts array.");
  for (const raw of arr(input.concepts)) {
    if (!isObj(raw)) {
      add("CONCEPT_INVALID", "error", "Every concept must be an object.");
      continue;
    }
    const id = isText(raw.id) && raw.id.trim() ? raw.id.trim() : "@invalid-concept";
    if (!isText(raw.id) || !raw.id.trim())
      add("CONCEPT_ID_MISSING", "error", "A concept needs a non-empty id.");
    if (!isText(raw.term) || !raw.term.trim())
      add("CONCEPT_TERM_MISSING", "error", "Concept " + id + " needs a canonical term.");
    if (conceptById.has(id)) {
      add("CONCEPT_ID_DUPLICATE", "error", "Concept id " + id + " is duplicated.", undefined, [id]);
      continue;
    }
    if (nodeById.has(id))
      add("ID_COLLISION", "error", "A node and concept share id " + id, id);
    if (raw.defined_at !== undefined && raw.defined_at !== null && !isText(raw.defined_at))
      add("CONCEPT_FIELD_INVALID", "error", "defined_at on " + id + " must be a node id or null.");
    if (raw.banned_aliases !== undefined && !Array.isArray(raw.banned_aliases))
      add("CONCEPT_FIELD_INVALID", "error", "banned_aliases on " + id + " must be an array.");
    if (raw.depends_on !== undefined && !Array.isArray(raw.depends_on))
      add("CONCEPT_FIELD_INVALID", "error", "depends_on on " + id + " must be an array.");
    const c = raw;
    concepts.push(c);
    conceptById.set(id, c);
    conceptUses.set(id, []);
  }
  for (const c of concepts) {
    if (!c.defined_at)
      add("CONCEPT_UNDEFINED", "error", "Concept " + c.term + " has no definition location.", undefined, [c.id]);
    else if (!nodeById.has(c.defined_at))
      add("CONCEPT_DEFINITION_UNKNOWN", "error", "Unknown definition node " + c.defined_at + ".", undefined, [c.id, c.defined_at]);
    for (const id of Array.isArray(c.depends_on) ? c.depends_on : []) {
      const dep = conceptById.get(id);
      if (!dep) {
        add("CONCEPT_DEPENDENCY_UNKNOWN", "error", "Unknown prerequisite " + id + " for " + c.id + ".", undefined, [c.id, id]);
        continue;
      }
      const own = c.defined_at ? nodeById.get(c.defined_at) : undefined, required = dep.defined_at ? nodeById.get(dep.defined_at) : undefined;
      if (own && required && required.order > own.order)
        add("CONCEPT_DEPENDENCY_ORDER", "error", "Prerequisite " + dep.term + " is introduced after " + c.term + ".", own.id, [c.id, id]);
    }
  }
  for (const rec of nodes)
    for (const id of Array.isArray(rec.node.concepts_used) ? rec.node.concepts_used : []) {
      const c = conceptById.get(id);
      if (!c) {
        add("CONCEPT_USE_UNKNOWN", "error", "Unknown concept " + id + " is used here.", rec.id, [id]);
        continue;
      }
      conceptUses.get(id).push(rec.id);
      const def = c.defined_at ? nodeById.get(c.defined_at) : undefined;
      if (def && rec.order < def.order)
        add("CONCEPT_USED_BEFORE_DEFINITION", "error", c.term + " is used before its definition.", rec.id, [id, def.id]);
    }
  const colors = new Map, cycles = new Set;
  const visit = (id, stack) => {
    if (colors.get(id) === 2)
      return;
    if (colors.get(id) === 1) {
      const cycle = stack.slice(stack.indexOf(id)).concat(id), key = [...new Set(cycle)].sort().join("|");
      if (!cycles.has(key)) {
        cycles.add(key);
        add("CONCEPT_DEPENDENCY_CYCLE", "error", "Concept dependency cycle: " + cycle.join(" > ") + ".", undefined, cycle);
      }
      return;
    }
    colors.set(id, 1);
    const dependencies = conceptById.get(id)?.depends_on;
    for (const dep of Array.isArray(dependencies) ? dependencies : [])
      if (conceptById.has(dep))
        visit(dep, stack.concat(id));
    colors.set(id, 2);
  };
  concepts.forEach((c) => visit(c.id, []));
  for (const source of nodes)
    for (const edge of arr(source.node.edges_to_siblings)) {
      if (!isObj(edge) || !isText(edge.to_id)) {
        add("SIBLING_EDGE_INVALID", "error", "Sibling edges need a to_id.", source.id);
        continue;
      }
      const target = nodeById.get(edge.to_id);
      if (!target) {
        add("SIBLING_EDGE_TARGET_UNKNOWN", "error", "Missing sibling target " + edge.to_id + ".", source.id, [edge.to_id]);
        continue;
      }
      if (source.parentId !== target.parentId || source.id === target.id)
        add("SIBLING_EDGE_NOT_SIBLING", "error", edge.to_id + " is not a sibling of " + source.id + ".", source.id, [edge.to_id]);
      if (!isText(edge.relation) || !allowedRelations.has(edge.relation))
        add("SIBLING_EDGE_RELATION_INVALID", "error", "Unsupported sibling relation.", source.id, [edge.to_id]);
      if (!isText(edge.anchor) || !edge.anchor.trim())
        add("SIBLING_EDGE_ANCHOR_MISSING", "warning", "Sibling link has no transition anchor.", source.id, [edge.to_id]);
    }
  const promises = new Map, fulfillments = new Map;
  for (const rec of nodes)
    for (const p of arr(rec.node.promises_made)) {
      if (!isObj(p) || !isText(p.id) || !p.id.trim()) {
        add("PROMISE_INVALID", "error", "A promise needs an id and text.", rec.id);
        continue;
      }
      if (promises.has(p.id)) {
        add("PROMISE_ID_DUPLICATE", "error", "Promise id " + p.id + " is duplicated.", rec.id, [p.id]);
        continue;
      }
      promises.set(p.id, { owner: rec, text: isText(p.text) ? p.text : p.id });
      fulfillments.set(p.id, []);
    }
  for (const rec of nodes)
    for (const id of Array.isArray(rec.node.promises_fulfilled) ? rec.node.promises_fulfilled : []) {
      const p = promises.get(id);
      if (!p) {
        add("PROMISE_FULFILLMENT_UNKNOWN", "error", "Unknown promise " + id + " is marked fulfilled.", rec.id, [id]);
        continue;
      }
      fulfillments.get(id).push(rec);
      if (rec.order < p.owner.order)
        add("PROMISE_FULFILLED_BEFORE_MADE", "error", "Promise " + id + " is fulfilled before introduced.", rec.id, [p.owner.id]);
    }
  for (const [id, p] of promises) {
    const at = fulfillments.get(id);
    if (!at.length) {
      add("PROMISE_UNFULFILLED", "warning", "Promise has no recorded fulfillment: " + p.text, p.owner.id, [id]);
      continue;
    }
    if (at.length > 1)
      add("PROMISE_FULFILLED_MULTIPLE", "warning", "Promise " + id + " is fulfilled more than once.", p.owner.id, at.map((x) => x.id));
    if (!at.some((x) => x.order >= p.owner.order && x.order <= p.owner.end) && at.some((x) => x.order > p.owner.end))
      add("PROMISE_CROSSES_SCOPE", "warning", "Promise " + id + " is fulfilled outside its introducing node.", p.owner.id, at.map((x) => x.id));
  }
  let scope = null;
  for (const rec of nodes) {
    const next = isText(rec.node.scope) ? rec.node.scope.trim() : "";
    if (next && scope !== null && next !== scope && !(rec.node.transition ?? "").trim())
      add("SCOPE_JUMP", "warning", "Scope changes to " + next + " without a transition note.", rec.id);
    if (next)
      scope = next;
  }
  const config = isObj(input.analysis) ? input.analysis : {};
  const rawConceptLimit = config.max_new_concepts_per_node, limit = typeof rawConceptLimit === "number" && Number.isInteger(rawConceptLimit) && rawConceptLimit > 0 ? rawConceptLimit : 3;
  const rawStreak = config.max_abstract_streak, streakLimit = typeof rawStreak === "number" && Number.isInteger(rawStreak) && rawStreak > 0 ? rawStreak : 2;
  for (const rec of nodes) {
    const count = concepts.filter((c) => c.defined_at === rec.id).length;
    if (count > limit)
      add("CONCEPT_LOAD_HIGH", "warning", count + " concepts are introduced here; limit is " + limit + ".", rec.id);
  }
  const descendant = (rec, parent) => {
    let id = rec.parentId;
    while (id) {
      if (id === parent.id)
        return true;
      id = nodeById.get(id)?.parentId ?? null;
    }
    return false;
  };
  for (const section of nodes.filter((x) => x.node.kind === "section")) {
    let streak = 0, reported = false;
    for (const rec of nodes.filter((x) => x.node.kind === "paragraph" && x.order > section.order && x.order <= section.end && descendant(x, section))) {
      if (rec.node.density_type === "abstract" || rec.node.density_type === "derivation") {
        streak++;
        if (streak > streakLimit && !reported) {
          add("ABSTRACT_STREAK", "warning", "More than " + streakLimit + " abstract or derivation paragraphs occur without an example.", rec.id);
          reported = true;
        }
      } else {
        streak = 0;
        reported = false;
      }
    }
  }
  return { findings, nodes, nodeById, concepts, conceptById, conceptUses };
}
function findImpact(a, targetId, kind) {
  const seed = kind === "concept" ? undefined : a.nodeById.get(targetId), concept = kind === "node" ? undefined : a.conceptById.get(targetId);
  if (!seed && !concept)
    return [];
  const reasons = new Map, nodeQ = seed ? [seed.id] : [], conceptQ = concept ? [concept.id] : [], doneN = new Set, doneC = new Set;
  const addNode = (id, why) => {
    if (seed?.id === id)
      return;
    const set = reasons.get(id) ?? new Set;
    set.add(why);
    reasons.set(id, set);
    if (!nodeQ.includes(id))
      nodeQ.push(id);
  };
  while (nodeQ.length || conceptQ.length) {
    while (nodeQ.length) {
      const id = nodeQ.shift();
      if (doneN.has(id))
        continue;
      doneN.add(id);
      const rec = a.nodeById.get(id);
      if (!rec)
        continue;
      if (seed?.id === id) {
        for (const nested of a.nodes)
          if (nested.order > rec.order && nested.order <= rec.end) {
            let p = nested.parentId, inside = false;
            while (p) {
              if (p === rec.id) {
                inside = true;
                break;
              }
              p = a.nodeById.get(p)?.parentId ?? null;
            }
            if (inside)
              addNode(nested.id, "nested under changed node " + id);
          }
      }
      for (const edge of Array.isArray(rec.node.edges_to_siblings) ? rec.node.edges_to_siblings : [])
        if (a.nodeById.has(edge.to_id))
          addNode(edge.to_id, "follows " + id + " (" + edge.relation + ")");
      for (const c of a.concepts)
        if (c.defined_at === id && !conceptQ.includes(c.id))
          conceptQ.push(c.id);
    }
    while (conceptQ.length) {
      const id = conceptQ.shift();
      if (doneC.has(id))
        continue;
      doneC.add(id);
      const c = a.conceptById.get(id);
      if (!c)
        continue;
      for (const dependent of a.concepts)
        if (Array.isArray(dependent.depends_on) && dependent.depends_on.includes(id) && !conceptQ.includes(dependent.id))
          conceptQ.push(dependent.id);
      for (const usedAt of a.conceptUses.get(id) ?? [])
        addNode(usedAt, "uses concept " + c.term);
    }
  }
  return a.nodes.filter((n) => reasons.has(n.id)).map((n) => ({ node_id: n.id, reasons: [...reasons.get(n.id)] }));
}
function countBySeverity(items) {
  return items.reduce((a, x) => {
    a[x.severity]++;
    return a;
  }, { error: 0, warning: 0, info: 0 });
}

// src/report.ts
var esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function createAuditReport(ir, a, source) {
  const counts = countBySeverity(a.findings);
  const tree = (n) => {
    if (!n || typeof n !== "object" || typeof n.id !== "string")
      return "";
    const badges = a.findings.filter((x) => x.node_id === n.id).map((x) => '<span class="badge ' + esc(x.severity) + '">' + esc(x.code) + "</span>").join("");
    const children = Array.isArray(n.children) ? n.children.map(tree).join("") : "";
    return "<li><div class=node><div><b>" + esc(n.title || n.id) + "</b><small>" + esc(n.kind) + "  " + esc(n.id) + (n.density_type ? "  " + esc(n.density_type) : "") + "</small><p>" + esc(n.mission || "") + "</p></div><div>" + badges + "</div></div>" + (children ? "<ul>" + children + "</ul>" : "") + "</li>";
  };
  const issues = a.findings.map((x) => "<tr><td>" + esc(x.severity) + "</td><td><code>" + esc(x.code) + "</code></td><td>" + esc(x.node_id || "Document") + "</td><td>" + esc(x.message) + "</td></tr>").join("") || "<tr><td colspan=4>No findings.</td></tr>";
  const terms = a.concepts.map((x) => "<tr><td><b>" + esc(x.term) + "</b><small>" + esc(x.id) + "</small></td><td>" + esc(x.defined_at || "Undefined") + "</td><td>" + esc((a.conceptUses.get(x.id) ?? []).join(", ") || "Not referenced") + "</td><td>" + esc(x.depends_on?.join(", ") || "None") + "</td></tr>").join("") || "<tr><td colspan=4>No concepts.</td></tr>";
  return `<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Audit report - ${esc(ir.document.title)}</title><style>
:root{font:14px system-ui,sans-serif;color:#1c2927;background:#f1f4f2}*{box-sizing:border-box}body{margin:0}header{padding:20px 5vw;background:white;border-bottom:1px solid #dce4e1}h1{font-size:22px;margin:0 0 4px;overflow-wrap:anywhere}header p,small{color:#61716d}main{max-width:1180px;margin:auto;padding:20px}section{margin-bottom:22px}h2{font-size:16px}table{width:100%;border-collapse:collapse;background:#fff}th,td{text-align:left;vertical-align:top;padding:9px;border-bottom:1px solid #e2e8e5;overflow-wrap:anywhere}th{font-size:10px;text-transform:uppercase;color:#61716d;background:#f8faf9}.stats{display:flex;gap:26px;padding:14px 0;border-bottom:1px solid #dce4e1}.stats b{display:block;font-size:19px}.stats small{font-size:10px}.error{color:#b3453d}.warning{color:#94630d}.tree,.tree ul{list-style:none;margin:0;padding-left:17px}.tree{padding:12px;background:white}.tree li{margin:4px 0}.node{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid #edf0ef}.node small{display:block;margin-top:3px}.node p{margin:4px 0 0;color:#61716d;font-size:11px}.node b{overflow-wrap:anywhere}details{background:white;padding:12px}pre{max-height:520px;overflow:auto;white-space:pre-wrap;word-break:break-word;font-size:11px}footer{padding:10px 5vw;color:#61716d;font-size:10px}@media(max-width:650px){main{padding:12px}table{display:block;overflow-x:auto}.node{flex-direction:column}}</style>
<body><header><h1>${esc(ir.document.title || "Manuscript audit")}</h1><p>Manuscript IR audit  ${esc(source)}  ${esc(new Date().toISOString())}</p></header><main>
<section class=stats><div><b>${a.nodes.length}</b><small>Nodes</small></div><div><b>${a.concepts.length}</b><small>Concepts</small></div><div><b class=error>${counts.error}</b><small>Errors</small></div><div><b class=warning>${counts.warning}</b><small>Warnings</small></div></section>
<section><h2>Findings</h2><table><thead><tr><th>Level</th><th>Rule</th><th>Node</th><th>Details</th></tr></thead><tbody>${issues}</tbody></table></section>
<section><h2>Logic tree</h2><ul class=tree>${tree(ir.document)}</ul></section>
<section><h2>Concept graph</h2><table><thead><tr><th>Term</th><th>Defined at</th><th>Used at</th><th>Depends on</th></tr></thead><tbody>${terms}</tbody></table></section>
<section><h2>Source IR</h2><details><summary>Show JSON snapshot</summary><pre>${esc(JSON.stringify(ir, null, 2))}</pre></details></section></main><footer>Generated locally by Manuscript IR Review. Includes the supplied IR snapshot.</footer></body></html>`;
}

// src/main.ts
var sample = demo_default;
var state = {
  ir: sample,
  result: analyzeManuscript(sample),
  fileName: "demo.json",
  selected: sample.document.id,
  tab: "diagnostics",
  filter: "all",
  impactTarget: ""
};
var el = (id) => {
  const x = document.getElementById(id);
  if (!x)
    throw Error("Missing #" + id);
  return x;
};
var esc2 = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var toastTimer = 0;
function toast(s) {
  const x = el("toast");
  x.textContent = s;
  x.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => x.classList.remove("show"), 2200);
}
function title(n) {
  return n ? n.node.title || n.id : "Unknown node";
}
function treeNode(n) {
  if (!n || typeof n !== "object" || typeof n.id !== "string")
    return "";
  const r = state.result.nodeById.get(n.id);
  if (!r)
    return "";
  const f = state.result.findings.filter((x) => x.node_id === r.id), errors = f.filter((x) => x.severity === "error").length, total = f.length;
  return '<li><button class="tree-node ' + (state.selected === r.id ? "selected" : "") + '" data-node="' + esc2(r.id) + '" aria-current="' + (state.selected === r.id) + '"><span class=tree-kind>' + esc2(n.kind[0]) + "</span><span class=tree-copy><span class=tree-title>" + esc2(n.title || n.id) + "</span><span class=tree-mission>" + esc2(n.mission || "") + '</span></span><span class="node-badge ' + (errors ? "" : "warning") + '">' + (total || "") + "</span></button>" + (Array.isArray(n.children) && n.children.length ? "<ul class=tree-list>" + n.children.map(treeNode).join("") + "</ul>" : "") + "</li>";
}
function summary() {
  const c = countBySeverity(state.result.findings), selected = state.result.nodeById.get(state.selected);
  el("summary").innerHTML = "<div class=stat><strong>" + state.result.nodes.length + "</strong><span>Nodes</span></div><div class=stat><strong>" + state.result.concepts.length + "</strong><span>Concepts</span></div><div class=stat><strong class=error>" + c.error + "</strong><span>Errors</span></div><div class=stat><strong class=warning>" + c.warning + "</strong><span>Warnings</span></div><div class=selected-label>" + (selected ? "Selected: " + esc2(title(selected)) : "") + "</div>";
  el("node-count").textContent = String(state.result.nodes.length);
  el("finding-count").textContent = String(state.result.findings.length);
  el("document-title").textContent = state.ir.document.title || "Untitled manuscript";
  el("file-name").textContent = state.fileName;
}
function nodeLink(id) {
  const n = state.result.nodeById.get(id);
  return n ? '<button class=link data-node="' + esc2(id) + '">' + esc2(title(n)) + "</button>" : "<span class=caption>Missing: " + esc2(id) + "</span>";
}
function diagnostics() {
  const list = state.result.findings.filter((x) => state.filter === "all" || x.severity === state.filter), filters = ["all", "error", "warning"];
  const rows = list.map((x) => {
    const rel = x.related_ids.map((id) => state.result.nodeById.has(id) ? nodeLink(id) : "").filter(Boolean).join(", "), n = x.node_id ? state.result.nodeById.get(x.node_id) : undefined;
    return '<article class=finding><span class="severity severity-' + x.severity + '">' + x.severity + "</span><div><span class=code>" + esc2(x.code) + "</span><div class=message>" + esc2(x.message) + "</div>" + (rel ? "<div class=related>Related: " + rel + "</div>" : "") + "</div>" + (n ? '<button class=location data-node="' + esc2(n.id) + '">' + esc2(title(n)) + "</button>" : "") + "</article>";
  }).join("");
  return "<div class=view-head><div><h2>Diagnostics</h2><p>Deterministic checks against the supplied IR.</p></div><span class=caption>" + list.length + " findings</span></div><div class=filters>" + filters.map((f) => '<button class=filter data-filter="' + f + '" aria-pressed="' + (state.filter === f) + '">' + (f === "all" ? "All" : f === "error" ? "Errors" : "Warnings") + "</button>").join("") + "</div>" + (rows ? "<div class=findings>" + rows + "</div>" : "<div class=empty>No findings for this filter.</div>");
}
function concepts() {
  const data = [...state.result.concepts].sort((a, b) => (state.result.nodeById.get(a.defined_at || "")?.order ?? 999999) - (state.result.nodeById.get(b.defined_at || "")?.order ?? 999999));
  const rows = data.map((c) => {
    const aliases = Array.isArray(c.banned_aliases) ? c.banned_aliases : [];
    const dependencies = Array.isArray(c.depends_on) ? c.depends_on : [];
    const uses = state.result.conceptUses.get(c.id) ?? [];
    const dependencyMarkup = dependencies.map((id) => "<span class=alias>requires " + esc2(state.result.conceptById.get(id)?.term || id) + "</span>").join("");
    const aliasMarkup = aliases.length ? "<div class=alias>Avoid: " + esc2(aliases.join(", ")) + "</div>" : "";
    const definitionMarkup = c.defined_at ? nodeLink(c.defined_at) : "<span class=caption>Undefined</span>";
    const usageMarkup = uses.map(nodeLink).join("") || "<span class=alias>Not referenced</span>";
    return "<article class=concept><div><div class=concept-name>" + esc2(c.term || c.id) + "</div><div class=concept-id>" + esc2(c.id) + "</div>" + aliasMarkup + "</div><div><span class=col-label>Defined at</span>" + definitionMarkup + "</div><div><span class=col-label>Prerequisites / references</span><div class=chips>" + (dependencyMarkup || "<span class=alias>No prerequisites</span>") + '</div><div class="chips uses">' + usageMarkup + "</div></div></article>";
  }).join("");
  return "<div class=view-head><div><h2>Concept graph</h2><p>Definitions, prerequisites, and references in reading order.</p></div><span class=caption>" + data.length + " concepts</span></div>" + (rows ? "<div class=concepts>" + rows + "</div>" : "<div class=empty>No concepts in this IR.</div>");
}
var density = [
  "abstract",
  "derivation",
  "example",
  "summary",
  "transition"
];
var densityLabel = {
  abstract: "Abstract",
  derivation: "Derivation",
  example: "Example",
  summary: "Summary",
  transition: "Transition"
};
function isDescendant(n, parent) {
  let id = n.parentId;
  while (id) {
    if (id === parent.id)
      return true;
    id = state.result.nodeById.get(id)?.parentId ?? null;
  }
  return false;
}
function densityView() {
  const sections = state.result.nodes.filter((x) => x.node.kind === "section"), legend = density.map((d) => '<span class=legend-item><i class="swatch density-' + d + '"></i>' + densityLabel[d] + "</span>").join("");
  const rows = sections.map((s) => {
    const ps = state.result.nodes.filter((p) => p.node.kind === "paragraph" && p.order > s.order && p.order <= s.end && isDescendant(p, s));
    const segments = ps.map((p) => {
      const d = p.node.density_type, cls = d && density.includes(d) ? "density-" + d : "density-none", issue = state.result.findings.some((x) => x.node_id === p.id && x.code === "ABSTRACT_STREAK");
      return '<button class="segment ' + cls + (issue ? " density-alert" : "") + '" data-node="' + esc2(p.id) + '" title="' + esc2((p.node.title || p.id) + "  " + (d ? densityLabel[d] : "Unclassified")) + '">' + esc2(p.node.title || p.id) + "</button>";
    }).join("");
    return "<div class=density-row><div class=density-head><strong>" + esc2(s.node.title || s.id) + "</strong><span class=caption>" + ps.length + " paragraphs</span></div><div class=strip>" + (segments || "<span class=caption>No paragraphs</span>") + "</div></div>";
  }).join("");
  return "<div class=view-head><div><h2>Abstract-to-concrete rhythm</h2><p>Paragraph tags in reading order. Red outlines mark abstract streaks.</p></div></div><div class=legend>" + legend + "</div>" + (rows || "<div class=empty>No sections found.</div>");
}
function impactView() {
  const options = [
    ...state.result.nodes.map((n) => ["node:" + n.id, "Node  " + (n.node.title || n.id)]),
    ...state.result.concepts.map((c) => ["concept:" + c.id, "Concept  " + (c.term || c.id)])
  ], preferred = state.result.nodeById.has(state.selected) ? "node:" + state.selected : options[0]?.[0] || "", target = state.impactTarget || preferred, [kind, ...tail] = target.split(":"), id = tail.join(":"), items = id ? findImpact(state.result, id, kind === "concept" ? "concept" : "node") : [], rows = items.map((x) => "<div class=impact-row><div>" + nodeLink(x.node_id) + "</div><div class=reason>" + x.reasons.map(esc2).join("<br>") + "</div></div>").join("");
  return "<div class=view-head><div><h2>Change impact</h2><p>Follows sibling links, concept prerequisites, definitions, and references.</p></div></div><div class=impact-controls><label for=impact-target>Changed item</label><select id=impact-target>" + options.map(([v, l]) => '<option value="' + esc2(v) + '" ' + (v === target ? "selected" : "") + ">" + esc2(l) + "</option>").join("") + "</select></div><div class=caption style=margin-bottom:9px>" + items.length + " downstream nodes to review</div>" + (rows ? "<div class=impact-list>" + rows + "</div>" : "<div class=empty>No downstream nodes found.</div>");
}
function renderView() {
  document.querySelectorAll(".tab").forEach((x) => x.setAttribute("aria-selected", String(x.dataset.tab === state.tab)));
  el("view").innerHTML = state.tab === "diagnostics" ? diagnostics() : state.tab === "concepts" ? concepts() : state.tab === "density" ? densityView() : impactView();
}
function render() {
  summary();
  el("tree").innerHTML = "<ul class=tree-list>" + treeNode(state.ir.document) + "</ul>";
  renderView();
}
function selectNode(id) {
  if (!state.result.nodeById.has(id))
    return;
  state.selected = id;
  state.impactTarget = "node:" + id;
  render();
}
function load(value, name) {
  const result = analyzeManuscript(value);
  if (!result.nodes.length) {
    toast(result.findings[0]?.message || "No readable document tree.");
    return;
  }
  state.ir = value;
  state.result = result;
  state.fileName = name;
  state.selected = result.nodes[0].id;
  state.filter = "all";
  state.tab = "diagnostics";
  state.impactTarget = "";
  render();
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type })), a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
el("open-file").addEventListener("click", () => el("file-input").click());
el("load-example").addEventListener("click", () => load(sample, "demo.json"));
el("export-report").addEventListener("click", () => {
  download("audit-report.html", createAuditReport(state.ir, state.result, state.fileName), "text/html;charset=utf-8");
  toast("Standalone audit report downloaded.");
});
el("file-input").addEventListener("change", async (e) => {
  const input = e.currentTarget, file = input.files?.[0];
  if (!file)
    return;
  try {
    load(JSON.parse(await file.text()), file.name);
  } catch (err) {
    toast("Could not read JSON: " + (err instanceof Error ? err.message : "invalid file"));
  }
  input.value = "";
});
document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => {
  state.tab = b.dataset.tab;
  renderView();
}));
el("view").addEventListener("change", (e) => {
  if (e.target.id === "impact-target") {
    state.impactTarget = e.target.value;
    renderView();
  }
});
document.addEventListener("click", (e) => {
  const t = e.target;
  if (!(t instanceof HTMLElement))
    return;
  const n = t.closest("[data-node]");
  if (n?.dataset.node) {
    selectNode(n.dataset.node);
    return;
  }
  const f = t.closest("[data-filter]");
  if (f?.dataset.filter) {
    state.filter = f.dataset.filter;
    renderView();
  }
});
render();
