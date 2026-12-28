---
title: fail-fast / fail-safe 与 CopyOnWriteArrayList
description: 能解释 fail-fast 与弱一致迭代器的保证边界，并判断 COW 在读多写少与写放大场景下是否值得使用。
---

# fail-fast / fail-safe 与 CopyOnWriteArrayList

**一句话**：fail-fast 在遍历中检测到结构性修改立即抛异常；fail-safe 在快照或弱一致视图上遍历，不抛但可能读到旧数据。

## 核心要点

- fail-fast：ArrayList、HashMap 等的迭代器比对 `modCount`，遍历中 add/remove 即抛 `ConcurrentModificationException`。
- fail-safe：`CopyOnWriteArrayList` 在数组快照上遍历；ConcurrentHashMap 的迭代器弱一致，不抛异常。
- COW 原理：写操作加 ReentrantLock → 复制出新数组 → 修改 → 把 volatile 数组引用指向新数组；读无锁。
- 适用：读多写少、集合较小的场景，如监听器列表、白名单、配置快照、本地缓存；缺点是写放大、瞬时内存翻倍、只能弱一致。

## 资深视角

- `Collections.synchronizedList` 每个方法加锁、读也互斥，遍历仍需外部 synchronized；COW 让读完全无锁，代价是写时复制。
- COW 写线程修改期间，读线程看到的是旧数组，直到引用切换；不要假设写后立刻对所有线程可见。
- 高频写入的集合不要用 COW，会把 CPU 和 GC 拖垮。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| fail-fast 是并发安全的保证吗？ | 不是，它只是「尽早暴露错误」的尽力而为机制，不保证多线程下的内存一致性。 |
| COW 和读写锁怎么选？ | 读极多、写极少、数据量小用 COW；写不少或数据大时用读写锁，避免复制开销。 |
| 为什么 `modCount` 不是 volatile？ | fail-fast 不用于并发检测；即使漏检也不影响正确性，真正的并发安全要靠同步机制。 |
