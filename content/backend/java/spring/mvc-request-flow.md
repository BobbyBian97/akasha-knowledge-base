---
title: Spring MVC 请求流程与拦截器 / 全局异常
description: 能串起 DispatcherServlet 到返回值处理的完整链路，并能在拦截器、参数解析与全局异常处理间做正确的职责划分。
---

# Spring MVC 请求流程与拦截器 / 全局异常

**一句话**：Spring MVC 请求由 `DispatcherServlet` 统一接收：HandlerMapping 找处理器 → HandlerAdapter 执行 → 参数解析与返回值处理 → 视图解析或消息转换；拦截器与全局异常在链路中按职责切分。

## 核心要点

- 流程：请求进入 DispatcherServlet → `doDispatch` → HandlerMapping 得到 HandlerExecutionChain（handler + 拦截器）→ 前置拦截器 → HandlerAdapter 处理（参数解析、调用 Controller、返回值处理）→ 后置拦截器/完成回调 → 异常交给 HandlerExceptionResolver。
- 拦截器方法：`preHandle`、`postHandle`、`afterCompletion`；Filter 属于 Servlet 规范，在 DispatcherServlet 之前，能处理编码、跨域、认证等更底层逻辑。
- 参数解析：`@RequestParam`、`@PathVariable`、`@RequestBody`（HttpMessageConverter，如 Jackson）、`@ModelAttribute` 等。
- 全局异常：`@ControllerAdvice` + `@ExceptionHandler`，或实现 HandlerExceptionResolver；顺序与异常匹配规则需注意。

## 进阶视角

- 职责划分：Filter 做跨域、编码、请求日志、鉴权前置；Interceptor 做权限上下文、Handler 相关前置后置；`@ControllerAdvice` 做统一异常与响应包装。
- 异步请求（DeferredResult、Callable）会释放 Servlet 容器线程，注意拦截器 `afterConcurrentHandlingStarted` 与异步异常处理。
- 参数校验 `@Valid` 的异常（MethodArgumentNotValidException）统一在全局异常处理中转换；接口版本与错误码规范在此统一。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| Filter 和 Interceptor 区别？ | Filter 是 Servlet 容器级、在 DispatcherServlet 之前/之后；Interceptor 是 Spring MVC 级、围绕 Handler 执行，能拿到 HandlerMethod。 |
| `@RequestBody` 是怎么解析的？ | 由 RequestResponseBodyMethodProcessor 使用 HttpMessageConverter（通常是 MappingJackson2HttpMessageConverter）反序列化请求体。 |
| 拦截器里注入的 Bean 为什么可能为 null？ | 拦截器若手动 new 而非声明为 Spring Bean，依赖注入不生效；应注册为 Bean 或借助 WebMvcConfigurer 注入。 |
