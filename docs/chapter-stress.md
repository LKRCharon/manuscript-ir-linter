# 删掉这一章会怎样

使用同一份原稿制作两种或更多次序。先让评委独立说出删章损失，再公开作者的标注，用它检查不同意见源于哪一条前提。

```sh
node bin/manuscript-ir-linter.mjs deep-packet --profile academic --json ../intro.md > ../packet.json
node scripts/intro-review.mjs ../packet.json > ../units.json
node scripts/chapter-stress.mjs ../packet.json ../map.json
```

map.json 示例。用 units.json 中的摘要和实际段落编号替换占位值。

```json
{
  "source_sha256":"替换为原稿摘要",
  "works":["A","B","C"],
  "promises":[
    {"name":"估计到场需求","anchor":"T1","providers":["A","B"]},
    {"name":"核对调度成本","anchor":"T4","providers":["C"]}
  ],
  "links":[
    {"from":"A","to":"B","kind":"parallel","anchor":"T2"},
    {"from":"B","to":"C","kind":"transfer","anchor":"T3"}
  ],
  "trials":[["C","A","B"]]
}
```

providers 为可独立支撑该承诺的备选章节。若两项缺一不可，请拆成两个承诺。空数组表示原本就缺依据，不计入删章损失。只有 dependency 表示后章确实离不开前章，删除时传播影响。transfer 表示迁移评价标准等写作理由，parallel 表示双向并列。顺序输出分别列出前置依赖倒置、迁移方向倒置和缺少标注的相邻过渡，便于逐处检查。它们不一定是错误。

输入是作者自己的假设。请核实引用的原句，避免仅因每章各分到一项承诺就声称它不可替代。工具不检查循环依赖的合理性，也不按条数自动挑选顺序。
