# 带原句依据的语义审查

从原稿生成问题、段落、空白答卷和给读者的说明。只向获准的审阅者或模型提供 task.json。答卷保存为 answer.json，随后从同一份原稿重新解析并核对。

```sh
node scripts/semantic-review.mjs prepare ../intro.md > ../task.json
node scripts/semantic-review.mjs check ../intro.md ../answer.json > ../checked.json
```

四题分别检查现实代价、替代方案、章节关系和结论边界。每项必须说明判断、理由、反面解释和建议。explicit 为文内明示，inferred 为需要读者补充的推论，conflict 引用两方不同位置，unresolved 明确缺少什么。没有原句时可保留空证据并选 unresolved。

使用编号段落中保留的原文片段。quote 必须在对应单元中唯一、连续且至少四个字符。位置是解析后单元中的 UTF-16 偏移，左闭右开。TeX 渲染或 Markdown 归一后可能与原始字节不同。源文件、引擎版本或单元序列变化均需复核。校验器重新读取原稿，忽略模型附加的结论字段。MATCH 只表明绑定与引文位置通过检查，语义是否成立始终由读者核实。旧版 deep-packet 与 validate-deep 接口不变。此脚本不会调用模型或上传原稿。
