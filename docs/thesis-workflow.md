# 用学位论文做章节结构对照

输入是有文本层和书签的 PDF，处理在本机完成。原文、抽取稿和报告可能包含作者信息与整段正文，请把它们放在仓库外。以下命令从仓库根目录运行。

## 提取一段完整的章节

先在阅读器中确认书签层级和 PDF 页序（从 1 开始，含首尾页）。例如正文从 PDF 第 12 页开始，第 91 页开始是参考文献，一级书签对应章。

```sh
python -m pip install 'PyMuPDF>=1.24.3'
python scripts/test_pdf_outline.py
python scripts/pdf_outline.py ../reference.pdf --first 12 --last 90 --level 1 > ../reference.md
node bin/manuscript-ir-linter.mjs blueprint --json ../reference.md > ../outline.json
node bin/manuscript-ir-linter.mjs lint --profile technical --json ../reference.md > ../checks.json
```

仅在上一步成功后执行下一步。脚本向标准输出写入 Markdown，重定向时请选择新的文件名。开头的一级标题是占位书名，可以替换。每个选中的书签是二级章标题。脚本对正文中的行首井号、代码围栏和 HTML 指令做转义，防止表格的「# 样本」被计作章节。起始页缺书签、多个同级书签落在一页或整段没有文本时会报错。个别空页会提示页码。请检查中间是否有缺失的书签、图像页和跨页内容。不要将输出当成可安全发布的 HTML。

## 复核与改稿

1. 把 blueprint 的 telemetry.sections 和选中书签数对照，再逐章检查标题和起始页。页眉、表格、公式及双栏顺序仍依赖 PDF 文本层。分块受到分页影响，原始分数不适合跨文档排名。
2. 手动为每条摘要主张写下对应章节、实验表、比较对象、适用条件与反例。允许两个主张共用一章。找不到依据时先收窄主张。
3. 对自己的 Markdown 草稿运行以下对照，人工确认差异是否值得采纳。把范本用于检查论证关系，无需复制篇幅或章节数。

```sh
node bin/manuscript-ir-linter.mjs adapt --json ../reference.md ../draft.md > ../comparison.json
node bin/manuscript-ir-linter.mjs diff --base ../draft.md --head ../revision.md --json
```

英文命令参考：Use physical PDF page numbers, inclusive. Only the chosen bookmark depth defines chapters. Verify page order and omitted images manually. Keep source texts and reports private.
