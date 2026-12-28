---
title: 垃圾收集器：CMS 与 G1
description: 能对比 CMS 与 G1 的内存布局、停顿目标和失败退化场景，并能根据业务延迟与吞吐目标选择收集器。
---

# 垃圾收集器：CMS 与 G1

**一句话**：CMS 以最低停顿回收老年代，用标记-清除导致碎片和并发失败；G1 把堆分成 Region 分区、按收益优先回收，目标是可预测停顿，是 JDK9+ 默认收集器。

## 核心要点

- CMS：初始标记（STW）→ 并发标记 → 重新标记（STW）→ 并发清除；可与用户线程并发，但产生浮动垃圾，空间不足触发 Concurrent Mode Failure，退化为 Serial Old 全程 STW。
- G1：堆划分成等大 Region（1–32MB），逻辑分代、物理不分代；Remembered Set 记录跨 Region 引用；优先回收垃圾最多的 Region（Garbage First）。
- G1 流程：Young GC、并发标记（初始标记/并发标记/最终标记/筛选回收），通过 `-XX:MaxGCPauseMillis` 设停顿目标自适应调整年轻代大小。
- 大对象 Humongous Region（> Region 一半）单独处理，可能触发 Full GC。

## 资深视角

- 选型：大堆（>4GB）、要求可控停顿选 G1 或 ZGC；小堆且吞吐优先可选 ParallelGC。CMS 在 JDK9 废弃、JDK14 移除。
- G1 调优关注 `MaxGCPauseMillis`、Region 大小、Humongous 对象和 Mixed GC 频率；dump 时注意 G1 的 Region 视图与「Humongous」类。
- 不要盲调参数：先用 GC 日志和 JFR 看停顿分布、回收效率（Eden/Survivor 使用率变化）。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| CMS 的缺点有哪些？ | 标记-清除产生碎片、并发失败退化为 STW、占用 CPU、浮动垃圾；JDK14 已移除。 |
| G1 为什么叫 Garbage First？ | 优先回收垃圾占比最高的 Region，用有限时间获得最大回收收益，以达成停顿目标。 |
| G1 的 Remembered Set 作用？ | 记录老年代 Region 对新生代 Region 的引用，避免年轻代 GC 扫描整个老年代。 |
