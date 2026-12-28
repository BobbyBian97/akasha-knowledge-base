---
title: AOP 失效场景与自调用
description: 能从代理对象与目标对象的关系解释自调用、私有方法和 final 方法为什么绕过增强，并给出拆类或编程式替代方案。
---

# AOP 失效场景与自调用

**一句话**：Spring 的 AOP 增强依赖代理对象；同一个类内部 `this.method()` 调用的是原始对象，绕过了代理，因此 `@Transactional`、`@Cacheable`、`@Async` 等自调用会失效。

## 核心要点

- 调用链：外部调用经过代理（增强）→ 目标方法；自调用发生在目标对象内部，直接调用本类方法，不再经过代理。
- 相关失效场景还包括：private / final 方法、static 方法、final 类、对象不是 Spring Bean。
- 解决方案：拆到另一个 Bean（依赖注入调用）；注入自身代理（`@Lazy` 自注入或 `AopContext.currentProxy()` 开启 `exposeProxy=true`）；改用 `TransactionTemplate`、`CacheManager`、显式异步执行器等编程式 API。
- 自调用在同类内部是同步调用，即使方法上有 `@Async` 也不会异步。

## 进阶视角

- 面试常问：为什么加了 `@Transactional` 不回滚？答出代理模型与自调用本质，再给拆分或编程式方案。
- 代码评审时看到同类方法互调且带注解，要标记为风险；最好在设计上把需要增强的能力放到独立服务 Bean。
- `AopContext.currentProxy()` 方案会引入对 Spring AOP 的硬依赖，不如拆类或编程式模板清晰。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么 `this` 调用不走代理？ | 代理对象持有目标对象，外部调用打到代理；目标对象内部 `this` 指向自身，不经过代理的任何逻辑。 |
| 拆类为什么能解决？ | 拆类后通过 Spring 注入的另一个 Bean 引用调用，拿到的是代理对象，增强生效。 |
| 编程式事务怎么写？ | 注入 `TransactionTemplate`，在 `execute` 回调中执行并返回结果；异常抛出即触发回滚。 |
