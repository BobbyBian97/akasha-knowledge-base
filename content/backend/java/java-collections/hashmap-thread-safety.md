---
title: HashMap 线程不安全、JDK7 vs JDK8
description: 能区分 JDK7 成环与 JDK8 丢数据两类故障，并能从 CPU 100% 的线程栈反推到并发使用 HashMap 的根因。
---

# HashMap 线程不安全、JDK7 vs JDK8

**一句话**：JDK7 头插法在并发扩容时可能形成环形链表导致死循环；JDK8 改尾插不再成环，但仍会覆盖丢数据、size 不准。

## 核心要点

- JDK7：数组 + 链表，扩容采用头插法，并发下链表可能首尾相接成环，get/put 时 CPU 100%。
- JDK8：尾插法避免成环，但两个线程同时判断同一桶为空后会互相覆盖；`++size` 非原子，size 也会失真。
- 多线程映射必须用 `ConcurrentHashMap`；`Hashtable`、`Collections.synchronizedMap` 是全表一把锁，读读也互斥，性能差。

## 进阶视角

- 线上 CPU 100% 时用 `top -Hp` + `jstack` 看线程栈：若多个线程卡在 `HashMap.transfer`（JDK7）或持续扩容，基本可定位到并发共享 HashMap。
- 审查代码时关注 `static` / 成员变量的 HashMap 是否被多个线程写入；单例里的缓存尤其容易踩。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| JDK8 为什么改成尾插？ | 避免成环；同时保持链表元素顺序，扩容拆分后相对顺序不变。 |
| HashMap 允许 null key 吗？ | 允许，null key 的 hash 记为 0，放在 0 号桶；这也是与 ConcurrentHashMap 的关键差异之一。 |
| 为什么 `Collections.synchronizedMap` 不够好？ | 所有方法共用一把锁，读也串行；遍历仍需外部加锁，否则照样可能抛并发修改异常。 |
