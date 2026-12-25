# 读者能复述什么

先确定三项评分锚点并冻结。每项 0 分为误解或未回答，1 分为部分准确，2 分为准确且能指出文内依据。允许回答“未说明”。事先确认读者水平及分配方式。两人各读每篇的一版，按篇交错分配。更多读者可另开批次。

```sh
node scripts/blind-review.mjs split run pairs.json
node scripts/blind-review.mjs mask run reader1.json reader2.json
LOCK_DIGEST=$(node scripts/blind-review.mjs lock run grades.json)
echo "$LOCK_DIGEST"
node scripts/blind-review.mjs reveal run "$LOCK_DIGEST"
```

1. pairs.json 是数组，每项含 id、before、after 三个非空字符串。由协调人先清除作者、修改痕迹与自报版本。工具只移除元数据。split 创建新目录。仅分别交付 1.json 或 2.json，禁止把 key.json 和文件目录发给读者。
2. 每份答卷为数组，每项含 code、answers 三个字符串组成的数组。回答须引用原句或指出缺失。不要讨论版本或读者身份。mask 重排答卷，去掉非必需字段。只给评阅人 masked.json 与评分准则。
3. grades.json 为数组，每项含 code、scores 三个 0 到 2 的整数、reason 非空评语。lock 生成 locked.json，在揭盲前单独记录打印的摘要。reveal 核对输入，生成按篇按题的 after 减 before。命令拒绝覆盖。摘要用来发现意外修改，不保证组织者无法作弊。
4. 记录弃权及招募情况，完整配对前不揭盲。只用两人会混入读者差异。自动测试、模型回答与真人答卷分开存放。不同文稿长度、措辞与题材可能泄露身份，不能据此声称双盲或因果效应。文件均含私有原文，请保留在仓库外。
