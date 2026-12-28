---
title: StampedLock 与读写锁
description: 能比较 ReentrantReadWriteLock 与 StampedLock 的读模式、乐观读与锁升级限制，并判断读多写少场景是否真正受益。
---

# StampedLock 与读写锁

**一句话**：`ReentrantReadWriteLock` 读共享写独占但读锁也可能阻塞写；`StampedLock` 提供乐观读与更强的并发能力，但不可重入且不支持 Condition。

## 核心要点

- ReentrantReadWriteLock：读锁共享、写锁独占，支持公平性；写锁可以降级为读锁，读锁不能升级为写锁；有线程等待写锁时新读线程会被阻塞（防止写饥饿）。
- StampedLock：返回 stamp 标识锁状态，提供 writeLock、readLock 和 `tryOptimisticRead()` 乐观读（不加锁读取，校验 stamp 是否被写操作改变，变了再重读）及锁转换方法。
- StampedLock 不可重入；不支持 Condition；官方文档强调它不是可重入的替代，需谨慎使用。

## 资深视角

- StampedLock 的乐观读适合读远多于写、且读操作本身可重算或校验的短临界区；如果读操作耗时，校验失败会反复重试。
- 使用 StampedLock 必须保证解锁时传入的 stamp 来自对应加锁操作，并且在 finally 中释放。
- 普通场景优先 ReentrantReadWriteLock 或直接用锁；只有压测证明读锁竞争是瓶颈时才考虑 StampedLock。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 乐观读如何保证一致性？ | 读取前后用 validate(stamp) 校验期间是否有写锁获取或释放，有则重读；写锁会更新 stamp。 |
| 为什么 StampedLock 不可重入？ | 设计上不记录持锁线程，简化实现并避免重入计数的复杂性，使用时要避免同线程二次加锁。 |
| 读写锁的写饥饿怎么解决？ | ReentrantReadWriteLock 的公平模式或默认允许写优先（排队写锁阻塞后续读），或改用 StampedLock 的乐观读。 |
