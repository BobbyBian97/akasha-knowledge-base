---
title: TLS 握手、证书链与 HTTPS 优化
description: 能讲清 TLS 握手、证书校验与会话复用，并能从证书链、协商耗时和 OCSP 等角度优化 HTTPS 接入。
---

# TLS 握手、证书链与 HTTPS 优化

**一句话**：TLS 通过握手协商加密套件、验证证书并生成会话密钥；HTTPS 优化围绕证书链与协议版本、会话复用（Session ID / Session Ticket）、TLS 1.3 的 1-RTT/0-RTT、OCSP Stapling 与会话恢复展开。

## 核心要点

- TLS 1.2 握手：ClientHello（支持的版本、套件、随机数）→ ServerHello + Certificate + ServerKeyExchange（如 ECDHE）→ ClientKeyExchange + ChangeCipherSpec → Finished，约 2-RTT；TLS 1.3 精简为 1-RTT，支持 0-RTT（有重放风险）。
- 证书链：服务器发送叶证书 + 中间证书，客户端验签到受信任根证书；缺失中间证书会导致部分客户端失败（常见兼容性问题）；SNI 支持多域名虚拟主机。
- 会话复用：Session ID（服务端缓存会话状态）与 Session Ticket（客户端保存加密状态）；减少完整握手开销。
- OCSP Stapling：服务器主动获取 OCSP 响应并随握手发送，减少客户端查询 CA 的延迟与隐私泄露。

## 进阶视角

- 配置 HTTPS 时用 SSL Labs 检测协议版本（禁用 SSLv3/TLS1.0/1.1）、弱套件、证书链完整性、HSTS 头、OCSP Stapling。
- 性能：TLS 1.3、ECDSA 证书比 RSA 握手更快更小、启用会话复用、CDN 终止 TLS；HTTP/2 复用连接减少握手次数。
- 运维：证书到期监控与自动续期（ACME/Certbot、云证书）、私钥权限保护、HSTS 与混合内容排查。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么 HTTPS 握手需要证书？ | 证书由 CA 签发绑定域名与公钥，客户端借此验证服务端身份并取得公钥，再用公钥协商/加密会话密钥，防止中间人攻击。 |
| TLS 1.3 为什么更快？ | 删减冗余步骤与不安全算法、只支持前向安全密钥交换（ECDHE）、1-RTT 握手、支持 0-RTT 会话恢复（有限制）。 |
| 会话复用的两种方式区别？ | Session ID 服务端保存状态，需共享缓存；Session Ticket 把会话状态加密放在票据里交给客户端，服务端无状态。 |
