import {
  IR_VERSION,
  type DensityType,
  type LogicNode,
  type ManuscriptIR,
} from "./engine";
import type { ProseProfile } from "./prose";

export interface LatexToIROptions {
  title?: string;
  profile?: ProseProfile;
  checkMission?: boolean;
  /** Optional section title substring to extract only that section (e.g. "实践与应用"). */
  sectionFilter?: string;
}

export interface LatexSignals {
  figures: number;
  codeBlocks: number;
  equations: number;
  crossRefs: string[];
  citations: string[];
  footnotes: number;
  urls: number;
}

export function looksLikeLatex(text: string): boolean {
  return /\\(?:chapter|section|subsection|subsubsection|mypara|begin\{lstlisting\}|begin\{figure\}|begin\{equation\})/.test(
    text,
  );
}

function cleanLatexInline(raw: string): string {
  return raw
    .replace(/%[^\n]*/g, "")
    .replace(/\\label\{[^}]*\}/g, "")
    .replace(/\\chapterauthor\{[^}]*\}/g, "")
    .replace(/\\zzk\{[^}]*\}/g, "")
    .replace(/\\newpage/g, "")
    .replace(/\\(?:textbf|emph|textit|texttt|underline)\{([^}]*)\}/g, "$1")
    .replace(/\\footnote\{\\url\{([^}]*)\}\}/g, " ($1)")
    .replace(/\\footnote\{([^}]*)\}/g, " ($1)")
    .replace(/\\url\{([^}]*)\}/g, "$1")
    .replace(/\\autoref\{([^}]*)\}/g, "[ref:$1]")
    .replace(/\\ref\{([^}]*)\}/g, "[ref:$1]")
    .replace(/\\cite\{([^}]*)\}/g, "[$1]")
    .replace(/``/g, "「")
    .replace(/''/g, "」")
    .replace(/~/g, " ")
    .replace(/\\_/g, "_")
    .replace(/\\%/g, "%")
    .replace(/[ \t]+/g, " ")
    .trim();
}

export function inspectLatexSignals(text: string): LatexSignals {
  const figures = (text.match(/\\begin\{figure\}/g) ?? []).length;
  const codeBlocks = (text.match(/\\begin\{lstlisting\}/g) ?? []).length;
  const equations =
    (text.match(/\\begin\{equation\}/g) ?? []).length +
    (text.match(/\$\$[\s\S]*?\$\$/g) ?? []).length;
  const crossRefs = [...text.matchAll(/\\(?:auto)?ref\{([^}]+)\}/g)].map(
    (m) => m[1],
  );
  const citations = [...text.matchAll(/\\cite\{([^}]+)\}/g)].map((m) => m[1]);
  const footnotes = (text.match(/\\footnote\{/g) ?? []).length;
  const urls = (text.match(/https?:\/\/[^\s})]+/g) ?? []).length;
  return {
    figures,
    codeBlocks,
    equations,
    crossRefs,
    citations,
    footnotes,
    urls,
  };
}

export function extractLatexSection(
  source: string,
  sectionTitle: string,
): string | null {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  let start = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(/^\s*\\section\{([^}]+)\}/);
    if (m && m[1].includes(sectionTitle)) {
      start = i;
      break;
    }
  }
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (
      /^\s*\\(?:section|chapter)\{/.test(lines[i]) ||
      /^\s*\\printbibliography/.test(lines[i]) ||
      /^\s*\\end\{refsection\}/.test(lines[i])
    ) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join("\n").trim();
}

function slug(text: string, fallback: string): string {
  const ascii = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  return ascii || fallback;
}

function inferLatexDensity(text: string, kind: "code" | "paragraph"): DensityType {
  if (kind === "code") return "example";
  if (/(?:例如|比如|示例|如下|假设|案例|图|演示|for example|suppose)/i.test(text))
    return "example";
  if (/(?:\\begin\{equation\}|\$[^$]+\$|公式|推导|证明|阈值|统计量|概率|方程)/i.test(text))
    return "derivation";
  if (/(?:总结|总体而言|综上|小结|总览|summary|in conclusion)/i.test(text))
    return "summary";
  if (/(?:下面|下文|接下来|本节首先|下面依次|next,|below)/i.test(text) && text.length < 150)
    return "transition";
  return "abstract";
}

function deriveTitle(text: string, prefix: string, idx: number): string {
  const first = text.split(/[。！？!?\n]/)[0]?.trim() || "";
  if (!first) return `${prefix} ${idx}`;
  return first.length > 32 ? first.slice(0, 31) + "…" : first;
}

export function latexToIR(
  rawLatex: string,
  options: LatexToIROptions = {},
): ManuscriptIR {
  const source = options.sectionFilter
    ? (extractLatexSection(rawLatex, options.sectionFilter) ?? rawLatex)
    : rawLatex;
  const lines = source.replace(/\r\n?/g, "\n").split("\n");

  const usedIds = new Set<string>(["book"]);
  const uniqueId = (base: string): string => {
    let id = base;
    let n = 2;
    while (usedIds.has(id)) id = `${base}-${n++}`;
    usedIds.add(id);
    return id;
  };

  let bookTitle = options.title?.trim() || "LaTeX Manuscript";
  const chapters: LogicNode[] = [];
  let currentChapter: LogicNode | null = null;
  let currentSection: LogicNode | null = null;
  let chIdx = 0;
  let secIdx = 0;
  let pIdx = 0;
  let activeMypara = "";

  const ensureChapter = (title?: string): LogicNode => {
    if (!currentChapter) {
      chIdx += 1;
      const t = title || `Section ${chIdx}`;
      currentChapter = {
        id: uniqueId(`ch-${chIdx}-${slug(t, "sec")}`),
        kind: "chapter",
        title: t,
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
      secIdx += 1;
      const t = title || `${ch.title} · 导语`;
      currentSection = {
        id: uniqueId(`sec-${chIdx}-${secIdx}-${slug(t, "sub")}`),
        kind: "section",
        title: t,
        children: [],
      };
      ch.children!.push(currentSection);
    }
    return currentSection;
  };

  let pendingPara: string[] = [];
  let pendingStart = 1;
  let inCode = false;
  let codeLines: string[] = [];
  let codeStart = 1;
  let inFigure = false;
  let figureCaption = "";
  let figureStart = 1;
  let inEquation = false;
  let eqLines: string[] = [];

  const flushParagraph = (endLine: number) => {
    if (!pendingPara.length) return;
    const raw = pendingPara.join("\n").trim();
    pendingPara = [];
    const cleaned = cleanLatexInline(raw);
    if (!cleaned) return;
    const sec = ensureSection();
    pIdx += 1;
    const title = activeMypara
      ? `${activeMypara}：${deriveTitle(cleaned, "段落", pIdx)}`
      : deriveTitle(cleaned, "段落", pIdx);
    activeMypara = "";
    sec.children!.push({
      id: uniqueId(`p-${pIdx}`),
      kind: "paragraph",
      title: title.length > 42 ? title.slice(0, 41) + "…" : title,
      text: cleaned,
      block_kind: "paragraph",
      line_start: pendingStart,
      line_end: endLine,
      density_type: inferLatexDensity(raw, "paragraph"),
    });
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const lineNo = i + 1;
    const trimmed = line.trim();

    if (inCode) {
      if (/^\\end\{lstlisting\}/.test(trimmed)) {
        const codeText = codeLines.join("\n").trim();
        inCode = false;
        codeLines = [];
        if (codeText) {
          const sec = ensureSection();
          pIdx += 1;
          const firstCodeLine = codeText.split("\n")[0]?.trim() || "Code";
          sec.children!.push({
            id: uniqueId(`p-code-${pIdx}`),
            kind: "paragraph",
            title:
              activeMypara ||
              `代码 · ${firstCodeLine.slice(0, 26)}${firstCodeLine.length > 26 ? "…" : ""}`,
            text: "```\n" + codeText + "\n```",
            block_kind: "code",
            line_start: codeStart,
            line_end: lineNo,
            density_type: "example",
          });
          activeMypara = "";
        }
      } else {
        codeLines.push(line);
      }
      continue;
    }

    if (inFigure) {
      const cap = trimmed.match(/\\caption\{([^}]+)\}/);
      if (cap) figureCaption = cleanLatexInline(cap[1]);
      if (/^\\end\{figure\}/.test(trimmed)) {
        inFigure = false;
        const sec = ensureSection();
        pIdx += 1;
        sec.children!.push({
          id: uniqueId(`p-fig-${pIdx}`),
          kind: "paragraph",
          title: `图示 · ${figureCaption || `Figure ${pIdx}`}`,
          text: `[图示] ${figureCaption || "Figure"}`,
          block_kind: "quote",
          line_start: figureStart,
          line_end: lineNo,
          density_type: "example",
        });
        figureCaption = "";
      }
      continue;
    }

    if (inEquation) {
      eqLines.push(trimmed);
      if (/^\\end\{equation\}/.test(trimmed)) {
        inEquation = false;
        pendingPara.push(eqLines.join(" "));
        eqLines = [];
      }
      continue;
    }

    if (/^\\begin\{lstlisting\}/.test(trimmed)) {
      flushParagraph(lineNo - 1);
      inCode = true;
      codeStart = lineNo;
      codeLines = [];
      continue;
    }

    if (/^\\begin\{figure\}/.test(trimmed)) {
      flushParagraph(lineNo - 1);
      inFigure = true;
      figureStart = lineNo;
      figureCaption = "";
      continue;
    }

    if (/^\\begin\{equation\}/.test(trimmed)) {
      inEquation = true;
      eqLines = [trimmed];
      continue;
    }

    if (
      !trimmed ||
      trimmed.startsWith("%") ||
      /^\\(?:label|newpage|printbibliography|begin\{refsection\}|end\{refsection\}|begingroup|endgroup|setlength|chapterauthor|zzk)/.test(
        trimmed,
      )
    ) {
      if (!trimmed) flushParagraph(lineNo - 1);
      continue;
    }

    const chMatch = trimmed.match(/^\\chapter\{([^}]+)\}/);
    if (chMatch) {
      flushParagraph(lineNo - 1);
      bookTitle = cleanLatexInline(chMatch[1]) || bookTitle;
      continue;
    }

    const secMatch = trimmed.match(/^\\section\{([^}]+)\}/);
    if (secMatch) {
      flushParagraph(lineNo - 1);
      const secTitle = cleanLatexInline(secMatch[1]);
      if (!options.title && bookTitle === "LaTeX Manuscript") {
        bookTitle = secTitle;
      }
      chIdx += 1;
      secIdx = 0;
      currentChapter = {
        id: uniqueId(`ch-${chIdx}-${slug(secTitle, "sec")}`),
        kind: "chapter",
        title: secTitle,
        line_start: lineNo,
        children: [],
      };
      chapters.push(currentChapter);
      currentSection = null;
      continue;
    }

    const subMatch = trimmed.match(/^\\subsection\{([^}]+)\}/);
    if (subMatch) {
      flushParagraph(lineNo - 1);
      const subTitle = cleanLatexInline(subMatch[1]);
      const ch = ensureChapter();
      secIdx += 1;
      currentSection = {
        id: uniqueId(`sec-${chIdx}-${secIdx}-${slug(subTitle, "sub")}`),
        kind: "section",
        title: subTitle,
        line_start: lineNo,
        children: [],
      };
      ch.children!.push(currentSection);
      activeMypara = "";
      continue;
    }

    const subSubMatch = trimmed.match(/^\\subsubsection\{([^}]+)\}/);
    if (subSubMatch) {
      flushParagraph(lineNo - 1);
      const title = cleanLatexInline(subSubMatch[1]);
      const ch = ensureChapter();
      secIdx += 1;
      currentSection = {
        id: uniqueId(`sec-${chIdx}-${secIdx}-${slug(title, "subsub")}`),
        kind: "section",
        title: `↳ ${title}`,
        line_start: lineNo,
        children: [],
      };
      ch.children!.push(currentSection);
      activeMypara = "";
      continue;
    }

    const myparaMatch = trimmed.match(/^\\mypara\{([^}]+)\}(.*)$/);
    if (myparaMatch) {
      flushParagraph(lineNo - 1);
      activeMypara = cleanLatexInline(myparaMatch[1]);
      const rest = myparaMatch[2].trim();
      if (rest) {
        pendingStart = lineNo;
        pendingPara.push(rest);
      }
      continue;
    }

    if (!pendingPara.length) pendingStart = lineNo;
    pendingPara.push(line);
  }

  flushParagraph(lines.length);

  if (chapters.length === 0) {
    chapters.push({
      id: "ch-1",
      kind: "chapter",
      title: bookTitle,
      children: [],
    });
  }

  return {
    ir_version: IR_VERSION,
    document: {
      id: "book",
      kind: "book",
      title: bookTitle,
      children: chapters,
    },
    concepts: [],
    analysis: {
      max_new_concepts_per_node: 3,
      max_abstract_streak: 2,
      prose_profile: options.profile ?? "balanced",
      check_mission: options.checkMission ?? false,
    },
  };
}
