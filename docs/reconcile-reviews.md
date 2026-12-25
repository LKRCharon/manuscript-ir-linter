# 合并两份审查意见

分别向两个审阅者提供相同的 [语义审查任务](semantic-review.md)，两人独立返回填写后的答卷。比较时仍需同一份原稿。

```sh
node scripts/reconcile-reviews.mjs intro.md first.json second.json --markdown > review.md
```

不加 --markdown 时得到 JSON。两份答卷都通过原文核对后，按角色配对。重点查看证据方向相反、明示与推断不一致、两份引用完全不同的项目。共同位置仅按解析单元 ID 比较。同句可能包含相反分句，不能直接裁定谁错。即便没有提示，也应按两份理由、替代解释和原句复核。输出保留原文，请在本地保存。
