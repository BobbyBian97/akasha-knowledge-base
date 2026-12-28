---
title: 线程安全集合怎么选
description: 能从读写比例、阻塞语义和一致性要求出发为列表、映射和队列选型，并避开 Hashtable 与 synchronizedXxx 的性能陷阱。
---

# 线程安全集合怎么选

**一句话**：并发映射选 ConcurrentHashMap，读多写少的列表选 COW，队列按是否需要阻塞与容量选型，复合操作用原子方法。

## 核心要点

- `Hashtable` / `Collections.synchronizedXxx`：方法级一把锁，并发读也互斥，性能差；迭代仍需外部同步。
- `ConcurrentHashMap`：并发读写，弱一致迭代不抛异常；适合缓存、计数、注册表。
- `CopyOnWriteArrayList` / `CopyOnWriteArraySet`：读多写少、写放大可接受的场景。
- 队列：`ConcurrentLinkedQueue`（无锁 CAS、无界）、`ArrayBlockingQueue`（有界阻塞）、`LinkedBlockingQueue`（默认无界、读写两把锁）、`SynchronousQueue`（不存储、配对交接）、`DelayQueue`（延时）。
- 原子复合操作：`putIfAbsent`、`computeIfAbsent`、`compute`、`merge`；不可变集合用 `List.of` / `Collections.unmodifiableXxx`。

## 进阶视角

- 选型先问三件事：读写比例、是否需要阻塞/容量上限、一致性要求（强一致还是最终一致）。
- 线程池里的队列选择会直接影响拒绝策略是否生效：无界队列会让最大线程数失去意义。
- 不可变集合共享给多线程最省心；要返回给外部的集合做防御性拷贝或包装。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么不用 `Collections.synchronizedMap`？ | 全局锁粒度太粗，读读也互斥，高并发吞吐差；遍历还要自己加锁。 |
| `ConcurrentLinkedQueue.size()` 为什么不准？ | 无锁链表需要遍历计数，复杂度 O(n)，结果只是近似值。 |
| 阻塞队列和线程池什么关系？ | 线程池的工作队列就是 BlockingQueue：核心线程满后任务入队，队列满后才扩到最大线程数。 |
