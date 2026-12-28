---
title: CountDownLatch / CyclicBarrier / Semaphore
description: 能根据一次性等待、循环栅栏与资源许可三种语义选对同步器，并说明各自实现与复用差异。
---

# CountDownLatch / CyclicBarrier / Semaphore

**一句话**：CountDownLatch 是一次性等待计数归零；CyclicBarrier 是可循环的栅栏；Semaphore 用于限制同时访问资源的许可数。

## 核心要点

- CountDownLatch：构造指定计数，`countDown()` 减一，`await()` 阻塞直到 0；计数到 0 后不能重置，不可复用。常用于「主线程等待多个子任务完成」。
- CyclicBarrier：所有参与线程互相等待到齐后一起继续（可执行 barrierAction）；可重复使用（reset），适合分阶段并行计算。
- Semaphore：维护许可数，`acquire()` 获取（不足阻塞）、`release()` 归还；可用于限流、连接池、资源池。
- 三者都是 AQS 的共享模式或基于 Condition 实现。

## 进阶视角

- 微服务里等待多个并发查询汇总用 CountDownLatch 或 CompletableFuture；注意异常路径也要 countDown，否则 await 永久阻塞，需要 try/finally。
- 分布式场景中它们只作用于单 JVM，跨服务要用分布式协调（Redis / ZooKeeper）或消息。
- Semaphore 的公平性、许可泄漏（未 release）需要监控；与限流算法的区别是它限制并发数而非 QPS。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| CountDownLatch 和 CyclicBarrier 区别？ | CountDownLatch 一个或多个线程等另一组线程完成，一次性；CyclicBarrier 是一组线程互相等待，可循环复用。 |
| Semaphore 如何实现限流？ | 每次请求 acquire 许可，处理完 release；许可数等于允许的最大并发数。 |
| 如果 await 的线程被中断会怎样？ | 抛 InterruptedException 并清除中断标志；需要恢复中断或按取消逻辑处理。 |
