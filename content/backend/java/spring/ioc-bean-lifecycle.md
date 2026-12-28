---
title: IoC 容器与 Bean 生命周期
description: 能串起实例化、属性填充、初始化前后置处理与销毁的完整链路，并能定位 Bean 创建失败或初始化顺序问题。
---

# IoC 容器与 Bean 生命周期

**一句话**：Spring Bean 生命周期由 BeanFactory 的 `doCreateBean` 串联：实例化 → 属性填充 → 初始化前后置处理 → 初始化方法 → 使用 → 销毁回调；理解时机才能定位初始化顺序与代理问题。

## 核心要点

- 实例化：反射调用构造器或工厂方法创建原始对象（此时依赖尚未注入）。
- 属性填充：`populateBean` 注入依赖（`@Autowired` 等），可能触发其他 Bean 的创建。
- 初始化前后置处理：`BeanPostProcessor` 的 `postProcessBeforeInitialization`（如 `@PostConstruct`、`ApplicationContextAware` 等回调）→ `InitializingBean.afterPropertiesSet` / 自定义 init-method → `postProcessAfterInitialization`（AOP 代理通常在此生成）。
- 使用：放入单例池对外提供；销毁：`DisposableBean.destroy` / `@PreDestroy` / destroy-method（仅单例受管理）。
- 作用域：singleton、prototype、request、session、application；prototype 的销毁不由容器管理。

## 进阶视角

- 单例 Bean 在启动时创建，初始化顺序由依赖关系驱动，不能依赖声明顺序；需要顺序控制用 `@DependsOn` 或拆分职责。
- 在 `@PostConstruct` 中注入的代理对象可能尚未生成 AOP 代理？实际上 `@PostConstruct` 在 `postProcessBeforeInitialization` 阶段调用，AOP 代理在 `postProcessAfterInitialization` 才创建；因此不要依赖 `this` 的增强。
- 构造器注入能保证依赖不可变与早暴露循环依赖；字段注入会让依赖隐藏、测试变难。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| BeanFactory 和 ApplicationContext 区别？ | ApplicationContext 继承 BeanFactory 并扩展国际化、事件、资源加载、自动装配与容器生命周期；电商项目多用后者。 |
| 设计模式在生命周期中的体现？ | 工厂（getBean）、单例（单例池）、模板方法（refresh）、观察者（事件）、代理（AOP）。 |
| prototype Bean 注入到单例里有什么问题？ | 只在注入时创建一次，单例会一直持有旧实例；需要 `@Lookup` 或 `ObjectProvider` 每次获取。 |
