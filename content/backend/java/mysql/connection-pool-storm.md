---
title: 数据库连接池与连接风暴
description: 能按数据库连接上限与业务并发配置连接池，并分析慢查询、连接泄漏与重启引发的连接风暴。
---

# 数据库连接池与连接风暴

**一句话**：连接池（HikariCP/Druid）需按数据库最大连接数与业务并发配置；慢查询、连接泄漏或服务重启会导致连接被占满或瞬间击穿，引发连接风暴与雪崩。

## 核心要点

- 核心参数：最小空闲连接、最大连接数（maximumPoolSize）、连接超时（connectionTimeout）、空闲超时、最大生命周期（maxLifetime 小于数据库 wait_timeout）、泄漏检测（leakDetectionThreshold）。
- 连接池大小不是越大越好：数据库连接是昂贵资源，每连接有内存与线程开销；公式参考 `连接数 = (核心数 * 2) + 有效磁盘数`（经验值），需压测验证。
- 连接泄漏：未关闭 Connection/ResultSet/Statement（尤其异常分支）、手动获取连接未归还；用 try-with-resources 或框架管理。
- 连接风暴：服务重启后瞬间创建大量连接、慢 SQL 占满连接导致后续请求超时重试放大、数据库主从切换引发重连。

## 进阶视角

- HikariCP 默认 maximumPoolSize=10，production 要结合业务并发与数据库连接上限调整；Druid 要关注监控与 SQL 防火墙配置。
- 把 `connectionTimeout` 设置得比下游超时略短，早失败快降级；监控活跃连接数、等待线程数、超时次数。
- 数据库侧设置 `max_connections`、`wait_timeout`，应用池的 `maxLifetime` 小于服务端空闲超时避免使用已被关闭的连接。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 连接池是不是越大吞吐越高？ | 不是，超过数据库处理能力后反而增加上下文切换、锁竞争和数据库压力；一般几十个连接足够。 |
| 如何排查连接泄漏？ | 开启 leakDetectionThreshold 打印泄漏堆栈，观察活跃连接持续不降；检查未关闭的 Statement/ResultSet 与异常分支。 |
| 服务重启后连接风暴怎么缓解？ | 限流启动、连接池预热限速、重试退避、数据库连接上限预留与熔断。 |
