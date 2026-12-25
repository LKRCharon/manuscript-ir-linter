# 学位论文的删章、换序与改稿复核

按 [绪论标注说明](intro-review.md) 生成一份单文稿 packet 和已定位的计划。只分析绪论时，work 代表研究线。要复核真实章节，请在同一份 Markdown 中包括绪论、正文和结论，用正文各章的回应句标记 response。

```sh
node scripts/chapter-review.mjs ../base.json ../plan.json > ../orders.json
node scripts/chapter-review.mjs ../base.json ../plan.json ../next.json > ../revision.json
```

已有计划可直接使用。每项工作可加两个可选字段。

- dependsOn 是必须提前介绍的工作名数组，可跨越相邻项。例如第三项只需要第一项产物时填写 ["测量"]，并将与第二项的关系写成 parallel 或 transfer。dependency 会自动加入紧邻的上一项。名称须与计划中 name 一致。
- conclusion 是结论回应的单元 ID。未填字段表示本轮不评该项，填写空字符串表示应有但未定位。只有显式标注才能检查回扣位置。检查者仍须判断是否真正回答问题。

先看 findings 中的循环和倒置，再看 removal 中哪些问题失去唯一回应、哪些后续工作失去直接前提。孤立问题根据同一定位号判断。orders 只按声明的依赖列出不可行项和需要重写的过渡，不计算最优次序。至多六项穷举全集，更长文本仅看当前顺序和相邻交换。

可选的新版 packet 不需要复用旧编号。脚本按空白和 NFKC 归一后的完整句子比对。无匹配或多重匹配均需复核。改写同义句也会触发重新定位，不能断言理由一定消失。对跨章节的语义一致性仍应阅读原文。
