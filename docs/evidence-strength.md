# 把主张复述和可核对的观测分开

```sh
node scripts/evidence-strength.mjs intro.json body.json claims.json
```

输入与 [主张复核](claim-evidence.md) 一致。hits 保留原候选顺序。additional 从全文检索包含表号、数字、人评或干预提示的额外三段，按节去重。不同章节可能共享术语。先核对方法、任务与数据集，再回到原始表格。

- LOOK_FOR_OBSERVATIONS 提醒只看到方法或结果复述。数字和表号本身也不能证明主张。
- CHECK_CAUSAL_DESIGN 检查处理、比较组和混杂。消融也不能自动建立因果。
- CHECK_COST 检查实际资源和测量口径。
- CHECK_PROXY 核查文本评分能否代表读者体验。
- CHECK_UNCERTAINTY 追查显著性检验、区间和样本单位。

这些提示只读当前候选，不覆盖相邻页。缺少提示不等于获得验证。findings 保留原有分母和范围复核。support 始终为 UNKNOWN。