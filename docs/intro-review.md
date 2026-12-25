# 绪论如何引出多项研究

章节齐全、连接词密集的背景仍可能让读者疑惑，第二项工作为何出现在这里？这个离线脚本让作者先指出原句，再检查顺序。它适用于学位论文第一章，也可用于答辩开场和项目申请的立项依据。后两者请先导出逐页讲稿或正文为 Markdown。

## 操作

从仓库根目录运行。可先按 [学位论文工作流](thesis-workflow.md) 提取正文。只保留想审阅的章节。原文、候选句以及结果均存放在仓库外。

```sh
node bin/manuscript-ir-linter.mjs deep-packet --json --profile technical ../intro.md > ../packet.json
node scripts/intro-review.mjs ../packet.json > ../plan.json
# 编辑 plan.json，保留本次 source_sha256，用 candidates 中的 id 填空，可删去 guide 和 candidates
node scripts/intro-review.mjs ../packet.json ../plan.json > ../review.json
```

例如一份虚构讲稿如下。

> 值班员需要判断告警是否值得出车。漏报会耽误排险。现有评测只数触发次数。多少真实故障能得到及时处置？传感器可能重复上报。我们按故障合并告警。即使告警准确，排队仍可能延误处置。我们再评估调度时延。

把 plan 中的 works 改为下面的数组，scene、stakes、gap、question 依次填 T1 至 T4。标号以本次实际输出为准。

```json
[
  {"name":"告警","problem":"T5","response":"T6"},
  {"name":"调度","problem":"T7","response":"T8","relation":"transfer","bridge":"T7"}
]
```

每项工作选一条动机和一条回应。从第二项起，写明它与紧邻前项的关系。parallel 代表同一问题下的并列要求，transfer 代表把标准带到新情境，dependency 表示需要前项产物。三者都要定位承接理由，可以与问题共用一句。非相邻关系请另做一轮配对。找不到合适原句就留空。脚本仅接受单文档段落单元。

## 读结果

- UNMAPPED 表示尚未标注。回到原文确认是否缺失，检查图表、跨页断句和列表。
- RESPONSE_FIRST、LATE_QUESTION、LATE_BRIDGE 标出可讨论的先后顺序。先给案例、后归纳问题可能是刻意安排。
- DEPENDENCY_ORDER 只检查声明依赖的相邻回应顺序。交换两项后若论证依旧成立，复查是否其实并列。
- 修改文稿后重新导出 packet。脚本比对两个文件中的来源摘要，不校验包本身是否被篡改。无效引用或不相符的摘要会使命令失败。检查提示以 JSON 返回，不触发失败状态。

请另一位读者只看场景和代价，试着说出下一项困难。再读回应，判断这项实验是否真能回答它。即使 findings 为空，semantic_review 仍为 UNKNOWN。结果包含原句，请勿直接上传至公开 issue。

## 对读两份绪论

分别完成两份标注并生成 review.json 后，可将研究场景、代价、局限、总问题并排展示。每份文稿的研究顺序单独列出，避免把第一个方法自动对应到另一个领域的第一个方法。建议先遮住回应列，请读者说出预期研究问题，再回看原文。对读稿含两份文稿的原句。

```sh
node scripts/intro-compare.mjs ../reference.review.json ../draft.review.json > ../comparison.md
```
