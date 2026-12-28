---
title: 类加载器隔离与 SPI
description: 能设计和排查多版本依赖共存的类加载隔离方案，并说清线程上下文类加载器在 SPI 中的角色。
---

# 类加载器隔离与 SPI

**一句话**：多版本依赖共存或插件化需要在类加载器层面做隔离；SPI 用线程上下文类加载器（TCCL）打破双亲委派，让核心接口能找到外部实现。

## 核心要点

- 隔离方案：每个模块/插件一个自定义类加载器，重写 `loadClass` 先自行加载（破坏双亲委派），并限制可委派给父加载器的包（白名单）。
- 线程上下文类加载器：父加载器通过 `Thread.currentThread().getContextClassLoader()` 加载子加载器路径下的实现类（JDBC、SLF4J、JNDI）。
- 类卸载条件：类加载器及其加载的类、实例都无强引用时可被 GC 卸载；Web 热部署泄漏常因线程/ThreadLocal/静态变量持有类加载器。
- 常见框架：Tomcat WebAppClassLoader、OSGi、Spring Boot DevTools 重启类加载器、Flume/插件式框架。

## 进阶视角

- 排查「同一个类两个版本」问题：看类加载器名称（`-verbose:class`、`-Xlog:class+load`），确认是否被不同加载器加载导致 `ClassCastException`。
- 隔离不是万能：共享包（JDK、日志门面、公共 API）要委派给同一上层加载器，否则接口类型不一致。
- 热部署泄漏排查：MAT 里找 `WebappClassLoader` 被谁引用（线程、静态缓存、JDBC Driver、shutdown hook）导致无法卸载。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| SPI 为什么会导致双亲委派失效？ | 接口在核心类库由 Bootstrap 加载，实现类在应用类路径；父加载器无法看到子加载器路径，只能通过 TCCL 反向加载。 |
| 怎么自定义类加载器？ | 继承 ClassLoader 重写 `findClass`（遵循双亲委派）或 `loadClass`（破坏双亲委派），最后 defineClass 定义类。 |
| 类加载隔离的代价？ | 类型不能直接互转（需共享接口或用父加载器加载公共 API）、内存开销大、类卸载与泄漏需谨慎管理。 |
