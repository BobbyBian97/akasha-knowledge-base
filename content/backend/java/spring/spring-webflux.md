---
title: Spring WebFlux 与响应式选型
description: 能解释 Reactor 背压模型与阻塞调用的坑，并能判断业务是否真的适合从 MVC 切换到 WebFlux。
---

# Spring WebFlux 与响应式选型

**一句话**：Spring WebFlux 基于 Reactor（Mono/Flux）和 Netty 实现响应式非阻塞 IO，适合高并发、IO 密集、流式场景；阻塞调用会摧毁事件循环，选型需谨慎。

## 核心要点

- 编程模型：注解式（`@RestController` 返回 Mono/Flux）与函数式路由（RouterFunction + HandlerFunction）；`WebClient` 是响应式 HTTP 客户端。
- 优点：少量线程处理大量连接，天然支持背压（`request(n)` 控制消费速率）、流式响应（SSE）。
- 缺点：调试与堆栈追踪难、生态中阻塞驱动需桥接（`Mono.fromCallable().subscribeOn(Schedulers.boundedElastic())`）、与阻塞式 Spring Security/事务/JDBC 不兼容需用 R2DBC 等。
- 不要在事件循环线程（Netty event loop）中执行阻塞操作：会卡住所有请求；必要时隔离到 boundedElastic 调度器。

## 进阶视角

- 绝大多数业务（CRUD + 常规 RPC）用 MVC + 虚拟线程或合理线程池已经足够；WebFlux 的收益集中在网关、流式推送、代理转发、大量慢客户端连接场景。
- Spring Cloud Gateway 基于 WebFlux，编写过滤器时避免阻塞调用是常见坑。
- 选型评估团队熟悉度、可观测性（Context 传播到 MDC）、测试成本与上下游生态。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| Mono 和 Flux 区别？ | Mono 表示 0 或 1 个元素，Flux 表示 0..N 个元素；二者都是惰性的发布者。 |
| 响应式编程的背压是什么？ | 消费者通过 `request(n)` 告诉生产者需要多少数据，生产者按需发射，避免被压垮（如慢消费者）。 |
| WebFlux 里怎么用 MySQL？ | 阻塞 JDBC 需在 boundedElastic 线程池执行，或改用响应式驱动 R2DBC；不能在事件循环线程直接阻塞。 |
