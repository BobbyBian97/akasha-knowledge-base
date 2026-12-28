---
title: JVM 运行时内存区域
description: 能区分堆、方法区、虚拟机栈、本地方法栈、程序计数器与直接内存的归属和溢出表现，并能定位 OOM 发生在哪块区域。
---

# JVM 运行时内存区域

**一句话**：JVM 运行时数据区分为线程共享的堆、方法区（元空间）和线程私有的虚拟机栈、本地方法栈、程序计数器，另有直接内存；不同区域溢出对应不同的 OOM 信息。

## 核心要点

- 堆：对象实例与数组分配区域，GC 主战场；分新生代（Eden + Survivor）和老年代（G1 分区管理）。
- 方法区：JDK8 起由元空间（Metaspace）实现，使用本地内存，存放类元信息、运行时常量池；不再有 PermGen。
- 虚拟机栈：每个方法对应一个栈帧（局部变量表、操作数栈、动态链接、方法返回地址）；栈深度超限抛 `StackOverflowError`。
- 程序计数器：线程私有，记录当前字节码指令地址；本地方法栈服务 native 方法（HotSpot 中与虚拟机栈合并）。
- 直接内存：`DirectByteBuffer`、NIO 使用的堆外内存，受 `MaxDirectMemorySize` 限制。

## 资深视角

- OOM 排查先看异常信息定位区域：`Java heap space` → 堆；`Metaspace` → 元空间/类加载；`Direct buffer memory` → 堆外内存泄漏；`unable to create native thread` → 线程数过多。
- 容器环境要关注 JVM 是否感知 cgroup 内存与 CPU 限制（`UseContainerSupport`、`MaxRAMPercentage`），否则会被宿主内存误导。
- 栈溢出常见于无限递归或序列化深度过大；与堆 OOM 的处理方式完全不同。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| JDK8 为什么用元空间替代永久代？ | 永久代大小难调、Full GC 频繁、容易 PermGen OOM；元空间使用本地内存并按类加载器回收。 |
| 堆和栈的区别？ | 堆线程共享、存对象、GC 管理；栈线程私有、存栈帧与局部变量、随方法调用自动释放。 |
| 直接内存泄漏怎么排查？ | 通过 NMT（Native Memory Tracking）或 `jcmd VM.native_memory` 查看；常见于 Netty DirectByteBuffer 或 NIO 未释放。 |
