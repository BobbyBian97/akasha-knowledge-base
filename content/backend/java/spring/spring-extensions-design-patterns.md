---
title: Spring 扩展点与设计模式
description: 能说出 BeanPostProcessor、BeanFactoryPostProcessor、ApplicationListener 等扩展点的时机，并识别 Spring 中常用的设计模式。
---

# Spring 扩展点与设计模式

**一句话**：Spring 通过 BeanFactoryPostProcessor、BeanPostProcessor、ApplicationListener、Aware 接口、FactoryBean 等扩展点提供可插拔能力；框架中大量使用工厂、单例、代理、模板方法、观察者等设计模式。

## 核心要点

- `BeanFactoryPostProcessor`：容器刷新早期修改 BeanDefinition（如占位符解析、`ConfigurationClassPostProcessor` 处理 `@Configuration` / `@ComponentScan`）。
- `BeanPostProcessor`：Bean 初始化前后增强（AOP 代理在此生成）；注意它本身会被提前实例化，内部不要依赖业务 Bean。
- `ApplicationListener` / `@EventListener`：事件发布订阅（ContextRefreshedEvent 等）。
- `FactoryBean`：getObject 返回真正 Bean，适合复杂对象创建（如 MyBatis Mapper）；`Aware` 系列接口注入容器资源。
- 设计模式：工厂（BeanFactory）、单例（单例池）、代理（AOP）、模板方法（JdbcTemplate、refresh）、观察者（事件）、适配器（HandlerAdapter）、责任链（拦截器/Filter）。

## 进阶视角

- 写扩展点时注意时机与影响范围：BeanPostProcessor 过早实例化导致的循环依赖和 Bean 未就绪问题很常见。
- Spring Boot 中 `BeanDefinitionRegistryPostProcessor` 可动态注册 Bean（动态 Feign、插件化）。
- 谨慎使用 `ApplicationListener` 处理同进程内业务事件：默认同步执行，异常会影响发布者；可用 `@Async` 或改事件总线。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| BeanFactoryPostProcessor 和 BeanPostProcessor 区别？ | 前者在 Bean 实例化前处理 BeanDefinition，后者在 Bean 实例化后、初始化前后处理实例。 |
| 为什么 BeanPostProcessor 会导致提前初始化？ | 容器必须在普通 Bean 实例化前注册所有 BeanPostProcessor，所以它们及其依赖会提前创建。 |
| FactoryBean 和 BeanFactory 区别？ | BeanFactory 是 IoC 容器顶层接口；FactoryBean 是创建特定 Bean 的工厂 Bean，`getBean("&name")` 获取工厂本身。 |
