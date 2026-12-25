# 绪论中的论证路线

从仓库根目录执行本地脚本。在 [绪论标注](intro-review.md) 的基础上，可以先不填计划表。所有结果都含原句，请放在仓库外。

```sh
node bin/manuscript-ir-linter.mjs deep-packet --json ../draft.md > ../draft.json
node bin/manuscript-ir-linter.mjs deep-packet --json ../example.md > ../example.json
node scripts/intro-strategy.mjs ../draft.json > ../candidates.json
node scripts/intro-strategy.mjs ../draft.json ../example.json > ../routes.json
# 若已有两份对应的人工标注
node scripts/intro-strategy.mjs ../draft.json ../example.json ../draft.plan.json ../example.plan.json > ../reviewed-routes.json
```

- roles 给出场景、代价、局限、总问题、子问题、研究回应和过渡的候选。每类默认至多三句，优先中文。matched 展示触发短语，explicit 只表示具有明确的结构标记。
- links 列出候选间的共同用词。检查从场景到代价、局限、问题、回应是否缺理由，不能据共词判断逻辑成立。
- strategies 和 transfer 给出可考虑的写法、范本依据和在目标稿中要核对的原句。actor 追问同一个决策者的多个需求，tradeoff 检查收益和代价能否从同一机制推出，dimensions 核查分维度后是否收束，transfer 核查换场景的理由。
- 先读范本的 hits 和 check，再遮住目标方法，试着从目标场景推导研究问题。只有推得出来才采用 action。可以同时出现多个策略，也可能没有合适策略。
- 人工定位单列在 annotations、referenceNotes、targetNotes 中，不影响候选排序。找不到句子保持未标注。标题、图表与跨页断句会干扰结果，三句上限会漏掉多工作的动机，未覆盖不代表文稿缺失。所有输出都是审读提示。
