---
title: volatile 与 DCL 单例
description: 能讲清 volatile 的可见性、禁止重排序语义与 DCL 必须加 volatile 的原因，并说明它不保证原子性的边界。
---

# volatile 与 DCL 单例

**一句话**：volatile 保证可见性并禁止重排序；DCL 单例必须用 volatile 修饰实例，防止拿到构造未完成的对象。

## 核心要点

- volatile 写：将值刷到主内存并使其他线程缓存失效；volatile 读：从主内存读取。
- 禁止重排序：volatile 写之前的操作不能重排到写之后，volatile 读之后的操作不能重排到读之前（插入内存屏障）。
- DCL 写法：双重检查 + `private static volatile Singleton instance;`；第二次检查后 `new`。
- volatile 不保证复合操作原子性：`volatile int i; i++` 仍然不安全。

## 进阶视角

- 去掉 volatile 的 DCL 在 JMM 下可能因「对象分配 → 构造 → 引用赋值」重排序，让另一个线程看到非 null 但未初始化的对象；这是面试常考的根因。
- 更简单的单例替代：静态内部类（类加载保证线程安全且延迟加载）或枚举单例（防反射、防反序列化破坏）。
- volatile 也常用于状态标志位（如 `volatile boolean running`）和双重检查缓存。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| volatile 和 synchronized 区别？ | volatile 轻量、只保证可见性与有序性、不阻塞；synchronized 保证原子性 + 可见性 + 有序性，会阻塞。 |
| 为什么静态内部类单例是线程安全的？ | 类初始化由 JVM 加锁保证只执行一次，final 静态字段安全发布。 |
| volatile 能代替锁吗？ | 不能；仅适用于单变量读写和状态标记，涉及复合状态或多个变量仍需锁或 CAS。 |
