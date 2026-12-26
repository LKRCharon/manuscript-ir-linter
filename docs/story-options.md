# 两项工作该分章还是合写？

当几项工作都能回答同一个问题，先试讲两遍。换一下出场顺序，或把两项工作放到同一个决定里，看读者需要补哪些信息。已有明确写法，或工作少于两项，直接用 [write plan](writing.md) 即可。

## 试一次

把[写作指南](writing.md)中含“正常上报”和“断联”的示例另存为 `../brief.json`。从仓库根目录运行以下命令，私稿留在仓库外。

```sh
node bin/manuscript-ir-linter.mjs write propose ../brief.json > ../packet.json
# 将 packet.json 和作者提供的材料交给 Agent。只把填好的 template 另存为 stories.json。
node bin/manuscript-ir-linter.mjs write compare ../brief.json ../stories.json
```

下面是一次练习用的材料。假设作者只给了一张空白派工单，上面有两个字段，“最近读数”和“最后上报时间”。没有现场记录，也没有故障统计。空表只能说明表上有什么字段。不能据此声称派工更准了。

把下面的内容另存为 `../example.json`。它展示了同一份材料如何支持两种讲法，各自还缺什么。

```json
{
  "stories": [
    {
      "id": "A",
      "argument": "从一次异常读数讲起，再问没有新读数时还凭什么派人。",
      "chapters": [
        {"works":["正常上报"],"why":"先问怎样用现场核查辨别误报，交代判断需要哪些读数。"},
        {"works":["断联"],"why":"失去新读数后，追问补传记录能否区分停机和断联。"}
      ],
      "assumption": "读者习惯从异常读数开始排查。",
      "objection": "如果断联由独立班组处理，读者可能根本不需要先学读数判别。",
      "evidence": [
        {"work":"正常上报","available":["空白派工单的“最近读数”栏"],"missing":["与读数对应的现场核查结果"]},
        {"work":"断联","available":["空白派工单的“最后上报时间”栏"],"missing":["带停机标记的补传记录"]}
      ]
    },
    {
      "id": "B",
      "argument": "跟着调度员填一次派工单，并排比较两种情形下能做的判断。",
      "chapters": [
        {"works":["正常上报","断联"],"why":"在派工那一刻对照两个字段，指出哪些信息当时还拿不到。"}
      ],
      "assumption": "两种情形由同一名调度员使用同一张表处理。",
      "objection": "若最后上报时间在派工后才补录，用它解释派工决定会颠倒时间顺序。",
      "evidence": [
        {"work":"正常上报","available":["空白派工单的“最近读数”栏"],"missing":["派工前该栏的填写记录"]},
        {"work":"断联","available":["空白派工单的“最后上报时间”栏"],"missing":["派工前调度员可见的时间戳"]}
      ]
    }
  ],
  "recommendation": {
    "story": "B",
    "condition": "同一调度员在派工前就能看到这两栏。",
    "reason": "B 能直接对照当时可用的信息。如果两种情形分属不同班组，A 更便于各自查阅。"
  }
}
```

仅在复现本例时，用下面的命令把示例填进刚生成的模板，再运行比较。

```sh
node --input-type=module > ../stories.json <<'JS'
import { readFileSync } from "node:fs";
const { template } = JSON.parse(readFileSync("../packet.json", "utf8"));
const { stories, recommendation } = JSON.parse(readFileSync("../example.json", "utf8"));
console.log(JSON.stringify({ ...template, stories, recommendation }, null, 2));
JS
node bin/manuscript-ir-linter.mjs write compare ../brief.json ../stories.json
```

在 `comparison` 里找“断联”。它在 A 的第 2 章，在 B 的第 1 章。A 需要核对事后补传了什么，B 需要核对派工前能看到什么。两份记录不能相互替代。B 仍有缺口，输出 `next: verify`。可以先向调度员确认两栏的填写时间，暂时只写派工单的设计，保留对实际使用情况的疑问。

## 换成自己的材料

- 保留模板里的 `protocol`、`binding`。改动 brief 后重新 propose 并复核方案。所有讲法共用读者、总问题和限制。
- 可增加方案，自定分章。每套方案要有论证思路、章节理由、关键前提和最强反驳。每项工作在章节中正好归属一次，正文仍可回扣。同章内调换 ID 或只换标题不算另一种组织方式。
- 每个方案下每项工作有且只有一行 `evidence`。两栏都用字符串数组，至少一栏有内容。缺材料时保留 `available: []`，在 `missing` 写出要找的记录。计划观察的指标不能充当发现。
- 建议采用某案时，给出其 ID、采用条件和相对其他方案的理由。暂不选择就填 `"story": null`，说明卡在哪里、什么信息会改变选择。暂缓或建议方案有缺口时返回 `verify`。其余情况返回 `draft`，由作者核对条件与反驳，再决定是否试写。

MIL 不打分，也不替作者选方案。`integrity: MATCH` 说明答卷与 brief 对应且结构完整。`semantic_support: UNKNOWN` 提醒你仍须回查材料是否真实、是否支持论证。比较稿不要交给独立盲读者。

MCP 使用 `writing_harness`。操作 `propose` 传 `brief` 对象，操作 `compare` 传同一份 `brief`，另将已填的整个模板作为 `stories` 对象传入。

三项及以上工作会给出分章、局部合章、倒序三种起点。它们是供改写的空模板。允许删除或增加方案，最后至少保留两种有实际结构差异的方案。读者视角、证据来源以及章节依赖仍需 Agent 自己推敲。

输出的 `evidenceGaps` 按工作和缺口的原文归并。先看 `common`，所有方案都缺的依据无法靠换序消除。接着看 `affected`，某一讲法额外承担了哪些证明责任。若同一材料又被列作可用，`listed_as_available` 标出相应的方案。涉及首选方案时返回 verify。匹配只认去除首尾空白后相同的文字。请核实材料是否真的支持主张，必要时统一指代后重做比较。
