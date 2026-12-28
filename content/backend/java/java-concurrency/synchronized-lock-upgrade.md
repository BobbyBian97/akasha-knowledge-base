---
title: synchronized 原理与锁升级
description: 能讲清对象头 Mark Word 与偏向锁、轻量锁、重量锁的升级路径，并能结合锁消除、锁粗化解释 JIT 优化。
---

# synchronized 原理与锁升级

**一句话**：synchronized 依赖对象头 Mark Word；锁状态由偏向锁 → 轻量级锁 → 重量级锁逐步升级，JIT 还会做锁消除与锁粗化。

## 核心要点

- 对象头 Mark Word 存锁标志、线程 ID、GC 分代年龄等；重量级锁在 ObjectMonitor 中维护 `_owner`、`_EntryList`、`_WaitSet`。
- 升级路径：无锁 → 偏向锁（记录线程 ID，单线程重复进入几乎无开销）→ 轻量级锁（CAS 自旋）→ 重量级锁（互斥阻塞，涉及内核态切换）。
- 锁消除：JIT 逃逸分析发现对象不逃逸时去掉同步；锁粗化：相邻多次加同一把锁会合并范围。
- JDK 15 起偏向锁默认关闭并逐步废弃，因为持锁时间短的场景其收益下降且升级撤销代价高。

## 资深视角

- 优化 synchronized 的思路：减小锁粒度（锁对象拆分）、缩短持锁时间（耗时操作移出同步块）、读写分离（读写锁 / StampedLock）、无锁（CAS 或不可变设计）。
- 观察锁竞争可从 `jstack` 的 BLOCKED 线程数、JFR 的 Java Monitor Enter 事件入手。
- 高频并发计数器用 LongAdder 替代 synchronized 或 AtomicLong，分段累加降低争用。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 轻量级锁如何工作？ | 线程在栈帧创建 Lock Record，用 CAS 把 Mark Word 替换为指向它的指针；失败则自旋，再失败膨胀为重量级锁。 |
| 偏向锁为什么被废弃？ | 现代应用并发场景多，撤销偏向锁需要暂停线程成本高，收益不再明显。 |
| synchronized 能保证可见性吗？ | 能；加锁前刷新工作内存，解锁前把修改刷回主内存，建立 happens-before。 |
