import trustllmZh from "../examples/trustllm-watermark-zh.json";
import trustllmEn from "../examples/trustllm-watermark-en.json";
import type { ManuscriptIR } from "./engine";
import type { ProseProfile } from "./prose";

export interface BuiltinExample {
  id: string;
  kind: "ir" | "markdown";
  fileNameZh: string;
  fileNameEn: string;
  labelZh: string;
  labelEn: string;
  defaultProfile: ProseProfile;
  irZh?: ManuscriptIR;
  irEn?: ManuscriptIR;
  markdownZh?: string;
  markdownEn?: string;
}

export const BUILTIN_EXAMPLES: BuiltinExample[] = [
  {
    id: "trustllm-watermark",
    kind: "ir",
    fileNameZh: "trustllm-ch7-watermark.zh.json",
    fileNameEn: "trustllm-ch7-watermark.en.json",
    labelZh: "TrustLLM 第七章 · 生成内容溯源（水印）",
    labelEn: "TrustLLM Ch.7 · Content Provenance (Watermarking)",
    defaultProfile: "balanced",
    irZh: trustllmZh as unknown as ManuscriptIR,
    irEn: trustllmEn as unknown as ManuscriptIR,
  },
  {
    id: "agent-plan-md",
    kind: "markdown",
    fileNameZh: "agent-plan.md",
    fileNameEn: "agent-plan.en.md",
    labelZh: "Markdown 草稿 · AI 方案逻辑单测",
    labelEn: "Markdown Draft · AI Proposal Logic Test",
    defaultProfile: "balanced",
    markdownZh: `# 多智能体客服系统上线方案

## 1. 背景与目标

我们计划上线一个多智能体客服系统。这个方案能够显著提升效率，帮助团队实现降本增效，因此值得马上推广。

系统会把问题分给多个 Agent，再由主 Agent 汇总答案。由于使用了先进的模型，用户体验会明显变好，整个流程也会更加智能。

## 2. 验证与推广

我们已经验证了这个方向是可行的。测试结果很好，说明产品具备大规模上线的条件。不过目前没有记录具体的测试样本、失败案例和人工复核标准。

另外，客服团队需要先学习新的工作方式。这意味着项目上线后大家会更高效。它可以解决历史遗留问题，也能进一步赋能业务增长。`,
    markdownEn: `# Multi-Agent Support Rollout Proposal

## 1. Background and Goals

We propose launching a multi-agent support platform. This approach significantly improves team efficiency, therefore we should roll it out immediately.

The router dispatches queries to specialist agents and merges answers. Because it uses cutting-edge models, user experience will become seamlessly better.

## 2. Verification and Rollout

We have verified that this direction is feasible. Early trials look strong, which proves the system is ready for full production. However, sample sizes, failure cases, and human review thresholds have not been recorded yet.

It solves legacy bottlenecks and will ensure consistent quality across every channel.`,
  },
  {
    id: "tech-migration-md",
    kind: "markdown",
    fileNameZh: "migration-rfc.md",
    fileNameEn: "migration-rfc.en.md",
    labelZh: "Markdown + IR 注解 · 技术迁移 RFC",
    labelEn: "Markdown + IR Directives · Migration RFC",
    defaultProfile: "technical",
    markdownZh: `# 分布式缓存迁移方案

## 1. 现状与目标
<!-- ir:scope 旧版单机缓存架构 -->
<!-- ir:promise id=p-rollback text="说明回滚窗口与数据一致性保障" -->

我们建议在本季度完成缓存迁移，因为新架构更稳定、更易维护。
<!-- ir:use cache-fence -->

据内部报告，本次测试覆盖 12000 个请求，迁移后错误率会下降 30～50。

## 2. 迁移执行
<!-- ir:scope 多区域双写架构 -->

### 2.1 核心机制
<!-- ir:concept id=cache-fence term="缓存围栏" banned="旧锁机制" -->

旧锁机制在高并发下容易触发雪崩，因此我们引入缓存围栏隔离写入流量。

- 先导出历史任务并验证基线指标
- 再切换 10% 灰度流量并监控延迟
- 最后全量切换并保留观测窗口`,
    markdownEn: `# Distributed Cache Migration RFC

## 1. Context and Goals
<!-- ir:scope Legacy single-node cache -->
<!-- ir:promise id=p-rollback text="Document rollback window and consistency guarantee" -->

We recommend completing the cache migration this quarter because the new architecture is more stable.
<!-- ir:use cache-fence -->

According to internal report, our test covered 12000 requests and error rate drops 30-50.

## 2. Execution Plan
<!-- ir:scope Multi-region dual-write cache -->

### 2.1 Core Mechanism
<!-- ir:concept id=cache-fence term="Cache fence" banned="legacy lock" -->

The legacy lock triggers tail-latency spikes under contention, therefore we introduce a cache fence to isolate writes.

- Export baseline latency metrics before cutover
- Shift 10% canary traffic and monitor p99 error rate
- Complete rollout while retaining a 24h rollback window`,
  },
];
