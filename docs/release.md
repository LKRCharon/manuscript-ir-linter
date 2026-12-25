# 发布一个补丁版本

1. 从最新 main 创建同一仓库内的分支，按 `release/vX.Y.Z` 命名。请把 X.Y.Z 换成稳定版本号。
2. 更新 package.json、index.html 的两个资源版本和 CHANGELOG.md。更新记录第一节用 `## X.Y.Z - YYYY-MM-DD`，写清改动和兼容性。该节正文将成为 GitHub Release 的说明。
3. 运行 `bun install --frozen-lockfile` 和 `bun run check`，提交版本文件与重建的产物。下方命令可在合并前检查发布输入。请把示例版本替换为本次的值。
4. 提 PR 到 main，核对差异后使用 Squash and merge 或 Create a merge commit。多提交的版本分支请勿使用 Rebase and merge，以便合并提交的第一父提交仍是旧版本。
5. 在 Actions 中查看 Publish MIL release。检查运行摘要中的 Tag、合并提交和发布链接。

```sh
python3 scripts/publish_release.py --check 0.7.2 release/v0.7.3
python3 -m unittest discover -s scripts -p 'test_*.py'
```

## 行为与恢复

关闭但未合并的 PR、来自其他仓库的 PR、普通功能分支以及直接 push 均不发布。版本必须相对合并提交的第一父提交递增。工作流只在发布任务内申请 contents: write，使用 GitHub 提供的临时令牌。无需另存个人令牌。

工作流按合并提交发布，随后核对 Tag 指向和公开发布状态。已有同名 Tag 指向该提交时可补建 Release。同一版本已发布时重跑不会重复创建。遇到不同提交上的同名 Tag 会停止，请核实冲突并使用新版本，不要移动现有 Tag。

临时网络错误可重跑原任务。若合并的版本文件有误，请修复后另发更高版本。本流程仅创建 GitHub Tag 和 Release，不发布 npm 包、部署网页或分发论文资料。
