# 复议与排练

完成[作者答辩](defense-reply.md)后，邀请至少两位未参加首轮的评委独立填写 hearing.json 的 template。把回答按固定顺序放入 ballots.json 数组。保存原始文件，记录发题时用的版本。

```sh
node scripts/defense-panel.mjs ../intro.md ../evidence.md A,B,C ../forms.json ../response.json ../ballots.json --markdown > ../rehearsal.md
```

省略 --markdown 得到 JSON。每次都从原文、首轮答卷和答辩重建任务。重建后若任何评委收到的材料与当前版本不一致，请分轮保存。完全相同的逐题答卷会触发检查，请保留原件核实原因，勿人为改写意见。

有一人不同意就标出分歧。JSON 中 has_open 还可单独找出少数人认为未解决的问题。缩小主张与完整作答分开统计。Markdown 按未决、分歧、收窄、已答排序，保留全部追问。评委序号取自数组顺序。程序不认证身份，不判定论证真伪，也不把票数换成论文通过概率。
