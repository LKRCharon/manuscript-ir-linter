# 给写作 Agent 的 MIL

作者决定怎样讲，Agent 写作并解释取舍，MIL 保存本轮要回答的问题，核对答卷和稿件是否对应。所有操作均由本地 CLI 或 MCP 发起。MIL 本身不调用模型，不改原稿。使用外部 Agent 时，先确认稿件和审阅结果可以提供给它。

## 一分钟开始

```sh
node bin/manuscript-ir-linter.mjs write styles
node bin/manuscript-ir-linter.mjs write init mechanism > ../brief.json
# 让 Agent 根据作者材料填写 brief。私稿、计划与读者答卷都放在仓库外。
node bin/manuscript-ir-linter.mjs write plan ../brief.json
node bin/manuscript-ir-linter.mjs write review ../brief.json ../intro.md > ../review.json
# 审稿 Agent 只填写 review.json 内的 template，另存为 answers.json
node bin/manuscript-ir-linter.mjs write check ../brief.json ../intro.md ../answers.json
```

想从空白起草可以只用 plan。已有文章可以直接 review。若要对照改稿，给 review 和 check 都追加同一个旧稿路径。工具会用原有 diff 生成逐条回查项。没有旧稿时不推定未发生变化。

## 写前给 Agent 的材料

只需 audience、question 和 limits（可为空数组）。voice 是作者的字句习惯，style 是可换的论证方式。works 可留空。它描述希望读者理解的研究问题，数量不限，不决定章数或次序。

```json
{
  "audience": "负责调度的工程师",
  "question": "什么情况下应该安排上门检修？",
  "limits": ["观测数据只能支持关联"],
  "voice": ["先交代谁在做决定，缩写在首次出现时解释"],
  "style": "mechanism",
  "works": [
    {"id":"正常上报","condition":"每小时都收到读数","question":"哪些异常需要检修？","observable":"现场确认的误报数"},
    {"id":"断联","condition":"只知道最后一次上报时间","question":"如何区分停机和断联？","observable":"重连后补回的记录","compareWith":"正常上报"}
  ]
}
```

compareWith 只发起双向追问。试用现场确认的误报数来区分停机和断联，缺哪条信息？反过来，能否从补传记录判断所有异常是否需要检修？答案可以是共用一套办法、合在一节讲。identical_fields 仅表示输入字段逐字相同。

| style | 适合的问题 |
| --- | --- |
| open（默认） | 作者的写法已经成立，只查共通的论证和边界 |
| mechanism | 技术赖以奏效的条件怎样变化，从而引出几个研究分支 |
| case | 同一个人的下一步决定需要补齐什么信息 |
| question | 什么观察可以区分两个都讲得通的解释 |

也可以把 style 替换成自定义对象。执行 styles 后复制喜欢的策略，删减、组合问题，存到自己的 brief 即可。无需改源码。

```json
{"name":"从一次失败倒推","guide":"先给失败后果，沿时间倒查决定性的那一步。","moves":[{"id":"fork","prompt":"改变哪个决定，结局可能不同？"}]}
```

## 写中和写后

1. 把 plan 的问题交给写作 Agent。让它先试讲再动笔。它可以把一个例子放在开头，也可以先讲机理。不得把计划当成证据。
2. 另存草稿。若要检查读者能否自然推导后文，事先截取开头，检查材料里的姓名、目录和图题。运行 `node bin/manuscript-ir-linter.mjs write reader ../opening.md`。只给独立读者该输出。它保留原文，不会自动匿名。答卷要分清明示、推得和猜测。需要多读者评分时用[独立评阅流程](reader-panel.md)。
3. 审稿 Agent 使用 review 的全文编号。每项填 reason。keep 需定位至少一处证据，evidence 形如 `[{"id":"T4","quote":"出现故障后停止上传"}]`，引用必须是单元内唯一连续的四个及以上字符。偏移相对解析后单元，按 UTF-16 左闭右开计算。gap 在 change 写最小改法。unknown 写还要核实什么。风格问题可 skip 并说明原因，keep 和 skip 不填改法。
4. 多个 gap 对应同一个修改时，在主要问题中写一次改法，其余项填 `"change":{"sameAs":"work/断联"}` 并分别解释理由。只允许直接指向已写明改法、优先级相同或更高的 gap。优先级依次为边界、回归、论证、风格。related 保留其他问题和原句。
5. 提交 check。稿件、旧稿、偏好、问项、解析单元和引擎版本参与绑定。输入改变须重新 review。工具拒绝错引、丢题、重复和陈旧答案。引文匹配只证明文字在场，无法确定它是否支持判断。不要将 MATCH 当作学术结论通过。

| next | Agent 做什么 |
| --- | --- |
| verify | 回查证据，不能补足时收窄主张或明确留疑 |
| revise | 优先修改 required 中的最小片段，另存后再审 |
| handoff | 交作者决定。optional 中的文风建议不触发强制改稿 |

## MCP

同一个工具 writing_harness 用 action 选择操作。styles 无附加字段。init 可带 style 字符串。plan 传 brief 对象。review 传 brief、draft 正文、可选的 base 旧稿正文。check 再传已填的 answers 对象。reader 只接受 draft 节选。均不接收文件路径。语义判断、独立性和引用外部来源的真实性仍由审读者负责。
