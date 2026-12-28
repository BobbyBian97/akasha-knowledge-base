---
title: 过期删除、内存淘汰、大 key / 热 key
description: 能解释惰性删除与定期删除机制，并能制定大 key 拆分、热 key 本地化与内存上限策略。
---

# 过期删除、内存淘汰、大 key / 热 key

**一句话**：Redis 过期删除采用「惰性删除 + 定期删除」；内存达到 maxmemory 时按淘汰策略（如 allkeys-lru、volatile-ttl）淘汰；大 key 与热 key 分别带来阻塞和单节点压力问题。

## 核心要点

- 过期删除：访问 key 时检查是否过期（惰性）；后台定期随机抽样删除过期 key（定期），因此过期的 key 可能短时间仍占内存（`INFO memory` 可看）。
- 淘汰策略：noeviction（默认，写满报错）、allkeys-lru / lfu / random、volatile-lru / lfu / random / ttl；LFU 更适合有明确冷热差异的场景。
- 大 key：单个 String 过大、Hash/List/Set/ZSet 元素过多，导致删除阻塞、网络拥塞、集群倾斜、持久化与迁移慢。
- 热 key：某个 key 请求量极高，打满单个分片/节点 CPU 或网络带宽。

## 资深视角

- 大 key 治理：拆分（如 Hash 按字段哈希分桶）、`UNLINK` 异步删除、用 `MEMORY USAGE` / `redis-rdb-tools` / `--bigkeys` 巡检；避免 `DEL` 大 key 阻塞主线程。
- 热 key 治理：本地缓存缓存热 key、读写分离、key 加随机后缀分片、限流；用 `--hotkeys`（需 LFU）或代理层采样监控发现。
- 淘汰策略选择要匹配业务：缓存推荐 allkeys-lru/lfu；会话或不可丢失数据不要使用会被淘汰的策略。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么定期删除不扫描所有 key？ | 全量扫描会阻塞主线程，因此采用随机抽样、限定时间与抽样数量，配合惰性删除兜底。 |
| LRU 和 LFU 区别？ | LRU 淘汰最久未访问的 key；LFU 淘汰访问频率最低的 key，适合存在明显热冷且访问分布偏斜的场景。 |
| 缓存已经设置过期时间，为什么内存没降？ | 可能过期 key 未被访问也未抽到、大 key 未释放、内存碎片（`mem_fragmentation_ratio`）、AOF/RDB 缓冲区占用。 |
