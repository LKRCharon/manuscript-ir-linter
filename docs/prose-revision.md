# 让 Agent 改掉模板腔，给作者保留选择

初版面向中文教材、论文和说明文的局部改稿。直接从仓库运行 Node 脚本，无需安装依赖。这里的“模板腔”指读者能具体指出的阅读障碍，不推测作者身份。没有 AI 率、不设最短字数，也不对论文逻辑扣分。

## 跑一个完整例子

使用 Bash，在仓库根目录，输入和中间产物都放在另建的临时目录。把最终预览写到新文件，切勿重定向到原稿。

```sh
work=$(mktemp -d)
cat > "$work/before.md" <<'TEXT'
以下示例以河道测绘为例，介绍如何放置标尺。
测量只在晴天进行。
TEXT
echo '{"genre":"textbook","voice":["保留授课口吻"],"locks":["标尺"],"limits":["未做雨天试验"]}' > "$work/brief.json"
run_revision() { node scripts/prose-revision.mjs "$1" "$work/before.md" "$work/brief.json" "${@:2}"; }
run_revision packet > "$work/packet.json"
node - "$work/packet.json" > "$work/answers.json" <<'JS'
const {template,items} = require(process.argv[2])
Object.assign(template.decisions[0], {action:"rewrite",candidate:items[0].suggestion,reason:"示例和为例重复。"})
console.log(JSON.stringify(template))
JS
run_revision check "$work/answers.json" > "$work/report.json"
cat "$work/report.json"
```

下方用这个虚构例子模拟作者选中 L1。实际使用时请作者读完 report，再自己复制 approvalTemplate 并填写 accept。Agent 不代签。绑定用于发现输入变更，不能验证操作者身份。

```sh
node - "$work/report.json" > "$work/approval.json" <<'JS'
const {approvalTemplate} = require(process.argv[2])
approvalTemplate.accept = ["L1"]
console.log(JSON.stringify(approvalTemplate))
JS
run_revision preview "$work/answers.json" "$work/approval.json" > "$work/after.md"
cat "$work/after.md"
node bin/manuscript-ir-linter.mjs diff --base "$work/before.md" --head "$work/after.md"
node bin/manuscript-ir-linter.mjs lint --profile academic --json "$work/after.md"
```

第一行改为“以河道测绘为例，介绍如何放置标尺。”第二行保持原样。空 accept 返回原文。任一不合格 ID 会使整个预览失败。正文或配置变更后重新生成 packet。答卷变更后重新审阅，旧的选择失效。

## 交给 Agent 时

给定一个 UTF-8 的 Markdown、文本或 LaTeX 文件和一份 JSON 配置。第二个文件可从 `{}` 开始。兼容写作配置的 audience、question、voice、limits 字段，不修改配置。可选 genre 为 textbook（默认）、guide、paper。locks 是按出现次数保护的词组，focus 可指定诊断以外的正文行（如 ["L2"]）。数组均为字符串列表。题目、原句、上下文及 voice 可能包含敏感信息，全流程默认本地。外发前另行检查权限。

1. **packet** 定位六种线索，为同类问题提供一组[可改和应保留的对照](revision-corpus.md)。行号为原稿实际行。start、end 按 UTF-16 半开区间计，行偏移相对全文，线索偏移相对该行。previous / next 只包含紧邻的可编辑行。未命中不代表无需修改。只对一种重复举例提供机械候选，其余需要 Agent 读语境。
2. **check** 只收填好的 template。每行恰有一个决定。keep 保留，rewrite 提供整行候选，defer 交回作者或学术审读。三者都要写 reason。原稿缺依据时，不得为了生动而添加例子、指标或实验。报告内检出的证据风险即便选择 keep 也会保留。详见[约束与已知漏检](revision-guard.md)。
3. **preview** 只将作者明确选中的 author-review 行拼入输出。校验不通过或需要证据判断的行不能在这个流程通过。程序不会修改原文件、训练模型、添加长期记忆或提交版本。输出不是安全的可执行内容，仍须检查差异。

### 可复制给改稿 Agent 的指令

> 只处理 packet 提供的行。先说明读者在这里需要理解什么，再决定保留、改写或转交核查。前文已经解释过的功能可以缩短，承担转折、限定范围、保存作者用语的重复要保留。比较示例中的原句和保留对照，禁止搬用示例事实。证据不足时列出待核问题，别补实验、别把推测写成定论。只交 template 对象，完整保留 binding 和全部 id。每个 reason 具体到这一行。只有 rewrite 需要整行 candidate，其他为 null。不要填写作者的采纳清单。

跨段重排、合并章节、校正数据与训练作者偏好应在单独的回合进行。这个脚本不依赖尚未合并的写作插件，不注册主 CLI 或 MCP 命令。

[记录作者选择与本地汇总](revision-decisions.md)
