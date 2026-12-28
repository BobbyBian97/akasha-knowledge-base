---
title: ReentrantLock vs synchronized
description: 能从可中断、公平锁、条件队列与性能角度给出选型依据，并说明 tryLock 超时在防死锁中的用法。
---

# ReentrantLock vs synchronized

**一句话**：synchronized 语法简单、由 JVM 自动释放；ReentrantLock 提供可中断、超时、公平锁和多个 Condition，需要手动 unlock。

## 核心要点

- ReentrantLock 特性：`lockInterruptibly()` 可响应中断、`tryLock(timeout)` 可限时、构造参数支持公平锁、`newCondition()` 多个条件队列。
- synchronized 优点：语法糖、无需手动释放、JIT 优化（锁消除/粗化）、代码简洁。
- 两者都是可重入独占锁，默认都是非公平。
- 使用 ReentrantLock 必须在 `finally` 中 unlock，避免异常导致死锁。

## 进阶视角

- 需要 tryLock 超时避免死锁、需要可中断等待、需要多个条件变量时选 ReentrantLock；普通临界区优先 synchronized。
- 公平锁保证先来先得但吞吐降低；只有明确需要避免饥饿时才用公平模式。
- 读多写少场景考虑 `ReentrantReadWriteLock` 或 `StampedLock`，而不是继续用独占锁。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| synchronized 和 ReentrantLock 底层区别？ | synchronized 由 JVM 字节码 monitorenter/monitorexit 与 ObjectMonitor 实现；ReentrantLock 是 JDK 层的 AQS 实现。 |
| ReentrantLock 如何实现可中断等待？ | AQS 的 `lockInterruptibly` 在 park 时检测中断并抛出 InterruptedException，同时把节点标记为 CANCELLED。 |
| 为什么推荐 tryLock 超时？ | 避免无限等待造成死锁或线程池耗尽；超时后能降级处理并记录日志。 |
