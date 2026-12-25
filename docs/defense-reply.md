# 质询后的答辩

先按 [反方审查](defense-review.md) 的格式收集答卷，放入同一个 JSON 数组 forms.json。所有文件保存在本地仓库外。

```sh
node scripts/defense-reply.mjs prepare ../intro.md ../evidence.md A,B,C ../forms.json > ../questions.json
node scripts/defense-reply.mjs hearing ../intro.md ../evidence.md A,B,C ../forms.json ../response.json > ../hearing.json
```

将第一步输出中的 template 复制到 response.json，写出现在愿意坚持的总命题 thesis。按 code 逐题填写答辩，每题指定 action，给出回答 answer、仍不能回答的部分 remaining 和下一项区分两种解释的检查 next。用 evidence 引用一至四处 I 或 E 的原文，格式与首轮相同。

- defend 坚持原主张，至少引用一处实验摘录。
- narrow 只保留更窄的主张，明确撤掉哪一层推广。
- withdraw 撤回主张，说明仍能保留的观察。
- pending 暂无依据，指出尚缺的记录。请勿把计划写成结果。

第二步重建题目，拒绝漏答、重复问题代码和答非本轮的表单。将 hearing.json 单独交给新评委。它按问题内容摘要排序，省略首轮裁决、严重性、评委分组及答辩人的自我分类。文本本身仍可能泄露立场。顺序不代表优先级，摘要不证明独立性。请手工核查是否有实质重复的问题。
