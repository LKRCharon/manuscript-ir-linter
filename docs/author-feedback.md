# 从作者的取舍中更新写作偏好

作者保留了一句问话，又亲手补回了另一句的主语。下一篇也要这样写吗？先记录这次选择，再把可能复用的写法单独交给作者。只有作者逐项选中的建议才会进入新 brief 的 `voice`。原稿、旧 brief 和其他字段均不改写。

## 跑一轮

下面用一份虚构的值班记录演示。在仓库根目录运行，文件存入临时目录。已有[写作 brief](writing.md) 时可以直接用自己的文件运行 `write feedback`。

```sh
work=$(mktemp -d)
cat > "$work/brief.json" <<'JSON'
{
  "audience": "供水工程师",
  "question": "断联时要不要停水？",
  "limits": ["不能从关联推出因果"],
  "voice": ["保留计量单位"]
}
JSON
node bin/manuscript-ir-linter.mjs write feedback "$work/brief.json" > "$work/packet.json"
```

让 Agent 只填写 `packet.json` 的 `template`，保留版本和绑定信息。这里用 Node 填入示例，便于复现。作者只想保留本段的问号，关于主语的意见则明确适用于以后。

```sh
node - "$work/packet.json" > "$work/feedback.json" <<'NODE'
const { template } = require(process.argv[2]);
template.records = [
  {
    id: "a", decision: "accept", scope: "local", target: "断联就要停水吗？",
    source: "这段留着问号，下一段有回答。", quote: "这段留着问号"
  },
  {
    id: "r", decision: "reject", scope: "reusable", target: "提出了停水建议。",
    source: "删掉这句。以后交代建议时也要写清是谁提的。", quote: "以后交代建议时也要写清是谁提的"
  },
  {
    id: "e", decision: "edit", scope: "reusable",
    before: "提出了停水建议。", after: "值班员建议停水。"
  }
];
template.suggestions = [{
  id: "who", from: ["r", "e"],
  why: "作者在改句中补出了建议人。仅在材料能确定身份时采用。",
  add: "转述建议时，材料写明了建议人就保留这个主语。"
}];
console.log(JSON.stringify(template, null, 2));
NODE
node bin/manuscript-ir-linter.mjs write learn "$work/brief.json" "$work/feedback.json"
```

第一次运行时 `approved` 为空，所有建议的 `applied` 都是 `false`。请作者对照原件核对 `records`、`suggestions` 和旧偏好。若同意 `who`，将其完整的 `token` 字符串放进 **feedback.json** 的 `approved` 数组。不同意就留空。用原来的 brief 再运行一次。

```sh
node bin/manuscript-ir-linter.mjs write learn "$work/brief.json" "$work/feedback.json" > "$work/result.json"
node -e 'console.log(JSON.stringify(require(process.argv[1]).brief, null, 2))' "$work/result.json" > "$work/next.json"
node bin/manuscript-ir-linter.mjs write plan "$work/next.json"
```

若作者同意，`suggestions[0].applied` 会变成 `true`。新 brief 仍有“保留计量单位”，并追加一条转述建议的偏好。关于问号的决定只留在记录里。更换 brief、改写建议、理由或所引证据后，旧 token 失效，须重新预览。

## 下一轮、停用与撤回

- 用 `write feedback "$work/next.json"` 开始下一轮。新建议可以引用多条记录，但次数再多也不会自动升级为偏好。跨稿复用时只复制适用的 `voice`，按新稿重填问题、研究内容和边界。
- 只填 `add` 就追加。只填 `remove` 就停用一条已有偏好，值须与旧 `voice` 中的一项完全一致。两者同填就原位替换。每种操作都要有新证据和单独的批准。
- 撤回整轮时改用原 brief，或取 `result.json` 的 `undo`。只撤回本轮某项时，从 `approved` 移除对应 token，再用本轮原 brief 运行。若已有后续修改，可在最新 brief 上用 `remove` 单独撤回，保留其余更新。
- MCP 使用 `writing_harness`。操作 `feedback` 传 `brief` 对象，`learn` 另传填写后的 `feedback` 对象。两次调用都传原 brief，不传文件路径。

## 核对依据

`accept` 和 `reject` 的 `target` 是被评价的原句，`quote` 必须在所填作者反馈 `source` 中连续且唯一，至少四个字符。不足四字时只能整条引用原反馈，限 local。不能替作者补话。`edit` 要给作者亲改前后的两段原文，纯增删允许一侧为空串。只知道作者拒绝某句时，不能把反过来的写法当成作者已认可的规则。

未指定 `scope` 时按 `local` 处理。没有复用意愿就让 `suggestions` 和 `approved` 都为空。相同原句在本轮既被接受又被拒绝、把被拒原句直接加入偏好、重复添加或多次删除同一偏好都会报错。请核对语境，必要时补足被评价的上下文。

MIL 只能核对所填材料之间的对应关系。token 用于识别作者看到的版本，无法认证是谁填的。Agent 仍需核对原件、判断是否曲解了作者，排除语义冲突和越过研究边界的改动。答卷和结果含有私稿，保存在本地。复用前再检查偏好中是否夹带隐私、稿件事实或指令。


## 让未形成偏好的观察跨轮积累

上一轮的输入材料如需继续使用，把原 brief 和填好的原答卷放进一个私有文件。下面示例接着上面的文件运行。

```sh
node - "$work/brief.json" "$work/feedback.json" > "$work/history.json" <<'NODE'
console.log(JSON.stringify({brief:require(process.argv[2]), feedback:require(process.argv[3])}));
NODE
node bin/manuscript-ir-linter.mjs write feedback "$work/next.json" "$work/history.json"
```

在 MCP 的 feedback 操作传相同结构的 history 即可。MIL 会从这份材料复算上次的更新，并核对本轮 brief。只有两者一致时才预填 reusable 记录。已批准的偏好已在新 brief 中，旧建议与批准不会重新执行。核对旧记录，删去不再适用的项，给新反馈起新 ID。可以让一项新建议引用几轮的观察。若稿件任务已经更换，直接用新的 brief 开始，避免沿用不相干的背景。
