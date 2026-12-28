---
title: 消息队列：Kafka / RocketMQ 原理与选型
description: 能比较两者的存储模型、消费组与事务、延迟能力，并按吞吐、顺序与延迟需求选型。
---

# 消息队列：Kafka / RocketMQ 原理与选型

**一句话**：Kafka 高吞吐、分区顺序、日志存储模型，适合流式大数据；RocketMQ 功能更全（延迟消息、事务消息、消息回溯、死信、顺序消息），适合业务消息场景；选型看吞吐、延迟、顺序与事务需求。

## 核心要点

- Kafka：Topic 分 Partition，分区内有序；副本 ISR（in-sync replicas）与 Leader/Follower；生产者 acks=0/1/all 决定可靠性；消费者组内一个分区只被一个消费者消费；基于顺序追加日志与页缓存，吞吐高。
- RocketMQ：NameServer（无状态路由注册）、Broker（Master/Slave）、CommitLog + ConsumeQueue 存储；支持事务消息、延迟消息（4.x 固定 18 级、5.x 任意时间）、消息重试与死信、消息回溯。
- 顺序消息：Kafka 同一分区有序，生产按 key 分分区、消费单线程；RocketMQ 使用顺序消息队列（MessageQueueSelector / MessageListenerOrderly）。
- 事务消息：RocketMQ 半消息 + 回查本地事务状态实现；Kafka 的事务用于流处理（Exactly-Once 语义，Streams 场景）。

## 资深视角

- 选型关注吞吐量、延迟、是否需要事务消息/延迟消息、运维成本与团队熟悉度：业务消息（订单、支付）常用 RocketMQ，日志与大数据流常用 Kafka。
- 分区数影响并行度与顺序：增加分区提高吞吐但会打乱全局顺序、增加 rebalance 开销；分区数不宜频繁改动。
- 消费端要处理 rebalance 与提交位点：自动提交可能重复消费或丢消息（取决于 auto.commit），关键业务手动提交 + 幂等。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| Kafka 为什么吞吐高？ | 顺序写磁盘、页缓存、零拷贝（sendfile）、批量发送与压缩、分区并行；消费者批量拉取。 |
| 消息顺序怎么保证？ | 全局有序需单分区单消费者（牺牲吞吐）；业务常按业务键（订单号）hash 到同一分区保证局部有序。 |
| RocketMQ 事务消息原理？ | 先发送半消息（对消费者不可见）→ 执行本地事务 → 提交/回滚消息；超时未确认则 Broker 回查本地事务状态。 |
