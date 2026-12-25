# 联合指标和分母检查

两项统计都为零，评委仍可追问一个是否必然限制另一个。先在原始方案中确认定义，再录入同一批样本上的计数。示例保存为仓库外的 hall.json，运行 `node scripts/joint-audit.mjs ../hall.json`。

```json
{
  "population":"厅一周三","total":10,
  "events":[
    {"name":"报名","population":"厅一周三","total":10,"count":6,"reference":"表一"},
    {"name":"到场","population":"厅一周三","total":10,"count":5,"reference":"表二"}
  ],
  "joint":{"kind":"exact","definition":"同时报名且到场","reference":"方案第二节","requires":["报名","到场"],"count":4}
}
```

到场者有 5 人。报名者中到场 4/6，未报名者中到场 1/4。空组的比率返回 null。未提供联合计数时，只在上下界一致时还原分组。人数须为非负安全整数。

- joint 未提供时输出 UNDEFINED，先补定义。
- exact 表示列出的条件全满足就通过，程序用交集人数的上下界检验一致性。
- necessary 表示仅列出一部分必要条件，另有要求时不要按两事件交集拆分。若某个必需条件无人通过，联合数必为零。即使如此，也不能判断它是唯一阻碍。
- 每次用一个共同总体。分母相同且名称相同仍需人查逐行配对、评委可见材料及原始定义。程序只检查给定计数，不读取 reference，不判断因果或显著性。
