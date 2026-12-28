---
title: redo / undo / binlog 与两阶段提交
description: 能讲清三种日志的分工与两阶段提交保证主从一致性的原理，并解释崩溃恢复与刷盘策略的取舍。
---

# redo / undo / binlog 与两阶段提交

**一句话**：redo log 保证崩溃恢复（物理日志，InnoDB 层，WAL 先写日志再刷数据页）；undo log 保证事务回滚与 MVCC；binlog 是 Server 层逻辑日志用于主从复制与备份；两阶段提交让 redo 与 binlog 保持一致。

## 核心要点

- redo log：固定大小的环形文件组，顺序写；`innodb_flush_log_at_trx_commit=1` 每次提交刷盘保证持久性，`=2` 写入 OS 缓存每秒刷盘性能更好但有丢失窗口。
- undo log：记录数据旧版本，支持回滚与 MVCC 读；长事务导致 undo 无法清理。
- binlog：记录数据变更（ROW / STATEMENT / MIXED 格式），追加写、用于主从复制和数据恢复；`sync_binlog=1` 配合 `innodb_flush_log_at_trx_commit=1` 实现「双 1」持久性。
- 两阶段提交：先写 redo log（prepare 状态）→ 写 binlog → redo log 提交（commit）；崩溃恢复时根据 redo 是否完整、binlog 是否完整决定提交或回滚，保证主库与从库一致。

## 进阶视角

- 「双 1」牺牲性能换持久性；金融/账务必须开启；非核心业务可评估放宽但需清楚丢失窗口（最多 1 秒）。
- 主从复制格式：ROW 格式最可靠（避免 STATEMENT 的不确定性函数/触发器问题），binlog 体积更大。
- 误删数据恢复：用全量备份 + binlog 重放到误删前的时间点（时间点恢复 PITR）；需要 binlog 保留周期与备份策略配合。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么需要两阶段提交？ | 若 redo 先提交而 binlog 未写，崩溃后主库有数据从库没有；若 binlog 先写而 redo 回滚，从库有数据主库没有；两阶段保证二者一致。 |
| redo log 和 binlog 的区别？ | redo 是 InnoDB 物理日志、循环写、用于崩溃恢复；binlog 是 Server 层逻辑日志、追加写、用于复制与备份。 |
| 崩溃恢复怎么判断提交还是回滚？ | 扫描 redo：若事务只有 prepare 没有 commit，看对应 binlog 是否完整；完整则提交，否则回滚。 |
