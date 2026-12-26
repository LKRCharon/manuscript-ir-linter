# 从多份范文中学习

假设两篇文章都先问“值班员当时能看到什么”。这可能是作者常用的切入方式，也可能只适合某类故障。请 Agent 逐份说明这句话在文中解决什么问题，再决定新稿是否值得沿用。

## 一次完整的对照

在仓库根目录运行以下示例，文件保存在独立临时目录。

```sh
work=$(mktemp -d)
cat > "$work/corpus.json" <<'JSON'
{
  "focus":"A",
  "samples":[
    {"id":"s1","author":"A","work":"w1","context":"检修报告","exemplar":"值班员只见到总流量，无法直接确定漏水位置。"},
    {"id":"s2","author":"A","work":"w2","context":"培训讲义","exemplar":"新员工拿不到夜班台账，该用什么记录复查？"},
    {"id":"s3","author":"B","work":"w3","context":"培训讲义","exemplar":"先听两段现场录音。"}
  ]
}
JSON
node bin/manuscript-ir-linter.mjs write survey "$work/corpus.json" > "$work/packet.json"
node - "$work/packet.json" > "$work/mapping.json" <<'NODE'
const {template} = require(process.argv[2]);
template.moves = [{
  id:"view",prompt:"读者知道当事人手里缺什么吗？",skipWhen:"可以查看全部记录",
  observations:[
    {sample:"s1",stance:"support",why:"说明无法直接定位的原因",evidence:[{id:"T1",quote:"只见到总流量"}]},
    {sample:"s2",stance:"support",why:"缺台账所以要换证据",evidence:[{id:"T1",quote:"拿不到夜班台账"}]},
    {sample:"s3",stance:"unknown",why:"听录音的目的尚未交代",evidence:[]}
  ]
}];
console.log(JSON.stringify(template));
NODE
node bin/manuscript-ir-linter.mjs write synthesize "$work/corpus.json" "$work/mapping.json"
```

MCP 工具 `writing_harness` 的 survey 接收内联 corpus，synthesize 再接收 mapping。每份节选分别从 T1 编号。每项动作覆盖所有节选。support 和 counter 要标出原句，unknown 说明何处看不出来。不要把省略当成反例。已有单篇笔记时，把填好的 study 答卷放入对应样本的 notes。系统会逐份复核，取目标作者第一份有笔记的样本预填，其他样本仍须独立判读。

## 结果怎样使用

| 分类 | 目标作者样本的判据 |
| --- | --- |
| contested | 有明确相反写法，优先保留分歧 |
| unobserved | 没找到支持，也没有反例 |
| single | 只有一份作品支持，分拆节选仍算一份 |
| contextual | 多份作品支持，但情境相同 |
| recurring | 至少两个作品、两种情境支持，未记录直接反例 |

只有 recurring 进入候选 brief。没有符合条件的动作时保留 open。作者可以另外选择单篇写法。先审阅 brief，补齐读者、问题和边界后再 plan。已有研究配置时，只用选中的动作更新 style，保留原来的限制。不要把含原文的完整结果交给盲读者。

同一作品的不同章节、译本和版本使用同一 work、author、context，样本 id 分开。情境按体裁或应用场景预先划分，避免按文章另起标签。控制作者的例子只报告 shared_with_controls。相同正文会被拒绝，系统无法可靠识别改写、共用研究材料或作者身份。对有关联的成果再做一次合并或留一复核。即使多篇出现也可能源自合著或通行写法。所有引文定位只针对所给节选。
