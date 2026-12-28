---
title: 零拷贝与 Netty 线程模型
description: 能区分 mmap、sendfile 等零拷贝路径，并能解释 Netty 的 Reactor 线程模型与 EventLoop 职责。
---

# 零拷贝与 Netty 线程模型

**一句话**：零拷贝减少数据在内核态与用户态之间的复制与上下文切换（mmap、sendfile、splice、DirectByteBuffer），Netty 线程模型基于 Reactor：一个或多个 EventLoop 线程处理多个 Channel 的 IO 事件，业务处理可下沉到业务线程池。

## 核心要点

- 传统 read + write：磁盘/网卡 → 内核缓冲 → 用户缓冲 → 内核 socket 缓冲 → 网卡，涉及 4 次拷贝与多次上下文切换。
- mmap + write：用户空间与内核缓冲映射共享减少一次拷贝；sendfile：内核直接从文件缓冲发往 socket 缓冲减少 2 次拷贝与上下文切换，配合 SG-DMA 可进一步零拷贝。
- Netty Reactor 模型：Boss EventLoop（接收连接）→ Worker EventLoop（读写事件）；一个 Channel 绑定一个 EventLoop 线程串行处理事件（避免锁），一个 EventLoop 管理多个 Channel。
- Netty 使用堆外 DirectByteBuffer 和内存池（PooledByteBufAllocator）减少拷贝与 GC；支持 Epoll/NIO 传输、ByteBuf 引用计数。

## 进阶视角

- 零拷贝是框架级优化（静态文件、消息转发），业务收益取决于数据路径；使用零拷贝要评估数据是否需要用户态处理。
- Netty 中避免在 EventLoop 线程执行业务耗时/阻塞逻辑：会阻塞该线程上的所有 Channel；通过 `pipeline().addLast(eventExecutorGroup, handler)` 或任务线程池异步处理。
- 堆外内存要关注释放与泄漏检测（`-Dio.netty.leakDetection.level=paranoid` 仅测试环境），DirectBuffer 受 MaxDirectMemorySize 限制。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 零拷贝有哪些实现方式？ | mmap、sendfile、splice、sendfile + DMA gather；Java NIO 的 transferTo / FileChannel 映射，Netty 的 CompositeByteBuf 与 DirectBuffer。 |
| Netty 为什么高性能？ | 基于 epoll 的多路复用、Reactor 线程模型无锁串行化、内存池与堆外内存、零拷贝、Pipeline 责任链与编解码优化。 |
| EventLoop 线程能处理耗时业务吗？ | 不能，会阻塞该 EventLoop 上其他 Channel；耗时/阻塞逻辑应提交到业务线程池。 |
