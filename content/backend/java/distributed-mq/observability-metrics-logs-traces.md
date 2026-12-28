---
title: 可观测性体系：Metrics / Logging / Tracing 与告警
description: 能设计 Metrics / Logging / Tracing 的采集、关联与告警分级，并能从一次线上故障反推监控盲区、补齐看板与告警。
---

# 可观测性体系：Metrics / Logging / Tracing 与告警

**一句话**：可观测性由 Metrics（指标）、Logging（日志）、Tracing（链路）三类信号构成；要设计采集、标签规范、关联（TraceId）与告警分级，并能从一次线上故障反推监控盲区、补齐看板与告警。

## 核心要点

- Metrics：计数器、仪表、直方图；关注 RED（Rate、Errors、Duration）与 USE（Utilization、Saturation、Errors），Prometheus + Grafana + Micrometer。
- Logging：结构化日志（JSON）、统一格式与级别、集中采集（ELK/Loki）、采样与脱敏，日志中带 TraceId。
- Tracing：OpenTelemetry/SkyWalking/Jaeger，记录调用链耗时与依赖关系，采样策略控制成本。
- 关联：统一 TraceId 贯穿日志与链路，指标按服务/实例/接口维度下钻；告警分级（P0 电话、P1 群通知、P2 日报）与降噪（抑制、聚合、静默）。

## 进阶视角

- 从线上故障反推盲区：故障期间缺什么指标/日志，事后补看板、告警阈值与演练；告警要对应可执行动作，否则就是噪音。
- SLI/SLO 思维：以用户视角定义可用性与延迟目标（如接口成功率、p99 RT），用错误预算驱动告警而非对单个 CPU 指标敏感。
- 指标基数（cardinality）控制：避免用户 ID 等高基数字段做标签，防止存储爆炸。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| Metrics、Logging、Tracing 怎么分工？ | 指标看趋势与告警、日志看细节与根因、链路看跨服务耗时与依赖关系，三者用 TraceId 关联。 |
| 告警太多怎么办？ | 按严重度分级、设置聚合与抑制、聚焦 SLO/症状告警而非所有资源指标、定期复盘删除无效告警。 |
| 如何定位跨服务慢调用？ | 链路追踪找到耗时 span 与依赖服务，结合该服务指标与日志下钻；注意上下文透传和采样影响。 |
