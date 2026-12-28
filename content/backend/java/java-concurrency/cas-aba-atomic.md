---
title: CAS、ABA、Atomic 家族
description: 能解释 CAS 的 ABA 问题与版本号方案，并说明 Atomic 类在高竞争下的自旋开销及 LongAdder 的分段思想。
---

# CAS、ABA、Atomic 家族

**一句话**：CAS 是「比较并交换」的无锁原子指令；存在 ABA 问题，可用版本号解决；高竞争下自旋开销大，LongAdder 用分段计数缓解。

## 核心要点

- CAS 三步：读取期望值 E → 若内存值仍为 E 则写入新值 N，否则失败重试；底层是 CPU 的 `cmpxchg` 指令，配合 `Unsafe` / VarHandle。
- ABA 问题：值从 A 变 B 又变回 A，CAS 无法感知；解决方法是加版本号或标记（`AtomicStampedReference`、`AtomicMarkableReference`）。
- `AtomicInteger`、`AtomicLong`、`AtomicReference`、`AtomicIntegerFieldUpdater` 等基于 CAS；高竞争下自旋失败重试消耗 CPU。
- `LongAdder` / `DoubleAdder`：base + 多个 Cell 分段累加，读时求和，写时分散竞争。

## 资深视角

- 用 CAS 实现无锁结构的难点是复杂度和正确性：需要考虑 ABA、内存回收（对象复用）和活锁。
- 高并发计数且读少写多时选 LongAdder；需要精确的即时值或比较更新时选 AtomicLong。
- CAS 只在值没有其他线程竞争时高效；竞争激烈时吞吐反而下降，需要评估是否改用锁。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| CAS 的缺点有哪些？ | ABA 问题、循环时间长开销大、只能保证一个共享变量原子性、高竞争下自旋浪费 CPU。 |
| AtomicStampedReference 怎么解决 ABA？ | 每次修改把版本号加一，CAS 同时校验引用值和版本号。 |
| LongAdder 为什么读不是强一致？ | 读需要 sum 所有 Cell，并发下无法得到某一时刻的精确快照；适合统计类场景。 |
