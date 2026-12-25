import {test,expect} from "bun:test";
import {validate,verifyBytes} from "../scripts/intro-corpus.mjs";
import manifest from "../fixtures/independent-intros/sources.json";
test("pinned introductions, one per repository",()=>{
 expect(validate(manifest)).toHaveLength(8);
 for(const patch of [{id:"d1"},{repo:manifest[0].repo},{source_sha256:manifest[0].source_sha256},{path:"../x.tex"},{sha:"main"}])
  expect(()=>validate([manifest[0],{...manifest[1],...patch}])).toThrow();
});
test("verify bytes including line endings and Git blob framing",()=>{
 const row={source_sha256:"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",blob:"e69de29bb2d1d6434b8b29ae775ad8c2e48c5391"};
 expect(verifyBytes(row,Buffer.from(""))).toBe(row.source_sha256);
 expect(()=>verifyBytes(row,Buffer.from("\n"))).toThrow();
 expect(()=>verifyBytes({...row,blob:"wrong"},Buffer.from(""))).toThrow();
});
