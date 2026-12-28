---
title: 线程状态 & wait/sleep
description: 能准确区分六种线程状态与 wait / sleep / park 的锁释放语义，并能解释为什么 wait 必须在同步块中调用。
---

# 线程状态 & wait/sleep

**一句话**：Java 线程有 NEW、RUNNABLE、BLOCKED、WAITING、TIMED_WAITING、TERMINATED 六种状态；`wait` 释放锁，`sleep` 不释放锁。

## 核心要点

- `wait()` 必须在 synchronized 块中调用，调用后释放对象监视器并进入 WAITING，被 `notify` / `notifyAll` 唤醒后重新竞争锁。
- `sleep()` 让当前线程休眠但**不释放锁**；`park()` / `unpark()` 是 LockSupport 的底层机制，不依赖监视器。
- BLOCKED 是等待进入 synchronized；WAITING 是调用 wait/join/park 后无限等待；TIMED_WAITING 是带超时的等待。
- 正确的等待条件要放在 `while (!condition) wait();` 循环里，防止虚假唤醒。

## 资深视角

- 排障时 `jstack` 的线程状态能直接指向问题：大量 BLOCKED 说明锁竞争或死锁；大量 WAITING 在某个队列上可能是线程池或生产消费失衡。
- 不要在持有锁时调用 sleep 或执行耗时 IO；会把所有等锁线程一起拖住。
- `Thread.interrupt` 唤醒等相关细节：wait/sleep 抛 InterruptedException 会清除中断标志，捕获后要恢复或返回。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| wait 和 sleep 的核心区别？ | wait 是 Object 方法、释放锁、需在同步块内；sleep 是 Thread 静态方法、不释放锁、可随时调用。 |
| 为什么 wait 要用 while 而不是 if？ | 防止虚假唤醒，以及被唤醒后条件又被其他线程改回去。 |
| BLOCKED 和 WAITING 的区别？ | BLOCKED 在等监视器锁；WAITING 在等唤醒条件（wait/join/park），不竞争锁。 |
