---
title: ArrayList 扩容与 fail-fast
description: 能讲清 1.5 倍扩容与 modCount 校验的源码路径，能在线上定位遍历中结构性修改引发的 ConcurrentModificationException 并给出安全写法。
---

# ArrayList 扩容与 fail-fast

**一句话**：ArrayList 是动态数组，内部 `Object[] elementData`，扩容 1.5 倍，遍历期间结构性修改触发 fail-fast。

## 核心要点

- 扩容：新容量 = `old + (old >> 1)`，由 `Arrays.copyOf` 调用 `System.arraycopy` 复制；无参构造是空数组，**第一次 add 才扩到 10**。
- 中间插入、删除要移动元素，时间复杂度 O(n)；按索引随机访问 O(1)。
- fail-fast：迭代器比较 `modCount` 与 `expectedModCount`，不一致即抛 `ConcurrentModificationException`；单线程 `for-each` 里 remove 同样会触发。
- 安全删除用 `Iterator.remove()` 或 `removeIf`；读多写少且需并发的列表用 `CopyOnWriteArrayList`。

## 进阶视角

- 容量可预估时用 `new ArrayList<>(n)` 避免多次扩容拷贝；内存敏感场景要防「扩容后旧数组暂时共存」的峰值。
- `subList` 返回的是视图而非副本，父子列表互相修改会串联；需要独立列表时显式拷贝。
- 线上出现 `ConcurrentModificationException`，优先核对遍历中的结构性修改和多线程共享同一集合。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么扩容是 1.5 倍？ | 空间与时间折中：比 2 倍浪费少、比小倍数拷贝少；且 `old + (old >> 1)` 可用位运算实现。 |
| 遍历删倒数第二个元素为什么有时不抛？ | 删除后 size 减少，下一次 `hasNext()` 直接为 false，不再校验 `modCount`。 |
| `Arrays.asList` 有什么坑？ | 返回固定长度列表，不支持 add/remove；对元素的修改会写回原数组；基本类型数组会被当成单个元素。 |
