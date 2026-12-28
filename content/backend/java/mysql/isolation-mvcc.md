---
title: 事务隔离级别、MVCC、幻读
description: 能结合 Read View 与 undo 版本链解释各级别下的可见性，并说清快照读与当前读如何共同处理幻读。
---

# 事务隔离级别、MVCC、幻读

**一句话**：InnoDB 用 MVCC（版本链 + Read View）实现快照读的一致性，事务隔离级别有读未提交、读已提交、可重复读（默认）、串行化；快照读不加锁，当前读（`SELECT ... FOR UPDATE`、DML）加锁并使用最新版本。

## 核心要点

- 版本链：每行记录有隐藏字段 `DB_TRX_ID`、`DB_ROLL_PTR`（指向 undo 记录）、`DB_ROW_ID`；修改时旧版本写入 undo。
- Read View：包含 `m_ids`（活跃事务 ID 列表）、`min_trx_id`、`max_trx_id`、`creator_trx_id`；可见性判断按规则比较。
- RC 每次 SELECT 生成新 Read View（读已提交）；RR 在事务第一次快照读时生成并复用（可重复读）。
- 幻读：InnoDB 在 RR 下通过 Next-Key Lock（记录锁 + 间隙锁）防止当前读的幻读；快照读由 MVCC 保证；RR 下仍可能因当前读或并发插入出现「幻影」的边界情况理解需谨慎。

## 进阶视角

- 线上问题「同一事务里两次查询结果不同」：检查隔离级别与是否用了当前读/读写分离；RR 下常规快照读应一致。
- 长事务会拖住 undo 清理（purge 延迟），导致 undo 空间膨胀、版本链变长和查询变慢；监控长事务 (`information_schema.innodb_trx`)。
- 大事务还持有更多锁影响并发；尽量拆小事务并避免事务内远程调用。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| RC 和 RR 怎么选？ | RC 并发冲突少、无间隙锁、主从同步延迟影响小，互联网业务常用；RR 是默认，依赖 MVCC 保证一致性读；需结合 binlog 格式与业务场景。 |
| 快照读和当前读区别？ | 快照读读取 Read View 可见的历史版本（普通 SELECT）；当前读读取最新已提交版本并加锁（FOR UPDATE、LOCK IN SHARE MODE、DML）。 |
| 为什么 RR 下幻读是部分解决的？ | 快照读由 MVCC 避免；当前读通过间隙锁阻止插入；但同一事务中先快照读后当前读可能看到新数据（innoDB 的实现边界）。 |
