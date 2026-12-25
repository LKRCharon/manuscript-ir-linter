import {
  IR_VERSION,
  type Concept,
  type DensityType,
  type LogicNode,
  type ManuscriptIR,
} from "./engine";
import { parseBlocks, type BlockKind, type ProseProfile } from "./prose";

export interface MarkdownToIROptions {
  title?: string;
  profile?: ProseProfile;
  checkMission?: boolean;
  maxNewConceptsPerNode?: number;
  maxAbstractStreak?: number;
}

interface ParsedDirective {
  kind:
    | "concept"
    | "promise"
    | "fulfill"
    | "scope"
    | "transition"
    | "density"
    | "use"
    | "mission";
  raw: string;
}

const DIRECTIVE_RE = /<!--\s*ir:([a-z_-]+)\s+([\s\S]*?)-->/gi;

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-z_]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s,]+))/gi;
  for (const m of raw.matchAll(attrRe)) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return attrs;
}

function splitCsv(value?: string): string[] {
  if (!value) return [];
  return value
    .split(/[,，\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractDirectives(text: string): {
  cleanText: string;
  directives: ParsedDirective[];
} {
  const directives: ParsedDirective[] = [];
  const cleanText = text
    .replace(DIRECTIVE_RE, (_match, rawKind: string, body: string) => {
      const kind = rawKind.toLowerCase();
      if (
        kind === "concept" ||
        kind === "promise" ||
        kind === "fulfill" ||
        kind === "scope" ||
        kind === "transition" ||
        kind === "density" ||
        kind === "use" ||
        kind === "mission"
      ) {
        directives.push({ kind, raw: body.trim() });
      }
      return "";
    })
    .trim();
  return { cleanText, directives };
}

function headingLevel(text: string): number {
  const m = text.match(/^\s*(#{1,6})\s+/);
  return m ? m[1].length : 0;
}

function stripHeading(text: string): string {
  return text.replace(/^\s*#{1,6}\s+/, "").trim();
}

function deriveParagraphTitle(
  text: string,
  kind: BlockKind,
  fallbackIndex: number,
): string {
  if (kind === "code") return `Code block #${fallbackIndex}`;
  const cleaned = text
    .replace(/^[-*+>\d.)\s]+/, "")
    .replace(/[`*_#[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return `Paragraph ${fallbackIndex}`;
  const firstClause = cleaned.split(/[。！？!?\n.]/)[0]?.trim() || cleaned;
  return firstClause.length > 36
    ? firstClause.slice(0, 35) + "…"
    : firstClause;
}

function inferDensity(
  text: string,
  blockKind: BlockKind,
  sectionTitle: string,
): DensityType {
  if (blockKind === "code") return "example";
  if (
    /(?:总结|小结|结论|综上|summary|conclusion|takeaway)/i.test(sectionTitle) ||
    /^(?:综上|总结|总之|in summary|in conclusion|to summarize)/i.test(text)
  ) {
    return "summary";
  }
  if (
    /^(?:接下来|下面|下一节|此外，我们先|next,|in the next|moving on|transition)/i.test(
      text,
    ) &&
    text.length < 140
  ) {
    return "transition";
  }
  if (
    /(?:例如|比如|举例|案例|为例|的例子|实测|样本|实验|对照|for example|e\.g\.|benchmark|experiment|worked example)/i.test(
      text,
    ) ||
    (/\d+(?:\.\d+)?%/.test(text) && text.length < 260)
  ) {
    return "example";
  }
  if (
    /(?:证明|推导|定理|引理|公式|方程|theorem|lemma|proof|derivation|\$\$)/i.test(
      text,
    )
  ) {
    return "derivation";
  }
  return "abstract";
}

function slugify(text: string, fallback: string): string {
  const ascii = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
  return ascii || fallback;
}

export function markdownToIR(
  markdown: string,
  options: MarkdownToIROptions = {},
): ManuscriptIR {
  const rawBlocks = parseBlocks(markdown);
  const concepts: Concept[] = [];
  const conceptIds = new Set<string>();
  const usedIds = new Set<string>(["book"]);

  const uniqueId = (base: string): string => {
    let candidate = base;
    let n = 2;
    while (usedIds.has(candidate)) {
      candidate = `${base}-${n++}`;
    }
    usedIds.add(candidate);
    return candidate;
  };

  // Detect heading layout: single leading H1 acts as book title; H2 = chapter; H3+ = section.
  const headingBlocks = rawBlocks.filter((b) => b.kind === "heading");
  const h1Count = headingBlocks.filter((b) => headingLevel(b.text) === 1).length;
  const firstIsH1 =
    rawBlocks.length > 0 &&
    rawBlocks[0].kind === "heading" &&
    headingLevel(rawBlocks[0].text) === 1;
  const singleH1AsTitle = firstIsH1 && h1Count === 1;

  let bookTitle = options.title?.trim() || "Untitled Markdown Draft";
  let startIndex = 0;
  if (singleH1AsTitle) {
    bookTitle = stripHeading(rawBlocks[0].text) || bookTitle;
    startIndex = 1;
  }

  const chapters: LogicNode[] = [];
  let currentChapter: LogicNode | null = null;
  let currentSection: LogicNode | null = null;
  let chapterCounter = 0;
  let sectionCounter = 0;
  let paragraphCounter = 0;

  const ensureChapter = (title?: string): LogicNode => {
    if (!currentChapter) {
      chapterCounter += 1;
      const chTitle = title || `Chapter ${chapterCounter}`;
      currentChapter = {
        id: uniqueId(`ch-${chapterCounter}-${slugify(chTitle, "main")}`),
        kind: "chapter",
        title: chTitle,
        children: [],
      };
      chapters.push(currentChapter);
      currentSection = null;
    }
    return currentChapter;
  };

  const ensureSection = (title?: string): LogicNode => {
    const ch = ensureChapter();
    if (!currentSection) {
      sectionCounter += 1;
      const secTitle = title || `Section ${chapterCounter}.${sectionCounter}`;
      currentSection = {
        id: uniqueId(`sec-${chapterCounter}-${sectionCounter}`),
        kind: "section",
        title: secTitle,
        children: [],
      };
      ch.children!.push(currentSection);
    }
    return currentSection;
  };

  const applyDirectives = (node: LogicNode, directives: ParsedDirective[]) => {
    for (const d of directives) {
      if (d.kind === "scope") {
        node.scope = d.raw;
      } else if (d.kind === "transition") {
        node.transition = d.raw;
      } else if (d.kind === "mission") {
        node.mission = d.raw;
      } else if (d.kind === "density") {
        const val = d.raw.toLowerCase();
        if (
          val === "abstract" ||
          val === "derivation" ||
          val === "example" ||
          val === "summary" ||
          val === "transition"
        ) {
          node.density_type = val;
        }
      } else if (d.kind === "use") {
        const ids = splitCsv(d.raw);
        node.concepts_used = [...(node.concepts_used ?? []), ...ids];
      } else if (d.kind === "fulfill") {
        const ids = splitCsv(d.raw);
        node.promises_fulfilled = [...(node.promises_fulfilled ?? []), ...ids];
      } else if (d.kind === "promise") {
        const attrs = parseAttributes(d.raw);
        const id = attrs.id || uniqueId("promise");
        const text = attrs.text || d.raw;
        node.promises_made = [...(node.promises_made ?? []), { id, text }];
      } else if (d.kind === "concept") {
        const attrs = parseAttributes(d.raw);
        const id = attrs.id || slugify(attrs.term || d.raw, "concept");
        const term = attrs.term || id;
        if (!conceptIds.has(id)) {
          conceptIds.add(id);
          concepts.push({
            id,
            term,
            defined_at: node.id,
            ...(attrs.depends_on ? { depends_on: splitCsv(attrs.depends_on) } : {}),
            ...(attrs.banned ? { banned_aliases: splitCsv(attrs.banned) } : {}),
          });
        }
      }
    }
  };

  let pendingDirectives: ParsedDirective[] = [];

  for (let i = startIndex; i < rawBlocks.length; i += 1) {
    const block = rawBlocks[i];
    const { cleanText, directives } = extractDirectives(block.text);

    // Pure directive comment block attaches to the NEXT content/heading node
    if (!cleanText && directives.length > 0) {
      pendingDirectives.push(...directives);
      continue;
    }

    const combinedDirectives = [...pendingDirectives, ...directives];
    pendingDirectives = [];

    if (block.kind === "heading") {
      const level = headingLevel(cleanText);
      const headingText = stripHeading(cleanText);
      const isChapterHeading = singleH1AsTitle ? level <= 2 : level === 1;
      if (isChapterHeading) {
        chapterCounter += 1;
        sectionCounter = 0;
        currentChapter = {
          id: uniqueId(`ch-${chapterCounter}-${slugify(headingText, "ch")}`),
          kind: "chapter",
          title: headingText || `Chapter ${chapterCounter}`,
          line_start: block.lineStart,
          line_end: block.lineEnd,
          children: [],
        };
        applyDirectives(currentChapter, combinedDirectives);
        chapters.push(currentChapter);
        currentSection = null;
      } else {
        const ch = ensureChapter();
        sectionCounter += 1;
        currentSection = {
          id: uniqueId(
            `sec-${chapterCounter}-${sectionCounter}-${slugify(headingText, "sec")}`,
          ),
          kind: "section",
          title: headingText || `Section ${chapterCounter}.${sectionCounter}`,
          line_start: block.lineStart,
          line_end: block.lineEnd,
          children: [],
        };
        applyDirectives(currentSection, combinedDirectives);
        ch.children!.push(currentSection);
      }
      continue;
    }

    const sec = ensureSection();
    paragraphCounter += 1;
    const paraNode: LogicNode = {
      id: uniqueId(`p-${paragraphCounter}`),
      kind: "paragraph",
      title: deriveParagraphTitle(cleanText, block.kind, paragraphCounter),
      text: cleanText,
      block_kind: block.kind,
      line_start: block.lineStart,
      line_end: block.lineEnd,
      density_type: inferDensity(cleanText, block.kind, sec.title),
    };
    applyDirectives(paraNode, combinedDirectives);
    sec.children!.push(paraNode);
  }

  // If document had zero content blocks, provide an empty chapter so the IR root is still valid
  if (chapters.length === 0) {
    chapters.push({
      id: "ch-1",
      kind: "chapter",
      title: "Draft",
      children: [],
    });
  }

  // Attach any trailing directives to the last node or book
  if (pendingDirectives.length > 0) {
    const lastCh = chapters[chapters.length - 1];
    applyDirectives(lastCh, pendingDirectives);
  }

  return {
    ir_version: IR_VERSION,
    document: {
      id: "book",
      kind: "book",
      title: bookTitle,
      children: chapters,
    },
    concepts,
    analysis: {
      max_new_concepts_per_node: options.maxNewConceptsPerNode ?? 3,
      max_abstract_streak: options.maxAbstractStreak ?? 2,
      prose_profile: options.profile ?? "balanced",
      check_mission: options.checkMission ?? false,
    },
  };
}
