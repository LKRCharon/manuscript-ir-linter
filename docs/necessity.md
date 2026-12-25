# 先问现有办法是否足够

用一份 single deep-packet 运行本地复核。

```sh
node bin/manuscript-ir-linter.mjs deep-packet --json paper.md > intro.json
node scripts/necessity.mjs intro.json
echo '[{"alternative":"签到表","goal":"到场时间"}]' > objections.json
node scripts/necessity.mjs intro.json objections.json
```

先读代价、常用办法、局限、边界各三条候选。把读者最可能提出的替代方案和要判断的对象各写成一个原文短语，交给第二遍检查。没有提到替代办法时，先判断质疑是否成立。提到了办法却找不到对应局限时，尝试补一组情境，说明现有办法观察到的现象相同，但正确决策不同。最后说明哪些条件下原办法已经够用。

CHECK_ALTERNATIVE、EXPLAIN_LIMIT、VERIFY_LINK 分别提示回查替代方案、补限定、核对候选句。只搜索同句或同节后两句，短语精确匹配。也保留两种情况产生相同观察结果的候选，并在明确切换替代方案时停止。换词、远距离指代和否定范围都可能导致误判。若候选中提到不同主体，请人工排除。没有自动判定创新性或研究必要性。输出包含原稿内容，保留在本地。
