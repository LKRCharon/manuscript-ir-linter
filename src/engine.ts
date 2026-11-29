export const IR_VERSION = "0.1.0";
export type NodeKind = "book" | "chapter" | "section" | "paragraph";
export type DensityType =
  | "abstract"
  | "derivation"
  | "example"
  | "summary"
  | "transition";
export type Severity = "error" | "warning" | "info";
export interface Edge {
  to_id: string;
  relation: string;
  anchor?: string;
}
export interface LogicNode {
  id: string;
  kind: NodeKind;
  title: string;
  mission?: string;
  scope?: string | null;
  transition?: string;
  children?: LogicNode[];
  edges_to_siblings?: Edge[];
  promises_made?: { id: string; text: string }[];
  promises_fulfilled?: string[];
  concepts_used?: string[];
  density_type?: DensityType;
}
export interface Concept {
  id: string;
  term: string;
  banned_aliases?: string[];
  defined_at?: string | null;
  depends_on?: string[];
}
export interface ManuscriptIR {
  ir_version: string;
  document: LogicNode;
  concepts: Concept[];
  analysis?: {
    max_new_concepts_per_node?: number;
    max_abstract_streak?: number;
  };
}
export interface Finding {
  code: string;
  severity: Severity;
  message: string;
  node_id?: string;
  related_ids: string[];
}
export interface NodeRecord {
  id: string;
  node: LogicNode;
  parentId: string | null;
  order: number;
  end: number;
  depth: number;
}
export interface AnalysisResult {
  findings: Finding[];
  nodes: NodeRecord[];
  nodeById: Map<string, NodeRecord>;
  concepts: Concept[];
  conceptById: Map<string, Concept>;
  conceptUses: Map<string, string[]>;
}
export interface ImpactItem {
  node_id: string;
  reasons: string[];
}
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string";
const arr = (v: unknown) => (Array.isArray(v) ? v : []);
const allowedKinds = new Set(["book", "chapter", "section", "paragraph"]);
const allowedDensity = new Set([
  "abstract",
  "derivation",
  "example",
  "summary",
  "transition",
]);
const allowedRelations = new Set([
  "builds_on",
  "continues",
  "contrasts",
  "causes",
  "parallel",
  "elaborates",
]);
const childKind: Record<NodeKind, NodeKind | null> = {
  book: "chapter",
  chapter: "section",
  section: "paragraph",
  paragraph: null,
};

export function analyzeManuscript(input: unknown): AnalysisResult {
  const findings: Finding[] = [],
    nodes: NodeRecord[] = [],
    nodeById = new Map<string, NodeRecord>(),
    concepts: Concept[] = [],
    conceptById = new Map<string, Concept>(),
    conceptUses = new Map<string, string[]>();
  const add = (
    code: string,
    severity: Severity,
    message: string,
    node_id?: string,
    related_ids: string[] = [],
  ) =>
    findings.push({
      code,
      severity,
      message,
      ...(node_id ? { node_id } : {}),
      related_ids,
    });
  const empty = (): AnalysisResult => ({
    findings,
    nodes,
    nodeById,
    concepts,
    conceptById,
    conceptUses,
  });
  if (!isObj(input)) {
    add("IR_ROOT_INVALID", "error", "The IR root must be a JSON object.");
    return empty();
  }
  if (input.ir_version !== IR_VERSION)
    add(
      "IR_VERSION_UNSUPPORTED",
      "error",
      "Expected ir_version " + IR_VERSION + ".",
    );
  if (!isObj(input.document)) {
    add(
      "IR_DOCUMENT_MISSING",
      "error",
      "The IR must contain a document object.",
    );
    return empty();
  }
  const walk = (value: unknown, parent: NodeRecord | null): void => {
    if (!isObj(value)) {
      add("NODE_INVALID", "error", "Expected a node object.", parent?.id);
      return;
    }
    const id =
      isText(value.id) && value.id.trim()
        ? value.id.trim()
        : "@invalid-" + (nodes.length + 1);
    if (id.startsWith("@invalid-"))
      add("NODE_ID_MISSING", "error", "A node needs a non-empty id.", id);
    const kind = isText(value.kind) ? (value.kind as NodeKind) : "paragraph";
    if (!allowedKinds.has(kind))
      add(
        "NODE_KIND_INVALID",
        "error",
        "Node " + id + " has an unknown kind.",
        id,
      );
    if (!parent && kind !== "book")
      add(
        "ROOT_KIND_INVALID",
        "error",
        "The document root must be a book node.",
        id,
      );
    if (parent && childKind[parent.node.kind] !== kind)
      add(
        "NODE_HIERARCHY_INVALID",
        "error",
        "Invalid child kind under " + parent.node.kind + ".",
        id,
        [parent.id],
      );
    if (!isText(value.title) || !value.title.trim())
      add("NODE_TITLE_MISSING", "warning", "Node " + id + " has no title.", id);
    if (!isText(value.mission) || !value.mission.trim())
      add("MISSION_MISSING", "warning", "Node " + id + " has no mission.", id);
    for (const key of [
      "children",
      "concepts_used",
      "promises_made",
      "promises_fulfilled",
      "edges_to_siblings",
    ])
      if (value[key] !== undefined && !Array.isArray(value[key]))
        add(
          "NODE_FIELD_INVALID",
          "error",
          key + " on " + id + " must be an array.",
          id,
        );
    if (
      value.scope !== undefined &&
      value.scope !== null &&
      !isText(value.scope)
    )
      add(
        "NODE_FIELD_INVALID",
        "error",
        "scope on " + id + " must be text or null.",
        id,
      );
    if (
      value.density_type !== undefined &&
      !allowedDensity.has(String(value.density_type))
    )
      add(
        "DENSITY_TYPE_INVALID",
        "error",
        "Unsupported density type on " + id + ".",
        id,
      );
    const rec: NodeRecord = {
      id,
      node: value as unknown as LogicNode,
      parentId: parent?.id ?? null,
      order: nodes.length,
      end: nodes.length,
      depth: parent ? parent.depth + 1 : 0,
    };
    if (nodeById.has(id))
      add(
        "NODE_ID_DUPLICATE",
        "error",
        "Node id " + id + " is duplicated.",
        id,
      );
    else nodeById.set(id, rec);
    nodes.push(rec);
    for (const child of arr(value.children)) walk(child, rec);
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
    const id =
      isText(raw.id) && raw.id.trim() ? raw.id.trim() : "@invalid-concept";
    if (!isText(raw.id) || !raw.id.trim())
      add("CONCEPT_ID_MISSING", "error", "A concept needs a non-empty id.");
    if (!isText(raw.term) || !raw.term.trim())
      add(
        "CONCEPT_TERM_MISSING",
        "error",
        "Concept " + id + " needs a canonical term.",
      );
    if (conceptById.has(id)) {
      add(
        "CONCEPT_ID_DUPLICATE",
        "error",
        "Concept id " + id + " is duplicated.",
        undefined,
        [id],
      );
      continue;
    }
    if (nodeById.has(id))
      add("ID_COLLISION", "error", "A node and concept share id " + id, id);
    if (
      raw.defined_at !== undefined &&
      raw.defined_at !== null &&
      !isText(raw.defined_at)
    )
      add(
        "CONCEPT_FIELD_INVALID",
        "error",
        "defined_at on " + id + " must be a node id or null.",
      );
    if (raw.banned_aliases !== undefined && !Array.isArray(raw.banned_aliases))
      add(
        "CONCEPT_FIELD_INVALID",
        "error",
        "banned_aliases on " + id + " must be an array.",
      );
    if (raw.depends_on !== undefined && !Array.isArray(raw.depends_on))
      add(
        "CONCEPT_FIELD_INVALID",
        "error",
        "depends_on on " + id + " must be an array.",
      );
    const c = raw as unknown as Concept;
    concepts.push(c);
    conceptById.set(id, c);
    conceptUses.set(id, []);
  }
  for (const c of concepts) {
    if (!c.defined_at)
      add(
        "CONCEPT_UNDEFINED",
        "error",
        "Concept " + c.term + " has no definition location.",
        undefined,
        [c.id],
      );
    else if (!nodeById.has(c.defined_at))
      add(
        "CONCEPT_DEFINITION_UNKNOWN",
        "error",
        "Unknown definition node " + c.defined_at + ".",
        undefined,
        [c.id, c.defined_at],
      );
    for (const id of Array.isArray(c.depends_on) ? c.depends_on : []) {
      const dep = conceptById.get(id);
      if (!dep) {
        add(
          "CONCEPT_DEPENDENCY_UNKNOWN",
          "error",
          "Unknown prerequisite " + id + " for " + c.id + ".",
          undefined,
          [c.id, id],
        );
        continue;
      }
      const own = c.defined_at ? nodeById.get(c.defined_at) : undefined,
        required = dep.defined_at ? nodeById.get(dep.defined_at) : undefined;
      if (own && required && required.order > own.order)
        add(
          "CONCEPT_DEPENDENCY_ORDER",
          "error",
          "Prerequisite " + dep.term + " is introduced after " + c.term + ".",
          own.id,
          [c.id, id],
        );
    }
  }
  for (const rec of nodes)
    for (const id of Array.isArray(rec.node.concepts_used)
      ? rec.node.concepts_used
      : []) {
      const c = conceptById.get(id);
      if (!c) {
        add(
          "CONCEPT_USE_UNKNOWN",
          "error",
          "Unknown concept " + id + " is used here.",
          rec.id,
          [id],
        );
        continue;
      }
      conceptUses.get(id)!.push(rec.id);
      const def = c.defined_at ? nodeById.get(c.defined_at) : undefined;
      if (def && rec.order < def.order)
        add(
          "CONCEPT_USED_BEFORE_DEFINITION",
          "error",
          c.term + " is used before its definition.",
          rec.id,
          [id, def.id],
        );
    }
  const colors = new Map<string, number>(),
    cycles = new Set<string>();
  const visit = (id: string, stack: string[]): void => {
    if (colors.get(id) === 2) return;
    if (colors.get(id) === 1) {
      const cycle = stack.slice(stack.indexOf(id)).concat(id),
        key = [...new Set(cycle)].sort().join("|");
      if (!cycles.has(key)) {
        cycles.add(key);
        add(
          "CONCEPT_DEPENDENCY_CYCLE",
          "error",
          "Concept dependency cycle: " + cycle.join(" > ") + ".",
          undefined,
          cycle,
        );
      }
      return;
    }
    colors.set(id, 1);
    const dependencies = conceptById.get(id)?.depends_on;
    for (const dep of Array.isArray(dependencies) ? dependencies : [])
      if (conceptById.has(dep)) visit(dep, stack.concat(id));
    colors.set(id, 2);
  };
  concepts.forEach((c) => visit(c.id, []));
  for (const source of nodes)
    for (const edge of arr(source.node.edges_to_siblings)) {
      if (!isObj(edge) || !isText(edge.to_id)) {
        add(
          "SIBLING_EDGE_INVALID",
          "error",
          "Sibling edges need a to_id.",
          source.id,
        );
        continue;
      }
      const target = nodeById.get(edge.to_id);
      if (!target) {
        add(
          "SIBLING_EDGE_TARGET_UNKNOWN",
          "error",
          "Missing sibling target " + edge.to_id + ".",
          source.id,
          [edge.to_id],
        );
        continue;
      }
      if (source.parentId !== target.parentId || source.id === target.id)
        add(
          "SIBLING_EDGE_NOT_SIBLING",
          "error",
          edge.to_id + " is not a sibling of " + source.id + ".",
          source.id,
          [edge.to_id],
        );
      if (!isText(edge.relation) || !allowedRelations.has(edge.relation))
        add(
          "SIBLING_EDGE_RELATION_INVALID",
          "error",
          "Unsupported sibling relation.",
          source.id,
          [edge.to_id],
        );
      if (!isText(edge.anchor) || !edge.anchor.trim())
        add(
          "SIBLING_EDGE_ANCHOR_MISSING",
          "warning",
          "Sibling link has no transition anchor.",
          source.id,
          [edge.to_id],
        );
    }
  const promises = new Map<string, { owner: NodeRecord; text: string }>(),
    fulfillments = new Map<string, NodeRecord[]>();
  for (const rec of nodes)
    for (const p of arr(rec.node.promises_made)) {
      if (!isObj(p) || !isText(p.id) || !p.id.trim()) {
        add(
          "PROMISE_INVALID",
          "error",
          "A promise needs an id and text.",
          rec.id,
        );
        continue;
      }
      if (promises.has(p.id)) {
        add(
          "PROMISE_ID_DUPLICATE",
          "error",
          "Promise id " + p.id + " is duplicated.",
          rec.id,
          [p.id],
        );
        continue;
      }
      promises.set(p.id, { owner: rec, text: isText(p.text) ? p.text : p.id });
      fulfillments.set(p.id, []);
    }
  for (const rec of nodes)
    for (const id of Array.isArray(rec.node.promises_fulfilled)
      ? rec.node.promises_fulfilled
      : []) {
      const p = promises.get(id);
      if (!p) {
        add(
          "PROMISE_FULFILLMENT_UNKNOWN",
          "error",
          "Unknown promise " + id + " is marked fulfilled.",
          rec.id,
          [id],
        );
        continue;
      }
      fulfillments.get(id)!.push(rec);
      if (rec.order < p.owner.order)
        add(
          "PROMISE_FULFILLED_BEFORE_MADE",
          "error",
          "Promise " + id + " is fulfilled before introduced.",
          rec.id,
          [p.owner.id],
        );
    }
  for (const [id, p] of promises) {
    const at = fulfillments.get(id)!;
    if (!at.length) {
      add(
        "PROMISE_UNFULFILLED",
        "warning",
        "Promise has no recorded fulfillment: " + p.text,
        p.owner.id,
        [id],
      );
      continue;
    }
    if (at.length > 1)
      add(
        "PROMISE_FULFILLED_MULTIPLE",
        "warning",
        "Promise " + id + " is fulfilled more than once.",
        p.owner.id,
        at.map((x) => x.id),
      );
    if (
      !at.some((x) => x.order >= p.owner.order && x.order <= p.owner.end) &&
      at.some((x) => x.order > p.owner.end)
    )
      add(
        "PROMISE_CROSSES_SCOPE",
        "warning",
        "Promise " + id + " is fulfilled outside its introducing node.",
        p.owner.id,
        at.map((x) => x.id),
      );
  }
  let scope: string | null = null;
  for (const rec of nodes) {
    const next = isText(rec.node.scope) ? rec.node.scope.trim() : "";
    if (
      next &&
      scope !== null &&
      next !== scope &&
      !(rec.node.transition ?? "").trim()
    )
      add(
        "SCOPE_JUMP",
        "warning",
        "Scope changes to " + next + " without a transition note.",
        rec.id,
      );
    if (next) scope = next;
  }
  const config = isObj(input.analysis) ? input.analysis : {};
  const rawConceptLimit = config.max_new_concepts_per_node,
    limit =
      typeof rawConceptLimit === "number" &&
      Number.isInteger(rawConceptLimit) &&
      rawConceptLimit > 0
        ? rawConceptLimit
        : 3;
  const rawStreak = config.max_abstract_streak,
    streakLimit =
      typeof rawStreak === "number" &&
      Number.isInteger(rawStreak) &&
      rawStreak > 0
        ? rawStreak
        : 2;
  for (const rec of nodes) {
    const count = concepts.filter((c) => c.defined_at === rec.id).length;
    if (count > limit)
      add(
        "CONCEPT_LOAD_HIGH",
        "warning",
        count + " concepts are introduced here; limit is " + limit + ".",
        rec.id,
      );
  }
  const descendant = (rec: NodeRecord, parent: NodeRecord) => {
    let id = rec.parentId;
    while (id) {
      if (id === parent.id) return true;
      id = nodeById.get(id)?.parentId ?? null;
    }
    return false;
  };
  for (const section of nodes.filter((x) => x.node.kind === "section")) {
    let streak = 0,
      reported = false;
    for (const rec of nodes.filter(
      (x) =>
        x.node.kind === "paragraph" &&
        x.order > section.order &&
        x.order <= section.end &&
        descendant(x, section),
    )) {
      if (
        rec.node.density_type === "abstract" ||
        rec.node.density_type === "derivation"
      ) {
        streak++;
        if (streak > streakLimit && !reported) {
          add(
            "ABSTRACT_STREAK",
            "warning",
            "More than " +
              streakLimit +
              " abstract or derivation paragraphs occur without an example.",
            rec.id,
          );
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

export function findImpact(
  a: AnalysisResult,
  targetId: string,
  kind?: "node" | "concept",
): { node_id: string; reasons: string[] }[] {
  const seed = kind === "concept" ? undefined : a.nodeById.get(targetId),
    concept = kind === "node" ? undefined : a.conceptById.get(targetId);
  if (!seed && !concept) return [];
  const reasons = new Map<string, Set<string>>(),
    nodeQ = seed ? [seed.id] : [],
    conceptQ: string[] = concept ? [concept.id] : [],
    doneN = new Set<string>(),
    doneC = new Set<string>();
  const addNode = (id: string, why: string) => {
    if (seed?.id === id) return;
    const set = reasons.get(id) ?? new Set<string>();
    set.add(why);
    reasons.set(id, set);
    if (!nodeQ.includes(id)) nodeQ.push(id);
  };
  while (nodeQ.length || conceptQ.length) {
    while (nodeQ.length) {
      const id = nodeQ.shift()!;
      if (doneN.has(id)) continue;
      doneN.add(id);
      const rec = a.nodeById.get(id);
      if (!rec) continue;
      if (seed?.id === id)
        for (const nested of a.nodes)
          if (nested.order > rec.order && nested.order <= rec.end) {
            let p = nested.parentId,
              inside = false;
            while (p) {
              if (p === rec.id) {
                inside = true;
                break;
              }
              p = a.nodeById.get(p)?.parentId ?? null;
            }
            if (inside) addNode(nested.id, "nested under changed node " + id);
          }
      for (const edge of Array.isArray(rec.node.edges_to_siblings)
        ? rec.node.edges_to_siblings
        : [])
        if (a.nodeById.has(edge.to_id))
          addNode(edge.to_id, "follows " + id + " (" + edge.relation + ")");
      for (const c of a.concepts)
        if (c.defined_at === id && !conceptQ.includes(c.id))
          conceptQ.push(c.id);
    }
    while (conceptQ.length) {
      const id = conceptQ.shift()!;
      if (doneC.has(id)) continue;
      doneC.add(id);
      const c = a.conceptById.get(id);
      if (!c) continue;
      for (const dependent of a.concepts)
        if (
          Array.isArray(dependent.depends_on) &&
          dependent.depends_on.includes(id) &&
          !conceptQ.includes(dependent.id)
        )
          conceptQ.push(dependent.id);
      for (const usedAt of a.conceptUses.get(id) ?? [])
        addNode(usedAt, "uses concept " + c.term);
    }
  }
  return a.nodes
    .filter((n) => reasons.has(n.id))
    .map((n) => ({ node_id: n.id, reasons: [...reasons.get(n.id)!] }));
}
export function countBySeverity(items: Finding[]): Record<Severity, number> {
  return items.reduce<Record<Severity, number>>(
    (a, x) => {
      a[x.severity]++;
      return a;
    },
    { error: 0, warning: 0, info: 0 },
  );
}
