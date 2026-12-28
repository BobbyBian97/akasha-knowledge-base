---
title: AOP 原理与代理
description: 能讲清 JDK 动态代理与 CGLIB 的差异和选择条件，并能解释切点表达式与代理链的执行顺序。
---

# AOP 原理与代理

**一句话**：Spring AOP 基于动态代理：有接口默认用 JDK Proxy，无接口或用 CGLIB（Spring Boot 2.x 默认 proxyTargetClass=true 用 CGLIB）；代理在 Bean 初始化后置处理时生成。

## 核心要点

- JDK 动态代理：基于 InvocationHandler + 接口，只能代理接口方法；CGLIB：继承目标类生成子类，不能代理 final 类/final/private/static 方法。
- 核心概念：切面（Aspect）、切点（Pointcut 表达式）、通知（Advice：Before/After/Around/AfterReturning/AfterThrowing）、连接点、织入。
- 执行顺序：Around 前 → Before → 目标方法 → AfterReturning / AfterThrowing → Around 后；多切面按 `@Order` 排序。
- Spring AOP 是运行期织入（代理对象）；AspectJ 支持编译期/类加载期织入，功能更全但配置成本高。

## 资深视角

- 通过代理实现增强的方法，在外部调用时才会生效；类内部 `this.method()` 调用绕过代理，增强失效。
- 排查 AOP 不生效先确认：类是否为 spring 管理的 Bean、目标类是否 final、方法是否 public、是否自调用。
- 过度使用 AOP 会隐藏调用链，排障困难；在日志、监控、事务、权限等横切关注点适度使用，并给代理类命名为可辨识。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| JDK 代理和 CGLIB 怎么选？ | 目标类有接口可用 JDK，无接口用 CGLIB；CGLIB 不能代理 final 类和方法；Spring Boot 2.x 默认 CGLIB 避免类型转换问题。 |
| 多个切面的执行顺序？ | 可通过 `@Order` 或实现 Ordered 指定，数值越小优先级越高；同一切面内 Around 包住其他通知。 |
| Spring AOP 和 AspectJ 的区别？ | Spring AOP 运行期代理、只支持方法执行连接点；AspectJ 编译期/类加载期织入、支持构造器和字段级连接点。 |
