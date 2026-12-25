import { expect, test } from "bun:test";
import { parseBlocks } from "../src/prose";
import { analyzeInput } from "../src/index";

test("contribution items retain their own lines and wrapped text", () => {
  const text = "研究内容如下：\n• 第一项\n续行\n（2）第二项\n(3) 第三项\n(4)第四项";
  const blocks = parseBlocks(text);
  expect(blocks.map(b => [b.kind, b.lineStart, b.lineEnd])).toEqual([
    ["paragraph", 1, 1], ["list", 2, 3], ["list", 4, 4],
    ["list", 5, 5], ["list", 6, 6],
  ]);
  for (const b of blocks) expect(text.slice(b.start, b.end)).toBe(b.text);
  const doc = analyzeInput(text, { mode: "markdown" });
  expect(doc.result.nodes.filter(n => n.node.block_kind === "list")).toHaveLength(4);
});

test("do not promote equation labels, years, inline numbers or fenced code", () => {
  const text = "见(1)和(2)\n(2025)研究\n(1) = 0.8\n(2)x + y\n（3)混排\n(4)";
  expect(parseBlocks(text).map(b => b.kind)).toEqual(["paragraph"]);
  expect(parseBlocks(["\x60\x60\x60", "• item", "(1)方法", "\x60\x60\x60"].join("\n")).map(b => b.kind)).toEqual(["code"]);
});

test("Markdown siblings after a lead-in are separate and decimal values stay intact", () => {
  expect(parseBlocks("Items:\n- one\n- two\n1. next\n2.5 ms").map(b => b.kind))
    .toEqual(["paragraph", "list", "list", "list"]);
});
