---
title: CompletableFuture
description: 能编排多阶段异步任务并正确处理异常与超时，能说清默认线程池的风险与自定义线程池、上下文传递的要点。
---

# CompletableFuture

**一句话**：CompletableFuture 是 Java 8 的异步编排工具，支持链式回调、组合、异常处理与超时，亮点在编排而不是单个 future。

## 核心要点

- 创建：`CompletableFuture.supplyAsync` / `runAsync` 默认使用 ForkJoinPool.commonPool，生产建议传自定义线程池。
- 编排：`thenApply`（转换）、`thenCompose`（串行组合）、`thenCombine`（并行合并）、`allOf` / `anyOf`（聚合）、`exceptionally` / `handle` / `whenComplete`（异常处理）。
- 完成方法：`complete`、`completeExceptionally`、`obtrudeValue`；`get()` 阻塞抛受检异常，`join()` 抛非受检 CompletionException，`get(timeout, unit)` 可超时。
- 默认线程池：commonPool 大小约为 CPU 核数 - 1，阻塞任务多了会拖慢所有使用者。

## 进阶视角

- 并行调用多个下游后用 `allOf` 汇总并分别处理每个 future 的异常，避免「一个失败全链路丢错误」；设置每个 future 的超时兜底。
- 线程池隔离：不同业务使用独立线程池，避免慢下游拖垮公共池；注意 MDC、TraceId 等上下文在线程间的传递。
- 不要在没有异常处理的情况下 fire-and-forget；未处理异常会被吞掉或只在 GC 时打日志。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| thenApply 和 thenCompose 区别？ | thenApply 映射结果（Function）；thenCompose 扁平化嵌套 future（返回 CompletionStage），用于串联两个异步任务。 |
| CompletableFuture 的超时怎么处理？ | Java 9+ 用 `orTimeout` / `completeOnTimeout`；Java 8 需自行 `get(timeout)` 或结合 ScheduledExecutorService 补偿。 |
| 为什么默认线程池不适合生产？ | commonPool 是全局共享且并行度小，阻塞任务会让所有异步任务排队；自定义池能隔离与监控。 |
