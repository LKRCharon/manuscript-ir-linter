# 从研究主张回到结果

先分别为绪论与实证章节生成两份 single deep-packet 文件，保留章节名和表号，参照 [绪论工作流](intro-review.md)。不建议单独用绪论判断作者缺乏证据。脚本不联网。

```sh
node scripts/claim-evidence.mjs ../intro.json ../body.json > ../pairs.json
# 复制 pairs.json 中的 template 对象到 plan.json，保留两个来源摘要并填写 claims
node scripts/claim-evidence.mjs ../intro.json ../body.json ../plan.json > ../review.json
```

第一次运行依据中英文结果表达抽取候选，在正文按低频词、共同数值与表格线索寻找至多三处原句。measurement 只是数字或表号线索。标题重复、同名指标、不同任务下的相近数字都可能误导检索。一句话有多个结论时请核对每个分句。检索结果可能仍是章节概述，应回到原表检查。

手工编辑时可增补漏掉的主张。两边 T 编号各自独立。claims 数组中一个条目的示例如下。

```json
{
  "claim":"T4","unitOfAnalysis":"任务","metric":"完成率","denominator":100,
  "evidence":[{"unit":"T23","judgment":"unclear","unitOfAnalysis":"任务","metric":"完成率","denominator":80}]
}
```

judgment 由审读者填写 supports、contradicts 或 unclear。可标注多个证据位置。对照字段有 unitOfAnalysis、population、metric、baseline、denominator、scope。字段仅做归一化后相等检查。建议用相同受控术语，缺字段或冲突均需人工复核。主题相近、数字相同、脚本无告警均不能保证证据充分。没有计划时不自动认定任何支持关系，输出含原句，请勿公开。
