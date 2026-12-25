import { expect, test } from "bun:test";
import { analyzeProse } from "../src/prose";

function signals(text: string) {
  const result = analyzeProse(text, "technical");
  return [result.metrics.cited, result.issues.some(i => i.kind === "reference")];
}

test("citation groups count once per block and satisfy tracing", () => {
  for (const ref of ["[3]", "[3-5]", "[2, 5–7]", "[2，3、6—9]", "[2,3][5-7]"]) {
    expect(signals("已有研究" + ref + "发现此现象。")).toEqual([1, false]);
  }
  expect(signals("Prior work [2, 3] reports a similar outcome.")).toEqual([1, false]);
});

test("avoid obvious intervals, indexing, broken lists and cross-line matches", () => {
  for (const value of ["[0,1]", "[0.2, 0.6]", "arr[2,3]", "[3,]", "[3-\n5]", "[3-]", "[1,,3]"]) {
    expect(signals("已有研究发现 " + value + " 有差异。")).toEqual([0, true]);
  }
});
