---
title: ConcurrentHashMap
description: 能讲清 JDK8 的 CAS + 桶头锁 + 协助扩容机制，并说明为何复合操作必须使用 computeIfAbsent 等原子方法以及禁止 null 的设计原因。
---

# ConcurrentHashMap

**一句话**：JDK8 的 ConcurrentHashMap = HashMap 结构 + 空桶 CAS 插入 + 非空桶 synchronized 锁桶头，锁粒度细到单个桶，读操作无锁。

## 核心要点

- JDK7：Segment 分段锁（ReentrantLock，默认 16 段）+ 数组 + 链表；JDK8 去掉 Segment，改为数组 + 链表 + 红黑树。
- put 流程：spread 计算 hash → 表为空则 `initTable`（CAS 抢初始化）→ 桶空则 CAS 插入 → 桶非空则 `synchronized` 锁桶头 → 插入链表/树 → `addCount` → 触发树化或扩容。
- 读无锁：Node 的 val 与 next 为 volatile；计数用 `baseCount + CounterCell[]`（LongAdder 思想）。
- 多线程协助扩容：遇到 `ForwardingNode` 的线程帮助迁移；**不允许 null key 和 null value**。

## 进阶视角

- 复合操作必须用原子方法：`computeIfAbsent`、`compute`、`merge`、`putIfAbsent`；先 get 再 put 不是原子操作。
- `computeIfAbsent` 中不要执行耗时或递归操作，它会持有该桶的锁，可能阻塞同桶其他写入甚至死锁。
- 迭代器是弱一致的：遍历时其他线程的增删可能可见也可能不可见，但不抛 `ConcurrentModificationException`。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么不允许 null？ | 并发环境下 `get` 返回 null 无法区分「键不存在」还是「值就是 null」；HashMap 允许 null 是单线程语义。 |
| `size()` 为什么是弱一致的？ | 计数分散在 baseCount 和 CounterCell 中，统计时只能得到估计值，不保证即时准确。 |
| 扩容时为什么其他线程能协助？ | 迁移按桶粒度进行，已迁桶放 `ForwardingNode` 标记，其他写入线程发现后加入迁移，提高吞吐。 |
