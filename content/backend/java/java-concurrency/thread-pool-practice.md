---
title: 线程池实践：为什么不用 Executors、参数怎么设
description: 能按任务 CPU/IO 特性与流量模型测算参数，并给出队列容量、拒绝策略、监控与优雅关闭的落地方案。
---

# 线程池实践：为什么不用 Executors、参数怎么设

**一句话**：不要用 `Executors` 的快捷工厂：`newFixedThreadPool` / `newSingleThreadExecutor` 用无界队列可能 OOM，`newCachedThreadPool` 最大线程数无界；应显式构造 ThreadPoolExecutor。

## 核心要点

- `Executors.newFixedThreadPool`：LinkedBlockingQueue 无界；`newCachedThreadPool`：SynchronousQueue + Integer.MAX_VALUE 线程；`newScheduledThreadPool`：DelayedWorkQueue；都缺少有界保护。
- 推荐做法：显式 new ThreadPoolExecutor，指定有界队列、线程工厂命名、合理拒绝策略。
- 拒绝策略选型：核心链路用 Abort 快速暴露；可降级用 CallerRuns 施加背压；丢任务需慎重并记录指标。
- 监控指标：活跃线程数、队列长度、完成任务数、拒绝次数；通过 `getQueue().size()`、`getActiveCount()`、`getRejectedExecutionHandler` 自定义包装或暴露 Micrometer 指标。

## 资深视角

- 参数没有万能值：先按业务特性（CPU 密集 / IO 密集 / 混合）给初值，再通过压测与线上指标调优；不同业务使用独立线程池做隔离（舱壁模式）。
- 线程池任务提交失败后的补偿、超时与重试要明确，避免任务丢失无声无息。
- Spring 的 `ThreadPoolTaskExecutor` 要显式配置队列容量、拒绝策略与 awaitTermination，并关注 `@Async` 默认使用 SimpleAsyncTaskExecutor 的坑。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么不用 Executors？ | 无界队列或无界线程数在流量突增时会导致 OOM 或线程爆炸，阿里 Java 开发手册也明确禁止。 |
| 线程池大小怎么调？ | 以 CPU/IO 比例为起点，压测观察吞吐、RT、CPU、队列与拒绝数，逐步调整并固化为配置。 |
| 队列满了怎么办？ | 按业务选择拒绝策略，并配合限流、降级或消息队列削峰，同时打点告警。 |
