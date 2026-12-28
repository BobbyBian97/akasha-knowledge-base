---
title: Future / Callable / FutureTask
description: 能讲清 FutureTask 的状态机与 get 阻塞行为，并说明为何生产代码更推荐 CompletableFuture 或带超时的任务提交。
---

# Future / Callable / FutureTask

**一句话**：Callable 有返回值可抛异常，Future 代表异步结果，FutureTask 是二者的 RunnableFuture 实现，内部维护任务状态机。

## 核心要点

- `Callable<V>`：`call()` 返回 V、可抛异常；`Runnable` 无返回值。
- `FutureTask` 实现 Runnable 和 Future，状态从 NEW → COMPLETING / NORMAL / EXCEPTIONAL / CANCELLED / INTERRUPTED 等，保证 call 只执行一次。
- `Future.get()` 阻塞直到完成；`cancel(true)` 尝试中断执行线程；`isDone()`、`isCancelled()` 查询状态。
- 线程池 `submit` 返回 Future，`execute` 无返回值；未捕获异常的 Future 任务默认不会打印堆栈，需要 `get()` 或包装捕获。

## 进阶视角

- 生产代码处理异步结果要有超时（`get(timeout, unit)`）和异常处理，否则调用线程可能永久阻塞、失败任务被静默吞掉。
- `Future.cancel(true)` 不保证中断一定生效：任务必须响应中断（检查 interrupt 或使用可中断阻塞调用）。
- 多个任务组合用 `CompletableFuture` 更顺手；只需要「提交并稍后取结果」时 Future 足够。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| FutureTask 的状态机怎么保证线程安全？ | 使用 CAS 更新 state，run 前 CAS 从 NEW 到 RUNNER 确认只执行一次，结果通过 CAS 发布。 |
| 为什么 submit 里的异常 get 才能看到？ | 异常被 FutureTask 捕获存储在 outcome 中，直到 get 时以 ExecutionException 抛出，否则会被吞掉。 |
| cancel(true) 后任务一定停止吗？ | 不一定；取决于任务是否检查中断并退出，线程池中任务可能还在运行。 |
