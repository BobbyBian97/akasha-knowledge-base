---
title: 阻塞队列
description: 能比较 ArrayBlockingQueue、LinkedBlockingQueue、SynchronousQueue 与 DelayQueue 的容量、锁粒度与阻塞语义，并说明它们与线程池的关系。
---

# 阻塞队列

**一句话**：阻塞队列在队空/队满时阻塞生产或消费线程，是线程池与生产者-消费者模型的核心组件；不同实现的容量、锁粒度与阻塞语义不同。

## 核心要点

- `ArrayBlockingQueue`：有界数组 + 一把锁（读写在锁内），吞吐相对低，内存可控。
- `LinkedBlockingQueue`：链表，读写各一把锁，默认容量 Integer.MAX_VALUE（近似无界），可指定容量。
- `SynchronousQueue`：不存储元素，put 必须等待 take 配对，适合直接交接（Cache 线程池默认使用）。
- `PriorityBlockingQueue`（无界优先队列）、`DelayQueue`（延时出队）、`LinkedTransferQueue`（transfer 语义）。
- 核心方法：`put` / `take` 阻塞；`offer` / `poll` 带超时或立即返回；`add` 队满抛异常。

## 资深视角

- 线程池的队列选型决定吞吐与失控风险：无界队列会让 `maximumPoolSize` 与拒绝策略永不生效，任务堆积导致 OOM。
- 生产者-消费者用有界队列 + 合适的阻塞策略实现天然背压；`SynchronousQueue` 适合高吞吐且任务无依赖的场景。
- 注意 `LinkedBlockingQueue` 默认无界的陷阱，用 `Executors.newFixedThreadPool` 时要清楚这一点。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| ArrayBlockingQueue 为什么只有一把锁？ | 读写共用同一重入锁与两个 Condition；LinkedBlockingQueue 用 takeLock 和 putLock 两把锁提高并发。 |
| 无界队列有什么风险？ | 任务无限堆积导致内存溢出、响应变慢、拒绝策略失效；生产应使用有界队列。 |
| 阻塞队列如何实现阻塞？ | 内部用 ReentrantLock + Condition：队满时 put 等待 notFull，队空时 take 等待 notEmpty，操作后 signal 对方。 |
