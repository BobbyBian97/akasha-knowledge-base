---
title: ForkJoinPool 与并行流
description: 能解释工作窃取与分治思想，并判断并行流在何种数据规模和阻塞场景下会拖垮公共线程池。
---

# ForkJoinPool 与并行流

**一句话**：ForkJoinPool 基于分治与工作窃取，适合无阻塞的 CPU 密集递归任务；并行流默认使用公共 ForkJoinPool.commonPool，在阻塞或大数据量场景会拖垮公共线程池。

## 核心要点

- 工作窃取：每个工作线程有双端队列，任务 fork 拆成子任务压入队头，空闲线程从其他队列尾部窃取任务。
- RecursiveTask（有返回值）/ RecursiveAction（无返回值）；通过阈值控制拆分粒度，避免任务过细。
- 并行流 `parallelStream()` 使用 commonPool（并行度默认 CPU 核数 - 1），不易指定线程池。
- 阻塞操作（IO、锁、sleep）在 ForkJoinPool 中会占住工作线程，可能导致 commonPool 饥饿，影响所有使用并行流的代码。

## 资深视角

- 并行流的收益受数据量、装箱开销、任务合并成本影响，小数据或含阻塞调用时串行更快；不确定时用 JMH 压测。
- 需要自定义并行池时不要把 parallelStream 提交进 ForkJoinPool 再调用；可采用自定义 ForkJoinPool 或改用 CompletableFuture + 业务线程池。
- `CompletableFuture` 默认也用 commonPool，生产同样建议传自定义 Executor。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 工作窃取为什么高效？ | 空闲线程主动从其他队列尾部取任务，减少线程等待并自动负载均衡。 |
| parallelStream 一定更快吗？ | 不一定；数据量小、装箱、IO 阻塞、任务拆分开销都可能让它更慢。 |
| 为什么不建议在公共池里做 IO？ | commonPool 线程数有限，IO 阻塞会饿死其他并行任务，且无法按业务隔离。 |
