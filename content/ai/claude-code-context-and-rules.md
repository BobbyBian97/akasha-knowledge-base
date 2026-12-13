---
title: Claude Code 上下文装配与规则系统
description: 拆解 Claude Code 上下文的四类组件与装配时序，以及规则系统的存放点、加载优先级与作用域。
---

# Claude Code 上下文装配与规则系统

## 心智模型

Claude Code 在两个时刻装配上下文：

- 会话启动时加载常驻内容。
- 能力被触发时加载正文。

### 四类组件

<div class="ak-table" markdown tabindex="0" role="region" aria-label="四类组件对照表">

| 分类 | 描述 | 文件 | 适配场景 |
|---|---|---|---|
| Instructions 指令 | 每次会话都在，启动时进入上下文 | `CLAUDE.md`、`.claude/rules/*.md`、`~/.claude/rules/*.md` | 短规则、项目事实、命令和边界 |
| Skills 技能 | 触发时才装载；启动时只加载 name 和 description | `skills/<name>/SKILL.md` | 多步流程和判断标准 |
| Agents 子代理 | 主任务派生的独立子任务，拥有独立上下文，可以限制工具、指定模型、隔离工作区 | `agents/<name>.md` | 并行和隔离任务 |
| Plugins 插件 | 把技能、子代理、命令、钩子打包，安装后带命名空间 | `.claude-plugin/plugin.json` | 团队共享和版本化 |

</div>

### 装配时序

- **会话启动（ALWAYS-ON，总是开启）**
    - `SETTINGS` | `settings.json`：权限、钩子、环境变量
    - `MEMORY` | `CLAUDE.md` 与 `rules/`：常驻指令
    - `PLUGIN` | 插件清单与组件索引
    - `INDEX` | 技能的 `name` + `description`，子代理的 `name` + `description`
- **触发之后（ON-DEMAND，按需加载）**
    - `SKILL` | 技能正文在调用时读取
    - `AGENT` | 子代理定义在派生时读取
    - `HOOK` | 工具调用前后、会话事件时执行
    - `PERMISSION` | 每次工具调用前检查

### 形象化理解

![Claude Code 的四个概念：一间后厨的分工，规则常驻、技能按需、代理分身、插件打包](assets/claude-code-four-concepts.png){ loading=lazy width=1380 height=1014 }

### 扩展

- 上下文容量有上限，例如 200K、1MB。正文可以长，但不能无限长。主文件做索引，细节放到 `playbooks/`、`references/`、`scripts/`，这是渐进式披露。
- `description` 是路由依据。技能启动时只有这段文字进入上下文。写「何时用」，不写「是什么」。

## 规则系统

Claude Code 里的「规则」不是一种文件。它有多种存放点，加载时机和可靠性都不同。

### 规则存放点

<div class="ak-table" markdown tabindex="0" role="region" aria-label="规则存放点对照表">

| 存放点 | 作用域 | 加载时机 | 适合写什么 |
|---|---|---|---|
| `CLAUDE.md` | 项目 | 启动；子目录版本在进入该目录时加载 | 项目事实、常用命令、硬边界 |
| `.claude/rules/*.md` | 项目 | 启动；带 `paths` 时只在匹配路径下加载 | 按主题拆分的规则，例如测试、安全、代码风格 |
| `~/.claude/CLAUDE.md`、`~/.claude/rules/*.md` | 用户域，对所有项目生效 | 启动 | 个人偏好、工具配置、跨项目约定 |
| `CLAUDE.local.md` | 本地 | 启动 | 机器相关、临时覆盖。新项目优先用导入 |
| 企业策略 `CLAUDE.md` | 企业 | 启动 | 组织级规则，项目与用户不能覆盖 |
| `AGENTS.md` | 项目 | 项目没有 `CLAUDE.md` 时作为项目指令 | 跨代理共享的约定 |
| 技能正文 | 项目、用户或插件 | 触发时 | 多步流程、判断标准、输出格式 |
| 子代理定义 | 项目或插件 | 派生时 | 角色、工具、模型、输出格式 |
| 钩子与权限 | 项目或用户 | 工具调用或会话事件 | 必须发生的动作、不可越过的边界 |

</div>

### 加载优先级

企业 > 项目 > 用户。项目内越具体越优先：更深目录覆盖父目录，`CLAUDE.local.md` 覆盖共享的 `CLAUDE.md`。权限的优先级是 deny > ask > allow，企业 deny 不能被项目或用户覆盖。

`CLAUDE.md` 支持 `@path` 导入，最多 5 层。导入内容在原位置展开，顺序会影响冲突结果。规则加载时触发 `InstructionsLoaded` 钩子，可以用它记录实际加载了哪些文件。

### 规则文件的三种范围

- **PROJECT 项目规则**
    - 放在 `.claude/rules/`，随仓库提交，团队每个人都生效。适合写「这个仓库怎么做」。
- **PATH-SCOPED 路径规则**
    - 与项目规则放在同一目录，额外加 `paths` front matter。只处理匹配文件时加载。适合 monorepo 里按包拆分的规则。
- **USER 用户规则**
    - 放在 `~/.claude/rules/`，每个项目都加载。适合个人工作方式，不要放项目事实。

### 示例：一个可用的常驻规则

`~/.claude/rules/my-workflow.md`：

```markdown
- 改 `generated/**` 前先改源文件，再运行 `pnpm gen`。检查：`git diff --exit-code generated/`。
- 模型角色配置见 `~/.claude/rules/my-models.md`。不要在 `CLAUDE.md` 或技能里重复。
- 子代理开工前先读 `~/.claude/skills/my-mode/worker.md`。简报第一行给出绝对路径。
```

它可用的原因有三点：

- 每条都有触发条件、动作和检查。
- 每条事实只有一个来源。
- 配置缺失时有回退，技能里有默认值。

### 模型规则要单独放

模型配置是最容易写散的一类规则。

Claude Code 的模型字段 `model` 只接受 `opus`、`sonnet`、`haiku`、`fable`；推理强度放在 `effort`。不要在这个文件里写 `claude-opus-5-5-xhigh-fast` 这类完整 slug。

`inherit-parent` 或 `auto` 表示不传 `model`，让子代理继承当前会话模型。
