---
title: 集合框架选型与实现对比
description: 能按查找、有序、去重、并发与内存开销几个维度对比 List / Set / Map 的主要实现，并能结合数据规模与读写模式给出选型及迁移代价。
---

# 集合框架选型与实现对比

**一句话**：List / Set / Map 的主要实现各有数据结构基础，选型要从访问模式、顺序、去重、并发与内存五个维度权衡，并算清切换代价。

## 核心要点

- List：ArrayList（数组，随机访问快、中间插删慢）、LinkedList（双向链表，头尾操作快、随机访问慢，实际少用）、CopyOnWriteArrayList（读多写少的并发列表）。
- Set：HashSet（基于 HashMap，无序去重）、LinkedHashSet（保留插入顺序）、TreeSet（红黑树，有序 O(log n)）、ConcurrentHashMap.newKeySet（并发去重）。
- Map：HashMap（无序）、LinkedHashMap（顺序/LRU）、TreeMap（有序/范围查询）、ConcurrentHashMap（并发）、EnumMap（枚举键，数组实现、紧凑高效）。
- 特殊场景：原始类型避免装箱可用第三方集合或数组；频繁范围查询选 TreeMap 或跳表类结构。

## 进阶视角

- 选型要结合数据规模与读写模式：例如百万级 key 的缓存选 HashMap 时预估容量，避免扩容抖动；需要按时间淘汰时考虑 LinkedHashMap 或 Caffeine。
- 接口返回集合时声明为 `List` / `Map` 等接口类型，选择具体实现类作为内部细节，便于替换。
- 切换实现的代价往往在语义变化上：`HashMap` 换 `ConcurrentHashMap` 会失去允许 null 的能力；`ArrayList` 换 `CopyOnWriteArrayList` 会失去即时一致性。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么实际开发很少用 LinkedList？ | 需要随机访问时性能差，节点内存开销大，缓存局部性差；ArrayDeque 才是队列/栈的更优选择。 |
| `EnumMap` 为什么快？ | 用枚举的 ordinal 作为数组下标直接定位，无哈希计算，内存连续。 |
| HashSet 怎么去重的？ | 内部是 HashMap，元素作为 key，value 是共享的静态 Object；hash 与 equals 决定重复。 |
