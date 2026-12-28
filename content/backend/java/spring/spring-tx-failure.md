---
title: Spring 事务与失效场景
description: 能列举自调用、非 public、异常被吞、传播行为与多数据源等事务失效原因，并给出可验证的修复方式。
---

# Spring 事务与失效场景

**一句话**：Spring 事务基于 AOP 代理与线程绑定连接；自调用、非 public 方法、异常被吞或被捕获后不重抛、传播行为配置错误、多数据源未指定事务管理器都会导致事务失效。

## 核心要点

- 常见失效场景：同类内部自调用绕过代理；方法非 public（JDK 代理要求接口方法）；异常被 catch 未重抛；抛出受检异常但未配置 rollbackFor；数据库引擎不支持事务（MyISAM）；多数据源未指定事务管理器。
- 默认只对 RuntimeException 和 Error 回滚；受检异常需要 `@Transactional(rollbackFor = Exception.class)`。
- 传播行为：REQUIRED（默认，加入已有事务）、REQUIRES_NEW（挂起外层新建事务）、NESTED（嵌套事务/保存点）、SUPPORTS、NOT_SUPPORTED、MANDATORY、NEVER。
- 事务与线程绑定，异步或新线程中的操作不在同一事务；事务方法内调用远程服务或 MQ 无法保证一起回滚。

## 进阶视角

- 事务里做远程调用、发消息、Redis 操作是常见事故源：数据库回滚了但消息已发、缓存已写；用事务提交后回调（`TransactionSynchronizationManager.registerSynchronization`）或本地消息表解决。
- 事务方法要短小，长事务锁定行、占连接，按需拆分并注意传播行为。
- 线上出现「数据不一致」先确认事务是否真的开启：日志或断点确认代理是否生效、异常是否被吞。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| REQUIRED 和 REQUIRES_NEW 区别？ | REQUIRED 外层有事务则加入（同一事务，内层回滚导致整体回滚）；REQUIRES_NEW 挂起外层开启独立事务，内层提交不受外层回滚影响。 |
| 为什么 catch 了异常事务不回滚？ | Spring 通过代理捕获异常判断是否回滚，异常被业务代码吞掉后代理看不到；需重抛或 `TransactionAspectSupport.currentTransactionStatus().setRollbackOnly()`。 |
| 内层事务回滚会影响外层吗？ | REQUIRED 下内外共用一个事务，内层标记回滚后外层提交会抛 UnexpectedRollbackException；NESTED 可独立回滚不影响外层。 |
