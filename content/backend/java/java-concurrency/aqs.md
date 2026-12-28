---
title: AQS
description: 能讲清 AQS 的 state、CLH 队列与独占/共享模式，并能从源码角度解释 ReentrantLock、Semaphore、CountDownLatch 如何复用它。
---

# AQS

**一句话**：AQS（AbstractQueuedSynchronizer）用 `state` 表示同步状态、CLH 双向队列管理等待线程，提供独占与共享两种模式；锁和同步器都基于它实现。

## 核心要点

- `state` 是 volatile int，通过 CAS 修改；子类重写 `tryAcquire` / `tryRelease` / `tryAcquireShared` / `tryReleaseShared` 定义语义。
- 等待队列是 CLH 变体：节点保存线程、状态（SIGNAL / CANCELLED / CONDITION / PROPAGATE 等），节点入队用 CAS，队列头节点释放后唤醒后继。
- 独占模式：ReentrantLock、writeLock；共享模式：Semaphore、CountDownLatch、readLock、ReentrantReadWriteLock 的读锁。
- ConditionObject 维护条件队列，await 时释放锁并把线程移入等待队列，signal 时转移回同步队列。

## 资深视角

- 理解 AQS 就能举一反三：面试问 ReentrantLock 公平/非公平、Semaphore 许可数、CountDownLatch 计数，本质都是 state 与队列的变体。
- 自定义同步器时只需重写 try 系列方法，注意处理重入计数、可中断和超时。
- 排查锁问题关注 state 值、队列长度与线程栈中的 `AbstractQueuedSynchronizer` 状态。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| AQS 为什么用双向队列而非单向？ | 节点取消需要从队列中摘除，需要前驱指针；唤醒后继也需要双向遍历。 |
| 非公平锁为什么吞吐更高？ | 新来的线程可以直接抢锁成功，不必先排队与会话，减少上下文切换；代价是可能饥饿。 |
| ReentrantLock 的 state 怎么表示重入？ | state 为 0 表示无锁，成功获取时 CAS 0→1，重入时递增，释放时递减到 0 才真正释放。 |
