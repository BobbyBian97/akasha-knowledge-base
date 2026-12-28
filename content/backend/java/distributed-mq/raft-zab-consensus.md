---
title: Raft / ZAB 共识算法
description: 能讲清选主、日志复制与多数派提交的核心流程，并能解释它们与 Paxos、ZooKeeper 使用场景的关系。
---

# Raft / ZAB 共识算法

**一句话**：Raft 与 ZAB 都是通过 Leader 统一处理写请求、日志复制到多数派并提交的共识算法；Raft 强调可理解性（Leader 选举、日志复制、安全性三部分），ZAB 是 ZooKeeper 的原子广播协议，侧重主备模式与崩溃恢复。

## 核心要点

- Raft 角色：Leader、Follower、Candidate；选举用 Term（任期）+ 随机超时避免分裂，获得多数票成为 Leader。
- 日志复制：Leader 接收客户端请求写入日志，并行复制到 Follower，多数派持久化后提交并应用到状态机，随后通知 Follower 提交；日志匹配性质保证一致性。
- 安全性：Leader 完整性（已提交日志一定存在于未来 Leader 中，选举时比较 lastLogIndex/term）、只能提交当前任期的日志。
- ZAB：ZooKeeper 使用，分为崩溃恢复与消息广播；Leader 用 ZXID（事务 ID）排序提案，Follower 多数确认后提交；ZAB 保证顺序一致性、原子性。

## 进阶视角

- 共识算法的代价：网络往返延迟、多数派可用性要求（N/2+1）；跨机房部署时延迟显著，读通常走本地节点（ZooKeeper 的 sync 与读一致性）。
- 应用：etcd/Consul 选主与配置、Kafka KRaft 元数据管理、分布式锁（ZooKeeper 临时顺序节点）、服务注册中心。
- 脑裂防护：通过多数派机制天然防脑裂（少数派无法提交），但需关注成员变更与网络分区下的可用性降级。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| Raft 和 Paxos 的区别？ | Paxos 理论强但对多提案的实现复杂；Raft 将问题分解为选主、复制、安全，并规定强 Leader 流程，更易理解与工程实现。 |
| ZooKeeper 的 ZXID 是什么？ | 64 位事务 ID（高 32 位 epoch/低 32 位递增计数），用于给事务排序与崩溃恢复时判断新旧。 |
| 为什么多数派能防脑裂？ | 任何写必须获得多数派确认，而两个分区不可能同时拥有多数派，因此只有一个 Leader 能推进提交。 |
