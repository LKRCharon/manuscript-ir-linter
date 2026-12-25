# 第一次做反方审查

在仓库根目录用 Node.js 运行。下面的目录须尚不存在。脚本生成虚构的礼堂扩建案例、两份质询、两份复议和对照报告，不联网、不读取私人论文。

```sh
node scripts/defense-demo.mjs ../hall
node scripts/defense-panel.mjs ../hall/intro.md ../hall/evidence.md A,B ../hall/forms.json ../hall/response.json ../hall/ballots.json --markdown
```

预期看到一个需要缩小主张的问题和一个有分歧的问题。两组票均为示例数据。将 evidence.md 改动一句再执行第二条命令，旧答卷应当失效。

| 要做什么 | 发给谁 | 保留什么 |
|---|---|---|
| [准备反方问题](defense-review.md) | 每名首轮评委单独收到 task.json | 每份 template 的答卷原件，汇成 forms.json |
| [答辩并准备复议](defense-reply.md) | 作者看 questions.json，新的评委只看 hearing.json | response.json 与独立复议意见 |
| [整理复议](defense-panel.md) | 作者和导师 | ballots.json、rehearsal.md |

真实任务请另建目录，使用自己的稿件与明确授权的评审渠道。先拿一个结论检查反例的力量。若评委说报名者可能缺席，作者只答“已统计报名人数”，这个追问仍在。撤回扩建主张后，可以从报告中看到原疑点是否仍影响缩小后的结论。

## Quick start

Run the first command above in a checkout with the built CLI. It creates a fictional local example in a new directory. The second command rebuilds its report. No model runs. For a real review, share only task.json with each first reader and hearing.json with fresh assessors. Keep the draft, identifiers, replies and ballots outside the repository. A matching excerpt establishes location only.
