---
title: Spring Security 认证授权体系
description: 能讲清过滤器链、认证管理器与授权决策流程，并能设计会话、JWT 与 OAuth2 场景下的安全方案。
---

# Spring Security 认证授权体系

**一句话**：Spring Security 通过 Servlet 过滤器链（FilterChainProxy）完成认证与授权；`SecurityFilterChain` 定义匹配规则、登录方式、会话与异常处理，核心是 SecurityContext 通过 SecurityContextHolder 绑定当前线程。

## 核心要点

- 过滤器链关键 Filter：`SecurityContextHolderFilter`、`UsernamePasswordAuthenticationFilter`、`ExceptionTranslationFilter`、`AuthorizationFilter`（Boot 3 / Spring Security 6）。
- 认证：`AuthenticationManager` → `AuthenticationProvider` → `UserDetailsService` + `PasswordEncoder`；成功后 SecurityContext 存入会话或由 Token 过滤器重建。
- 授权：`AuthorizationManager` / 方法级 `@PreAuthorize`、`@PostAuthorize`、角色与权限（ROLE_ / SCOPE_ 前缀）。
- 无状态 API 常用 JWT：自定义 OncePerRequestFilter 解析 token 设置 SecurityContext，配置 `SessionCreationPolicy.STATELESS`；OAuth2 / OIDC 用 `spring-boot-starter-oauth2-resource-server` 校验 JWT。

## 进阶视角

- 认证失败（401）与授权失败（403）要区分，并在 `AuthenticationEntryPoint` / `AccessDeniedHandler` 返回统一格式。
- 常见安全漏洞：CSRF（表单会话场景需开启）、会话固定、越权访问（IDOR）、JWT 未校验签名/过期/算法、密码明文存储（BCrypt）。
- 自定义过滤器要注册到正确的 FilterChain 位置（如 `addFilterBefore`），避免绕过安全策略或被重复执行。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| Spring Security 和 Shiro 的区别？ | Spring Security 与 Spring 生态集成深、功能全（OAuth2、方法级安全），学习曲线陡；Shiro 轻量易用但功能相对少。 |
| JWT 怎么做登出？ | 无状态 JWT 无法直接失效，采用短期 access token + 刷新令牌黑名单/版本号、Redis 记录已注销 token，或会话方案。 |
| 为什么用户密码要用 BCrypt？ | 自带随机盐、计算慢（可调强度）抵抗彩虹表和暴力破解；不要用 MD5/SHA 直接存储。 |
