---
title: OOM 类型与排查
description: 能针对堆溢出、Metaspace、直接内存、GC overhead 与线程栈溢出给出不同的复现与排查路径，并用 MAT 定位根因。
---

# OOM 类型与排查

**一句话**：OOM 分为堆溢出、元空间溢出、直接内存溢出、GC overhead 超限、无法创建线程、栈溢出等，不同类型排查路径不同，关键先看异常信息与 GC 日志。

## 核心要点

- `Java heap space`：对象过多或泄漏、大对象/大数组；排查转储（`-XX:+HeapDumpOnOutOfMemoryError`）+ MAT 看支配树与最大对象。
- `Metaspace`：类加载过多（动态代理、Groovy、反射生成类、热部署泄漏）；看 `jstat -gc` 的 MC/MU 或 `-Xlog:class+load`。
- `Direct buffer memory`：NIO / Netty 堆外内存未释放；检查 `MaxDirectMemorySize` 与 Netty 泄漏检测。
- `GC overhead limit exceeded`：GC 占用大量时间却回收很少内存；引发原因仍是堆内存不足或泄漏。
- `unable to create native thread`：线程数或内存超限（每个线程栈默认 1MB，`-Xss` 调整）；检查线程泄漏。

## 资深视角

- 预置排查能力：开启 `-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=...`，容器内挂载持久化卷，避免现场丢失。
- 堆转储要对比分析：MAT 看 Leak Suspects、Histogram 对比、GC Root 引用链；线上大堆 dump 会 STW，要考虑流量摘除。
- 应急止血（重启/扩容/限流降级）与根因治理（代码修复、参数、容量）分开做。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 堆溢出和内存泄漏的区别？ | 泄漏是对象不再使用却仍被引用导致无法回收；溢出是内存需求超过分配上限，泄漏最终会导致溢出。 |
| 元空间溢出怎么解决？ | 定位动态类生成来源（代理、脚本、类加载器泄漏）并修复；临时可调大 `MaxMetaspaceSize`，但要查根因。 |
| `jmap -dump` 和 `jcmd GC.heap_dump` 区别？ | 都是导出堆转储；`jcmd` 是推荐工具；dump 会 STW，生产需评估影响。 |
