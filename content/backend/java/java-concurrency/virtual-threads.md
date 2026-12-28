---
title: 虚拟线程与结构化并发
description: 能讲清虚拟线程与平台线程、载体线程的关系及 pinning 风险，并能判断何时适合替换线程池、何时不适用。
---

# 虚拟线程与结构化并发

**一句话**：虚拟线程（Java 21 正式）是 JVM 调度的轻量级线程，由少量载体线程承载，阻塞时自动让出载体；适合高并发 IO 密集场景，不适合长时间 CPU 密集或大量 synchronized 阻塞。

## 核心要点

- 虚拟线程不是 OS 线程：创建成本低，可创建数百万；由 ForkJoinPool 作为载体线程（carrier）调度。
- 阻塞 IO 时虚拟线程 unmount 让出载体线程，不占用 OS 线程；`Thread.sleep`、socket IO 等已适配。
- Pinning（钉住）：在 `synchronized` 块内阻塞或调用 native 方法会让载体线程被固定，无法卸载；Java 21 中 synchronized 仍会 pin，Java 24 (JEP 491) 已解决部分问题；用 `ReentrantLock` 替代。
- 结构化并发（Structured Concurrency，Java 21 预览 / 后续版本）用作用域管理子任务生命周期与取消。

## 资深视角

- 虚拟线程把「每请求一线程」的简单阻塞编程模型带回来，但连接池、限流、超时、背压仍要做，否则下游会被打爆。
- 不要对虚拟线程池做池化（不要用 ThreadPoolExecutor 管控它们）；需要限制并发用 Semaphore。
- 依赖 ThreadLocal 的上下文在百万虚拟线程下会放大内存开销，需评估或改用 ScopedValue（预览特性）。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 虚拟线程和平台线程的区别？ | 平台线程对应 OS 线程、创建成本高；虚拟线程由 JVM 调度、栈按需分配、阻塞时让出载体线程。 |
| 什么场景不适合虚拟线程？ | CPU 密集型计算（无阻塞可让出）、依赖 synchronized 阻塞导致 pinning、需要使用线程局部变量的海量场景。 |
| 虚拟线程需要线程池吗？ | 不需要池化；直接 `Thread.ofVirtual().start(...)` 或 `Executors.newVirtualThreadPerTaskExecutor()`，并发控制用 Semaphore。 |
