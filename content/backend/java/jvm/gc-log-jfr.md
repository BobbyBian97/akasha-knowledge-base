---
title: GC 日志解读与 JFR 诊断
description: 能读懂 GC 日志中的停顿与频率指标，并用 jstat、JFR 定位 GC 瓶颈与分配热点。
---

# GC 日志解读与 JFR 诊断

**一句话**：GC 日志记录每次收集的类型、前后使用量、停顿时间与原因；JFR（JDK Flight Recorder）以低开销持续采样 JVM 事件，用于定位 GC、分配、锁、IO 等性能问题。

## 核心要点

- JDK9+ 统一日志：`-Xlog:gc*:file=gc.log:time,uptime,level,tags`；JDK8：`-XX:+PrintGCDetails -XX:+PrintGCDateStamps -Xloggc:gc.log`。
- 读 GC 日志看：Young GC 频率与耗时、晋升失败与 Full GC 的频率/耗时/原因、每次停顿（STW）对 RT 的影响。
- 常见工具：GCViewer、GCeasy 分析日志；`jstat -gcutil <pid> 1000` 实时观察各区使用率和 GC 计数。
- JFR：启动参数 `-XX:StartFlightRecording=...` 或 `jcmd <pid> JFR.start`，在 JMC 中查看；事件包含 GC、分配、线程、锁、方法采样。

## 进阶视角

- 判断是否 GC 导致业务抖动：将 GC 停顿时间与接口 p99/p999 曲线对齐；若停顿尖峰对应 RT 尖峰，才是 GC 问题。
- 长期开启低开销 JFR（profile 配置）可保留「飞行记录仪」用于事后排查突发问题；生产环境注意磁盘空间与轮转。
- 分配热点用 JFR 的 Object Allocation Sample 或 Async-Profiler 查看，比单看 GC 日志更精确。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 怎么看一次 Young GC 是否正常？ | 看频率（每秒次数）、停顿毫秒数、Eden 回收比例、存活对象晋升量；持续高频或停顿飙升需要分析。 |
| JFR 会影响性能吗？ | 默认配置开销低（通常 <1%–2%），但仍应压测确认；可调节采样率与事件集。 |
| GC 日志和 jstat 哪个更准？ | 都来自 JVM 统计；GC 日志包含每次收集的详细原因和阶段耗时，jstat 适合实时、轻量地观察趋势。 |
