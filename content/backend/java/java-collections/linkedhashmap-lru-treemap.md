---
title: LinkedHashMap、LRU 与 TreeMap
description: 能基于访问顺序与 removeEldestEntry 实现可用的 LRU，并说清 LRU/LFU/W-TinyLFU 的淘汰差异与 TreeMap 的有序性代价。
---

# LinkedHashMap、LRU 与 TreeMap

**一句话**：LinkedHashMap = HashMap + 双向链表，`accessOrder = true` 时就是现成的 LRU；TreeMap 基于红黑树，按 key 有序。

## 核心要点

- LinkedHashMap 默认维护插入顺序；`accessOrder = true` 时每次 get/put 把节点移到链表尾（`afterNodeAccess`）。
- LRU：重写 `removeEldestEntry`，返回 `size() > capacity` 即淘汰队头；构造 `new LinkedHashMap<>(cap, 0.75f, true)`。
- 手写 LRU 的骨架：HashMap + 双向链表，get / put 都是 O(1)。
- TreeMap：红黑树实现，按 key 有序，增删查 O(log n)；key 需实现 Comparable 或构造时传入 Comparator。

## 资深视角

- 纯 LRU 怕全量扫描冲掉热数据，生产更常用 LFU / W-TinyLFU（Caffeine）；选型要按访问模式判断。
- LinkedHashMap 非线程安全；并发本地缓存优先 Caffeine，或加锁封装并明确淘汰语义。
- TreeMap 适合需要范围查询（`subMap`、`floorKey`、`ceilingKey`）的场景，但要注意比较器与 equals 一致性。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| LinkedHashMap 怎么做到有序？ | 节点继承 HashMap.Node 并增加 `before/after` 指针，组成双向链表，插入或访问时调整指针。 |
| `removeEldestEntry` 何时被调用？ | 每次 put 之后调用，默认返回 false；重写后返回 true 即删除链表头节点。 |
| TreeMap 和 TreeSet 什么关系？ | TreeSet 内部持有一个 TreeMap，只用其 key；两者都是有序集合。 |
