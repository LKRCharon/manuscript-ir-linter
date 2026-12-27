# 在本地积累作者的改稿选择

一次选择可以说明这次改动合不合适。要判断这是不是作者的习惯，还要看其他作品中的选择。这个脚本只记录第一件事。它不写回 brief，不授予外发或训练许可，不核验答题人身份，也不会代替作者在预览里勾选任何一项。

先按[中文改稿](prose-revision.md)的 Bash 示例得到 before.md、brief.json、answers.json 和 report.json。继续在同一个终端运行下面的命令。

```sh
local_study() {
  node scripts/revision-decisions.mjs "$1" "$work/before.md" "$work/brief.json" "$work/answers.json" "${@:2}"
}
local_study form > "$work/form.json"
```

作者在本地对照 report.json 填写表单，另存为 choices.json。author、work、family 使用不含姓名和标题的代号（英文字母、数字、短横线、下划线）。同一作品沿用 work。译本、删节、同源版本和分拆章节沿用 family。代号在本次研究内保持一致。split 由组织者预先指定 dev 或 evaluation。use 固定为 local-only。不得提交表单或记录到版本库。

| choice | 何时选择 | final |
| --- | --- | --- |
| keep | 没有候选改法，仍保留原句 | null |
| accept | 原样采纳通过词面检查的候选 | null |
| edit | 作者亲自给出另一种写法 | 填不同于原句和候选的整行 |
| reject | 拒绝候选，沿用原句 | null |
| defer | 缺证据或一时无法判断 | null |

理由必须填写。系统自动为采纳、拒绝和保留推导最终文字。不可把作者未回复、Agent 代填或按关闭按钮统计为接受。需要进一步核查的作者改写仍可留档，带 unresolved 标记。修订记录不是批准凭证。

以下只对教程的虚构示例模拟一次选择，真实研究中删除这个模拟步骤。

```sh
node - "$work/form.json" > "$work/choices.json" <<'JS'
const form = require(process.argv[2])
Object.assign(form,{author:'demo',work:'w01',family:'f01',split:'dev'})
Object.assign(form.choices[0],{choice:'edit',reason:'把标尺放在句首。',final:'标尺应放在哪里？下面以河道测绘为例。'})
console.log(JSON.stringify(form))
JS
local_study collect "$work/choices.json" > "$work/private-example.json"
local_study summary "$work/choices.json"
```

collect 产生含原句、改写候选、最终文字和理由的本地材料。summary 只输出计数。后者可追加多组 TEXT BRIEF ANSWERS CHOICES 四个文件路径，按组重新核对绑定。一次汇总只计同一作者同一原稿一次，跨实验条件请分别汇总。若作者、作品族、原文或去空白的已审原句跨开发和评测两组重复，汇总会拒绝。未提交的记录、作者身份、近义改写和来源许可无法靠此核实。小组计数仍可能识别个体，公开前先复核。

**分母**　items 只覆盖进入本轮审读的行。candidates 只统计有改写候选的行。accept 是未经作者再改的采纳，edit 还可能是作者重写了一个 Agent 原本建议保留的句子。不能相加充当建议通过率。统计全部抽样段落时应另存入组清单，必要时在 brief.focus 中列出预先抽中的正文行。测新稿效果时不要把这些数据塞回同轮提示。
