---
title: ThreadLocal
description: 能讲清 ThreadLocalMap 的弱引用键与内存泄漏成因，并能说明线程池场景下 remove 与上下文传递的正确做法。
---

# ThreadLocal

**一句话**：ThreadLocal 为每个线程提供独立副本，底层是 Thread 持有的 ThreadLocalMap；Entry 的 key 是弱引用，不当使用会内存泄漏。

## 核心要点

- 每个 Thread 有 `threadLocals`（ThreadLocalMap）；ThreadLocal 实例作为 key，Entry 中 key 为弱引用，value 为强引用。
- 内存泄漏：线程长期存活（线程池）时，key 被 GC 回收后 Entry 变成 key 为 null 的脏 Entry，value 无法回收；`get/set` 会顺带清理部分脏 Entry，但不应依赖。
- 规范用法：在 `finally` 中调用 `remove()`；线程池中尤其重要。
- 子线程继承：`InheritableThreadLocal` 只在创建线程时复制，线程池场景无效；需要 `TransmittableThreadLocal`（阿里 TTL）或显式上下文传递。

## 进阶视角

- ThreadLocal 常用于用户上下文、traceId、事务连接、SimpleDateFormat 等；更现代的替代是显式参数传递或框架的上下文传播。
- 泄漏排查：MAT 中看到大量 `ThreadLocalMap$Entry` 关联的 Thread 持有链，且对象是老年代大对象，基本可确认。
- Web 容器线程复用场景，请求结束时必须清理，否则下一个请求可能读到上一个请求的用户数据，造成越权。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么 key 用弱引用？ | 让 ThreadLocal 实例本身可以被回收，减少内存占用；但 value 仍需 remove 才能回收。 |
| 线程池里 ThreadLocal 有什么问题？ | 线程复用导致数据残留、泄漏或串数据；必须在任务结束时 remove。 |
| InheritableThreadLocal 为什么在线程池不生效？ | 子线程在创建时复制父线程值，线程池线程早已创建且被复用，不会重新复制。 |
