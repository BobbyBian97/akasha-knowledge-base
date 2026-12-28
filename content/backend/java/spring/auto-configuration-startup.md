---
title: Spring Boot 自动装配与启动流程
description: 能讲清 @SpringBootApplication 的组成、条件装配与 starters 约定，并能排查自动配置不生效或冲突的问题。
---

# Spring Boot 自动装配与启动流程

**一句话**：`@SpringBootApplication` = `@SpringBootConfiguration` + `@EnableAutoConfiguration` + `@ComponentScan`；自动装配通过 `@AutoConfiguration` 类与 `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`（Boot 3）注册条件化配置。

## 核心要点

- 启动流程：`SpringApplication.run` → 准备环境 → 创建 ApplicationContext → 加载 BeanDefinition（含自动配置类）→ refresh 容器（实例化单例、启动内嵌容器）→ 发布事件。
- `@EnableAutoConfiguration` 通过 `AutoConfigurationImportSelector` 读取 imports 文件，按条件注解（`@ConditionalOnClass`、`@ConditionalOnMissingBean`、`@ConditionalOnProperty` 等）过滤生效。
- 自动配置的优先级低于用户自定义 Bean：`@ConditionalOnMissingBean` 保证你的配置覆盖默认配置。
- 常见可调项：`spring.main.banner-mode`、`spring.autoconfigure.exclude`、debug=true 查看自动配置报告。

## 进阶视角

- 自动装配不生效排查：`--debug` 看 Positive/Negative matches；检查依赖是否引入、条件是否满足、是否有冲突 Bean 定义。
- 自定义 starter：写自动配置类 + 属性绑定类（`@ConfigurationProperties`）+ imports 文件，条件注解控制开关与默认值。
- 启动慢优化：定位耗时 Bean 初始化（`ApplicationRunner` 日志、Actuator startup endpoint），延迟初始化 `spring.main.lazy-initialization` 只是权宜之计。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| Spring Boot 是怎么做到「约定优于配置」的？ | 大量条件化自动配置类 + starter 依赖 + 外部化配置默认值；按 classpath 与配置自动决定装配。 |
| 自动配置和 `@Configuration` 的加载顺序？ | 用户配置通常先解析，自动配置后处理；通过条件注解确保用户 Bean 优先。 |
| 怎么排查自动配置冲突？ | 使用 Actuator 的 conditions 端点或启动 `--debug` 查看条件评估报告与冲突项。 |
