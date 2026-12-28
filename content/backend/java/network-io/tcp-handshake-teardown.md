---
title: TCP 三次握手 / 四次挥手
description: 能讲清握手挥手的状态迁移与 TIME_WAIT、CLOSE_WAIT 的成因，并能分析连接泄露与端口耗尽问题。
---

# TCP 三次握手 / 四次挥手

**一句话**：TCP 三次握手建立连接（SYN、SYN+ACK、ACK），四次挥手断开（FIN、ACK、FIN、ACK）；异步关闭产生的 TIME_WAIT、CLOSE_WAIT 和半连接队列是线上常见排查点。

## 核心要点

- 握手：客户端发送 SYN（序列号 x，进入 SYN_SENT）→ 服务端回复 SYN+ACK（y, ack=x+1，进入 SYN_RCVD）→ 客户端回复 ACK（ack=y+1，双方 ESTABLISHED）。三次是为了双方确认收发能力与初始序列号，防止历史连接请求浪费资源。
- 挥手：主动方发送 FIN → 对方 ACK（半关闭，仍可发送数据）→ 对方发送 FIN → 主动方 ACK 并进入 TIME_WAIT（等待 2MSL）。
- TIME_WAIT：主动关闭方等待 2MSL，保证最后一个 ACK 可达并让旧连接残留报文消失；大量短连接会产生大量 TIME_WAIT（端口耗尽风险）。
- CLOSE_WAIT：被动关闭方收到 FIN 后回复 ACK，应用层未调用 close() 就会一直保持 CLOSE_WAIT，常见于连接泄漏。

## 进阶视角

- 大量 TIME_WAIT：开启 `tcp_tw_reuse`（谨慎）、使用长连接/连接池、减少频繁短连接；大量 CLOSE_WAIT：排查应用未关闭连接的代码路径（连接池配置、异常分支未释放）。
- 握手队列参数：`somaxconn`、`tcp_max_syn_backlog`、SYN flood 与半连接队列溢出；`ss -s`、`netstat -s` 查看溢出计数。
- SO_REUSEADDR 让服务重启时快速绑定 TIME_WAIT 端口；SO_LINGER 谨慎使用（RST 可能丢数据）。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么是三次握手不是两次？ | 防止已失效的连接请求突然到达服务端造成资源浪费，并让双方确认序列号；两次无法确认客户端的接收能力。 |
| 为什么 TIME_WAIT 要等 2MSL？ | 确保最后一个 ACK 丢失时能重传，以及让本次连接的所有报文在网络中消失，避免影响同四元组的新连接。 |
| 大量 CLOSE_WAIT 说明什么？ | 对端已关闭，本端未 close 套接字，通常是代码连接泄漏或线程阻塞未读取到 EOF。 |
