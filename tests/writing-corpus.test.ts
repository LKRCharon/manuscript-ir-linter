import { expect, test } from "bun:test";
import { survey, synthesize } from "../src/writing-corpus";
import { study } from "../src/writing-core";

function fixture() {
  const samples = ["一号站记录不全","二号站缺少温度","全程直接查看","访谈遇到遗漏"].map((exemplar, i) => ({
    id: String(i), author:i < 3 ? "A" : "B", work:"w" + i, context:i === 1 ? "note" : "paper", exemplar,
  }));
  const corpus = { focus:"A", samples };
  const { template } = survey(corpus);
  const mapping = { ...template, moves:[{
    id:"baseline", prompt:"还缺何种信息？", skipWhen:"都可见",
    observations:samples.map((s,i) => ({
      sample:s.id, stance:i === 2 ? "unknown" : "support", why:"观察者的私人笔记",
      evidence:i === 2 ? [] as {id:string;quote:string}[] : [{id:"T1",quote:s.exemplar}],
    })),
  }] };
  return { corpus, mapping };
}

test("recurrence remains optional, never proof of author intent", () => {
  const { corpus, mapping } = fixture();
  const result = synthesize(corpus,mapping);
  expect(result.rows[0]).toMatchObject({classification:"recurring", supportingWorks:["w0","w1"],
    shared_with_controls:true, unknown:["2"]});
  expect(result.author_preference).toBe("UNKNOWN");
  expect(result.semantic_support).toBe("UNKNOWN");
  const brief = JSON.stringify(result.brief);
  expect(brief).toContain("还缺何种信息");
  expect(brief).not.toContain("私人笔记");
  expect(brief).not.toContain("一号站");
  const row = mapping.moves[0].observations[2];
  row.stance = "counter";
  expect(() => synthesize(corpus,mapping)).toThrow("Missing anchor");
  row.evidence.push({id:"T1",quote:"全程直接查看"});
  expect(synthesize(corpus,mapping).rows[0].classification).toBe("contested");
  expect(synthesize(corpus,mapping).brief.style).toBe("open");
});

test("one work, other authors, or one context cannot establish broad recurrence", () => {
  const {corpus, mapping} = fixture();
  const run = () => synthesize(corpus,{...mapping, binding:survey(corpus).template.binding}).rows[0];
  corpus.samples[1].context = "paper";
  expect(run().classification).toBe("contextual");
  corpus.samples[1].work = "w0";
  expect(run().classification).toBe("single");
  corpus.focus = "B";
  expect(run().classification).toBe("single");
  mapping.moves[0].observations[3].stance = "unknown";
  expect(run().classification).toBe("unobserved");
});

test("reject duplicate bodies, metadata drift, stale mappings, bad evidence and cherry-picking", () => {
  const {corpus,mapping} = fixture();
  const check = () => synthesize(corpus,mapping);
  const s = corpus.samples[1];
  s.context = "different";
  expect(check).toThrow("STALE");
  s.work = "w0";
  expect(check).toThrow("Inconsistent");
  s.work = "w1";
  s.context = "note";
  s.exemplar = "# Heading\n\n一号站 记录不全。";
  expect(check).toThrow("Duplicate exemplar");
  s.exemplar = "二号站缺少温度";
  const rows = mapping.moves[0].observations;
  rows[0].evidence[0].quote = s.exemplar;
  expect(check).toThrow("Unmatched");
  rows[0].evidence[0].quote = corpus.samples[0].exemplar;
  rows.pop();
  expect(check).toThrow("Missing observations");
  rows.push(rows[0]);
  expect(check).toThrow("Duplicate");
});

test("use verified study notes to seed only their own observations", () => {
  const { corpus } = fixture();
  const notes = { ...study(corpus.samples[0].exemplar).template, name:"视角", guide:"看能看见什么",
    moves:[{id:"lens",prompt:"可见什么",why:"不在场",skipWhen:"完全可见",evidence:[{id:"T1",quote:"一号站记录不全"}]}] };
  Object.assign(corpus.samples[0], {notes});
  expect(survey(corpus).template.moves[0].observations.map(o=>o.stance))
    .toEqual(["support","unknown","unknown","unknown"]);
  notes.moves[0].evidence[0].quote = "不存在的内容";
  expect(()=>survey(corpus)).toThrow("Unmatched");
});
