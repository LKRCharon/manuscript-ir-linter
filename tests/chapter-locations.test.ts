import { expect, test } from "bun:test";
import { prepareDeepAuditPacket, extractLogicBlueprint } from "../src/index";

test("direct Markdown chapter prose reports its visible heading in both modes", () => {
  const source = "# Study\n\n## PDF 7\n\nFirst.\n\n## PDF 8\n\nSecond.";
  const bp = extractLogicBlueprint(source);
  expect(bp.blocks.map(b => b.section_title)).toEqual(["PDF 7", "PDF 8"]);
  const packet = prepareDeepAuditPacket({ targetContent: source, exemplarContent: source });
  expect(packet.units.map(u => u.section)).toEqual(["PDF 7","PDF 8","PDF 7","PDF 8"]);
});

test("preserve explicit subheadings even when they resemble generated names", () => {
  const bp = extractLogicBlueprint("# Study\n## A\nText.\n### Section 1.1\nNext.");
  expect(bp.blocks.map(b => b.section_title)).toEqual(["A", "Section 1.1"]);
});

test("untitled input keeps its existing synthetic locator", () => {
  expect(extractLogicBlueprint("Body.").blocks[0].section_title).toBe("Section 1.1");
});
