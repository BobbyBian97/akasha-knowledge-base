---
title: HTTP / HTTPS / SSE / WebSocket
description: 能比较一次请求、长连接推送与双向通信协议的适用场景，并说明 HTTP 缓存、连接复用与状态码语义。
---

# HTTP / HTTPS / SSE / WebSocket

**一句话**：HTTP 是无状态请求-响应协议，HTTPS 在其上加密；SSE 是服务端单向推送（文本流），WebSocket 提供全双工长连接；按交互方向、实时性与兼容性选型，并理解 HTTP 方法、状态码、缓存与连接复用。

## 核心要点

- HTTP 基础：请求方法（GET/POST/PUT/DELETE/PATCH）、状态码（2xx/3xx/4xx/5xx 语义）、Header（Content-Type、Cache-Control、ETag、Connection、Cookie）、幂等与安全方法。
- HTTP 缓存：强缓存（Cache-Control max-age、Expires）与协商缓存（ETag/If-None-Match、Last-Modified/If-Modified-Since，304）；CDN/代理缓存策略。
- 连接复用：HTTP/1.1 Keep-Alive 持久连接、HTTP/2 多路复用与头部压缩、HTTP/3 基于 QUIC。
- SSE（Server-Sent Events）：基于 HTTP 长连接的服务器单向推送，`text/event-stream`，自动重连；WebSocket：握手升级后全双工通信，适合聊天、实时协同、推送。

## 进阶视角

- 选型：普通查询用 HTTP；服务端单向实时通知（进度、行情）用 SSE（实现简单、过代理友好）；双向实时交互用 WebSocket；HTTP/2 支持流式响应提升并发。
- 长连接要考虑心跳、连接数、负载均衡与网关超时（Nginx `proxy_read_timeout`）；WebSocket 需要网关支持 Upgrade。
- 缓存与一致性：HTML 不缓存或短缓存（避免发布后旧页面），静态资源 hash 文件名 + 长缓存。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 强缓存和协商缓存区别？ | 强缓存直接命中本地缓存不发请求（Cache-Control/Expires）；协商缓存带 ETag/Last-Modified 询问服务器是否过期，未变更返回 304 不传 body。 |
| HTTP/1.1 和 HTTP/2 区别？ | HTTP/2 二进制分帧、多路复用、头部压缩（HPACK）、服务端推送；解决 HTTP/1.1 队头阻塞与并发连接限制。 |
| SSE 和 WebSocket 怎么选？ | 只需服务端推送给客户端、兼容 HTTP 基础设施用 SSE；需要客户端与服务端双向频繁通信用 WebSocket。 |
