# 回归时哪些旧位置消失了

```sh
node scripts/anchor-regression.mjs packet.json plan.json before.json after.json
```

输入是同一份 single deep-packet、含来源绑定的人工计划以及两份候选。候选包含 source_sha256 和 roles。roles 的各个键对应原句数组，每项保留 id 和 text。旧版可直接用 intro-strategy.mjs 的输出。新版仅列出打算比较的角色，缺少某角色的检测结果请明确给空数组。比较的角色集合须事前固定。

默认每种角色取前三条。按文稿、角色和位置去重。遗失和新增分开计数。缺少人工标签时跳过该角色，不能记为命中。保留了具体原句，输出仅用于本地。位置一致不能证明读者理解，开发集回归也无法估计独立泛化。文本编辑后请另行核对标注和绑定，切勿强行沿用旧 ID。
