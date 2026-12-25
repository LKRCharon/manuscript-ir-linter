"""Export a selected PDF page range as local MIL Markdown. Requires PyMuPDF."""
import argparse
import re
import sys
from collections import defaultdict


def literal(text):
    """Prevent extracted prose from injecting MIL headings, fences or directives."""
    text = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    text = re.sub(r"(?m)^([ \t]*)#", r"\1\\#", text)
    return text.replace("```", "&#96;&#96;&#96;")


def render(doc, first, last, level=1):
    if not 1 <= first <= last <= len(doc) or level < 1:
        raise ValueError("Invalid 1-based inclusive page range or outline level")
    headings = defaultdict(list)
    for depth, title, page in doc.get_toc():
        if depth == level and first <= page <= last and title.strip():
            headings[page].append(" ".join(title.split()))
    if not headings:
        raise ValueError("No bookmarks in this range at this level")
    if any(len(items) > 1 for items in headings.values()):
        raise ValueError("Multiple selected bookmarks on one page; split manually")
    if first not in headings:
        raise ValueError("Start on a bookmarked page to avoid orphaned front matter")

    # A single H1 is the book title in MIL. Use H2 for actual chapters.
    parts = ["# PDF outline"]
    written = 0
    for page in range(first, last + 1):
        if page in headings:
            parts.append("## " + literal(headings[page][0]))
        text = doc[page - 1].get_text("text").strip()
        if text:
            written += 1
            parts.append(literal(text))
        else:
            print(f"No text on PDF page {page}", file=sys.stderr)
    if not written:
        raise ValueError("No searchable text; OCR the document first")
    return "\n\n".join(parts) + "\n"


def main():
    import pymupdf

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf")
    parser.add_argument("--first", type=int, required=True)
    parser.add_argument("--last", type=int, required=True)
    parser.add_argument("--level", type=int, default=1)
    args = parser.parse_args()
    with pymupdf.open(args.pdf) as doc:
        try:
            output = render(doc, args.first, args.last, args.level)
        except ValueError as exc:
            parser.error(str(exc))
    sys.stdout.buffer.write(output.encode("utf-8"))


if __name__ == "__main__":
    main()
