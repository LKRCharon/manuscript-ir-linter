# 独立读者配对与多人评分

先冻结问题、评分锚点、读者分组、主要终点与改善门槛。每对选择背景相近的两个读者，随机分别读两稿。只给一稿和相同题目，不向评分者提供版本、读者自评、修改记录或分配表。每名评分者先独立评分。可用 [匿名问卷](blind-review.md) 分发，再沿用每道题 0–2 分的量表。

grades.json 是数组，每名评分者一项，格式为 `{"rater":"g1","grades":[{"code":"P","scores":[2,1,0],"reason":"第二题只有部分依据，第三题空缺"}]}`，每人要评全所有匿名回答。把各人的答卷 code 对齐后保留原始意见。assignments.json 单独保存为数组，如 `[{"id":"pair1","before":"P","after":"Q"}]`。评分者不接触这一文件。

```sh
node scripts/reader-panel.mjs lock rubric.md grades.json frozen.json
# 单独保留上一命令打印的摘要，再由协调人揭盲
node scripts/reader-panel.mjs reveal frozen.json "$DIGEST" assignments.json
```

各题等权，先对评分人取平均再算配对差异，同时保留三个题目的分项和评分分歧。unanimousItems 是全体评分相同的题数与总题数。它没有校正随机一致性。同一读者不能通过更换代号充当多个读者，模型隔离与参与者身份由组织者核查。摘要用于复核意外改动，不能证明独立性或事先注册。不同问题的面板须分开报告。
