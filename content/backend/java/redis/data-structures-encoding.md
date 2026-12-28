---
title: 数据结构与底层编码
description: 能把常用类型映射到 SDS、ziplist/listpack、quicklist、跳表等底层结构，并说明编码转换条件与内存影响。
---

# 数据结构与底层编码

**一句话**：Redis 常用五种类型各有多种底层编码（SDS、listpack/ziplist、quicklist、hashtable、intset、跳表），编码会随数据规模与阈值自动转换，理解编码才能做好内存优化。

## 核心要点

- String：底层 SDS（简单动态字符串），支持二进制安全、O(1) 获取长度；整数可用 int 编码。
- List：quicklist（3.2 起，由多个 listpack/ziplist 节点组成的双向链表）；旧版为 ziplist 或 linkedlist。
- Hash / ZSet：小数据量用 listpack（旧版 ziplist），超过阈值（`hash-max-listpack-entries`、`zset-max-listpack-entries` 等）转为 hashtable / 跳表 + dict。
- Set：整数集合 intset（元素全是整数且数量小），否则 hashtable。
- 阈值可在配置中调整，但不要随意改大导致单 key 过大引发阻塞。

## 进阶视角

- 小 hash 存对象比多个独立 String key 省内存（减少 key 开销与哈希表节点）；但超过阈值后反而可能更大，需要估算字段数量。
- 大 key 编码转换和操作（如 `HGETALL`、`KEYS`）可能阻塞单线程，用 `HSCAN`/`SSCAN` 分批处理，并拆分大 key。
- 内存优化用 `OBJECT ENCODING key` 查看编码，避免频繁编码转换；避免不同编码的混用引起额外拷贝。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| ziplist 和 listpack 区别？ | 都是紧凑连续内存结构；ziplist 有连锁更新风险，listpack 去掉 prevlen 字段降低连锁更新概率，7.0 起逐步替代。 |
| 跳表为什么用跳表而不是红黑树？ | 实现简单、范围查询（ZRANGE）高效、并发更新容易；内存略高于红黑树但 Redis 更看重实现和维护成本。 |
| 为什么 Hash 字段少用小 hash 更省内存？ | 每个独立 key 有 dictEntry、key 对象、过期时间等开销；小 hash 用 listpack 紧凑存储，节省大量元数据。 |
