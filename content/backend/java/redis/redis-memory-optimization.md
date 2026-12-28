---
title: Redis 内存优化与容量规划
description: 能通过对象编码、过期策略、内存碎片与容量估算制定优化方案，并正确设置 maxmemory 与淘汰策略。
---

# Redis 内存优化与容量规划

**一句话**：Redis 内存优化围绕编码选择、过期与淘汰策略、大 key 治理、碎片整理与容量规划展开；`maxmemory` 必须设置并与淘汰策略、监控配套。

## 核心要点

- 配置 `maxmemory` 与 `maxmemory-policy`（缓存用 allkeys-lru/lfu）；监控 `INFO memory` 的 used_memory、used_memory_rss、mem_fragmentation_ratio、mem_fragmentation_bytes。
- 编码优化：使用紧凑编码（小 hash/listpack）、减少 key 数量与长度、合并字段、必要时压缩 value（注意 CPU 权衡）。
- 内存碎片：`activedefrag` 主动碎片整理（7.0+ 支持 `jemalloc` 碎片整理），或重启/迁移；关注 RSS 与 used 差异。
- 容量规划：按业务 key 数量 × 平均大小 × 开销系数 + 副本与缓冲区，预留充足余量（复制缓冲区、客户端缓冲区、AOF 缓冲区）。

## 资深视角

- 内存泄漏排查：`INFO keyspace`、`MEMORY DOCTOR`、`--bigkeys` 扫描、客户端输出缓冲区是否异常（慢消费者导致 outbuf 堆积）。
- 过期 key 不释放：确认过期策略有效、检查大 key、检查是否没有设置 TTL；用 `SCAN` 抽样并 `TTL` / `MEMORY USAGE` 检查。
- 单实例内存不宜过大（如 10GB 以内），便于主从同步与故障恢复；采用 Cluster 横向扩展。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| mem_fragmentation_ratio 高怎么办？ | 一般 1~1.5 正常；过高说明碎片多，可开启 activedefrag 或重启迁移；过低说明使用了 swap（影响性能）。 |
| 如何发现大 key？ | `redis-cli --bigkeys`、`MEMORY USAGE key`、rdb 离线分析（rdbtools）；生产中避免 `KEYS` 与全量遍历阻塞。 |
| maxmemory 设多少合适？ | 留出系统、客户端缓冲区、复制缓冲区与持久化开销，通常为实例内存的 60%–75%，并结合碎片率调整。 |
