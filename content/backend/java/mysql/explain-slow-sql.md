---
title: explain 与慢 SQL 优化
description: 能读懂执行计划中的类型、键长、扫描行数与额外信息，并按数据访问路径给出可验证的优化方案。
---

# explain 与慢 SQL 优化

**一句话**：`EXPLAIN` 展示优化器选择的执行计划；重点看 `type`、`key`、`rows`、`filtered`、`Extra`，结合慢查询日志与 `EXPLAIN ANALYZE`（8.0.18+）定位慢 SQL 的实际瓶颈。

## 核心要点

- `type`：system > const > eq_ref > ref > range > index > ALL，越靠左越好；`ALL` 全表扫描，`index` 全索引扫描需要关注。
- `Extra` 常见值：`Using index`（覆盖索引）、`Using where`、`Using index condition`（ICP）、`Using filesort`（额外排序）、`Using temporary`（临时表，常见于 group by/distinct）、`Using join buffer`。
- 慢 SQL 优化路径：是否走索引 → 回表与扫描行数 → 排序/分组 → 子查询/关联 → 深分页 → 锁等待。
- 深分页优化：延迟关联（先查主键再 join）、基于游标/上次 id 的连续分页；避免 `LIMIT 100000, 10` 扫描大量行。

## 进阶视角

- 优化前确认慢查询日志与 SQL 指纹（pt-query-digest 汇总），关注执行次数 × 单次耗时，低效高频 SQL 收益最大。
- `EXPLAIN` 反映估算而非实际执行；MySQL 8.0 用 `EXPLAIN ANALYZE` 看真实行数与耗时（但会真正执行语句）。
- 统计信息不准会导致选错索引：`ANALYZE TABLE` 更新统计，或排查隐式转换、数据倾斜；必要时用 `FORCE INDEX` 作为兜底但要谨慎。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| `Using filesort` 一定是慢的吗？ | 不一定，但意味着无法利用索引顺序排序，数据量大时耗内存/磁盘；可通过索引覆盖排序字段优化。 |
| 为什么加了索引还是不生效？ | 可能选择性低、统计信息过期、隐式转换、函数运算或优化器估算全表更快；用 EXPLAIN 逐步验证。 |
| 深分页为什么慢？怎么优化？ | 需要扫描并丢弃前 N 行数据；用延迟关联（覆盖索引先取 id）或按游标分页减少扫描。 |
