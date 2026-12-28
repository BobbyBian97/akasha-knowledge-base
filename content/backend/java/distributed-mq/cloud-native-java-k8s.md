---
title: 云原生部署：容器与 K8s 下的 Java 应用
description: 能配置容器感知的 JVM 参数、健康探针、优雅下线与资源限制，避免容器内 OOM 与发布抖动。
---

# 云原生部署：容器与 K8s 下的 Java 应用

**一句话**：容器与 K8s 下的 Java 应用要配置容器感知的 JVM 内存参数、就绪/存活探针、优雅下线与资源限额，并关注镜像体积、启动时间与 OOMKilled 排查。

## 核心要点

- JVM 内存：开启容器感知（`UseContainerSupport`，JDK 10+ 默认）、用 `-XX:MaxRAMPercentage` 按容器 limit 设置堆（如 70%），留出元空间、线程栈、直接内存，防止被 OOMKilled。
- 探针：liveness（存活，失败重启）、readiness（就绪，失败摘除流量）、startup（启动慢的应用避免误杀）；Actuator 健康检查端点配合。
- 优雅下线：收到 SIGTERM 后停止接收新流量（从 Service 摘除需要时间）、拒绝新请求、等待在途请求完成再退出；配置 preStop sleep 与 `server.shutdown=graceful`（Boot 2.3+）。
- 资源与调度：requests 决定调度与优先级，limits 决定上限（CPU 超限被节流）；JVM 线程数与容器 CPU 配额匹配（GC、JIT 线程）。

## 资深视角

- 容器感知内存要同时考虑堆外：Netty 直接内存、Metaspace、线程栈（线程数多时）、JVM 自身；观察 RSS 与 limit 的关系，避免只看 -Xmx。
- 镜像优化：分层构建、JRE 或 jlink 精简、Alpine / distroless 需注意 glibc 与字体依赖；启动速度影响扩缩容弹性。
- K8s 故障排查：`kubectl describe pod` 看 OOMKilled / 探针失败事件，`kubectl logs --previous` 看上次容器日志，结合 JVM 堆转储。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么容器内 Java 被 OOMKilled 而没抛 OutOfMemoryError？ | 总内存（堆+堆外）超 cgroup 限制被内核杀死，JVM 没收到 OOM 信号；需正确设置内存比例并排查堆外。 |
| readiness 和 liveness 区别？ | readiness 失败仅摘除流量不重启；liveness 失败会重启容器，配置不当会引发重启循环。 |
| 优雅停机怎么做？ | SIGTERM 触发后从负载均衡摘除、停止接收新请求、等待在途请求完成（graceful shutdown + preStop hook），超时再强制退出。 |
