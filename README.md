# Manuscript IR Linter

面向长篇论文与教材的离线审稿面板。导入结构化 IR JSON，在浏览器中检查逻辑树、术语定义顺序、承诺兑现、作用域切换、抽象密度与变更影响，并可导出独立的 `audit-report.html`。

Static HTML + TypeScript. Analysis runs in the browser; manuscript text is not uploaded.

## 使用

直接打开仓库根目录的 `index.html`。点击 **Open IR** 导入 JSON；**Load example** 会载入带有示例诊断的水印论文 IR。审稿视图包含诊断列表、概念依赖、密度条与变更影响清单。**Download report** 保存包含诊断、逻辑树、概念关系和 IR 快照的独立 HTML 文件。

样例故意包含未定义先使用、作用域跳变、悬空承诺和概念过载，便于检查诊断链路。

## IR 0.1.0

文档节点按 `book > chapter > section > paragraph` 嵌套。概念用 `defined_at` 指定首次定义；`used_at` 从各节点的 `concepts_used` 汇总。承诺通过 `promises_made: [{id,text}]` 创建，由后续节点的 `promises_fulfilled: [id]` 兑现。衔接边放在源节点的 `edges_to_siblings`，通过 `to_id` 指向同级节点。完整样例见 [examples/demo.json](examples/demo.json)。

密度类型为 `abstract`、`derivation`、`example`、`summary`、`transition`。概念数和连续抽象/推导段落阈值可在 `analysis` 中配置。

## 规则边界

0.1.0 检查显式编码的结构、引用完整性、概念依赖循环与先用后定义、承诺位置、scope 跳变、概念密度、抽象段落连贯长度及变更影响。它不判断自然语言论证是否正确、mission 是否服务父节点、scope 文本是否语义越界，也不解析 LaTeX 或调用大模型。抽取阶段由外部流程生成 IR；本项目负责确定性的结构检查和审稿呈现。

## 开发

需要 Bun。浏览器运行时没有第三方依赖。

```sh
bun install
bun run check
```

## JSON Schema

Version 0.1.0 is defined in [schema/manuscript-ir-0.1.0.schema.json](schema/manuscript-ir-0.1.0.schema.json).

## License

[MIT](LICENSE)
