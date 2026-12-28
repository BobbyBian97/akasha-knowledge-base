---
title: JVM 参数与调优原则
description: 能给出容器环境下的堆、元空间、GC 与 OOM 相关参数基线，并强调以监控数据驱动调优而非照搬参数模板。
---

# JVM 参数与调优原则

**一句话**：JVM 参数调优的原则是明确目标（延迟/吞吐/内存）、以监控数据驱动、先查代码与泄漏，再调堆与 GC；容器环境必须让 JVM 感知容器限制。

## 核心要点

- 堆参数：`-Xms` / `-Xmx` 建议设为相同避免动态扩缩抖动；`-Xmn` / `-XX:NewRatio` 控制新生代；`-Xss` 线程栈大小。
- 元空间：`-XX:MetaspaceSize`、`-XX:MaxMetaspaceSize` 防止无限增长（默认无上限，使用本地内存）。
- 容器感知：`-XX:+UseContainerSupport`（默认开启）、`-XX:MaxRAMPercentage=70.0` ~ 75；避免堆外内存与堆叠加超容器限制被 OOMKilled。
- 排查必备：`-XX:+HeapDumpOnOutOfMemoryError`、`-XX:HeapDumpPath`、`-Xlog:gc*`（JDK9+）或 `-XX:+PrintGCDetails`（JDK8），`-XX:ErrorFile`。
- GC 选择：吞吐优先 ParallelGC（JDK8 默认）；低延迟 G1（JDK9+ 默认）；超大堆低延迟 ZGC。

## 资深视角

- 参数调优前先问三个问题：瓶颈是 GC 还是业务代码？停顿指标是什么？内存是否泄漏？参数只能优化 GC 行为，解决不了对象泄漏。
- 容器里 `-Xmx` 按容器内存而非宿主机设置；留足 Metaspace、线程栈、直接内存空间（经验上堆占 60–75%）。
- 以灰度/压测验证参数效果，观察 GC 日志的停顿分布与吞吐，防止「调大堆反而让 Full GC 停顿更长」。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| Xms 和 Xmx 为什么设一样？ | 避免运行期堆反复扩容缩容带来的性能抖动和系统调用开销，也便于容量规划。 |
| 容器里 OOMKilled 但 JVM 没 OOM？ | 堆外内存、元空间、线程栈、DirectBuffer 或 JVM 没感知 cgroup 限制导致总内存超限，需设置容器感知参数并排查堆外使用。 |
| G1 需要设置 -Xmn 吗？ | 一般不设；G1 自适应控制年轻代大小来满足 `MaxGCPauseMillis`，强行设置会破坏自适应性。 |
