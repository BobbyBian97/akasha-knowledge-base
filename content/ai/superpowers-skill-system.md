---
title: Superpowers 技能体系
description: Superpowers v7.0.2 的 7 类 15 个技能：职责、铁律、触发时机与关键机制，附技能关系图、版本树与升级检查清单。
---

# Superpowers 技能体系

> 上游仓库：[obra/superpowers](https://github.com/obra/superpowers) · 本页正文基线：**v7.0.2**（2026-11-03） · 上游最新：**v7.1.0**（2026-12-12，待同步，见 [版本树](#version-tree)）

Superpowers 把开发流程拆成 7 类、15 个技能。它们不是并列清单，而是一条带反馈回路的主线：入口先判断该用哪个技能，需求设计产出获批的设计与计划，执行引擎二选一，测试与审查贯穿其中，最后收尾；诊断复盘独立观察整个会话。

## 总览

<div class="ak-table" markdown tabindex="0" role="region" aria-label="Superpowers 技能总览">

| 类别 | 技能 | 在流程中的位置 |
|---|---|---|
| 引导/元 | `using-superpowers` | 入口总开关；任何动作前先做技能检查 |
| 需求设计 | `brainstorming`、`writing-plans` | 进入实现之前；设计获批才写计划 |
| 执行引擎 | `subagent-driven-development`、`executing-plans` | 计划之后二选一；可中途换执行器 |
| 测试质量 | `test-driven-development`、`systematic-debugging`、`verification-before-completion`、`writing-skills` | 执行中与完成前；TDD 是内循环 |
| 审查协作 | `requesting-code-review`、`receiving-code-review`、`dispatching-parallel-agents`、`using-git-worktrees` | 任务后 / 合并前；开工前隔离 |
| 分支收尾 | `finishing-a-development-branch` | 测试全绿、准备集成 |
| 诊断复盘 | `diagnosing-superpowers` | 会话异常时；只报告不诊断 |

</div>

## 技能关系图

[![Superpowers 技能关系图：入口、需求设计、执行引擎、测试质量、审查协作、分支收尾与诊断复盘七类技能的主流程与反馈回路](assets/superpowers-skill-map.svg){ loading=lazy width=1680 height=1280 }](assets/superpowers-skill-map.svg){ target="_blank" rel="noopener" }

> 图较密：点击图片或[在新窗口打开原图](assets/superpowers-skill-map.svg)查看细节。图的源文件：[superpowers-skill-map.excalidraw](assets/superpowers-skill-map.excalidraw)，用 Excalidraw 打开修改后导出 SVG 覆盖同名文件即可。
>
> 读图：实线 = 主流程；蓝色虚线 = 审查 / 反馈；红色虚线 = 调试 / 修复；金色虚线 = 元技能 / 诊断。卡片左上角的字母对应 7 个类别。

## 引导/元

### using-superpowers 技能总开关

- **做什么**：会话启动时加载的入口引导。任何回复和动作之前——包括澄清问题、搜索代码、读文件——必须先检查是否有技能适用。
- **铁律/原则**：`If there is even a 1% chance a skill might apply, you ABSOLUTELY MUST invoke it.`
- **触发时机**：每次会话开始；准备做任何事之前。
- **关键机制**：流程技能优先于实现技能：“做个 X”先 `brainstorming`，“修 bug”先 `systematic-debugging`。用户指令优先于技能，技能优先于默认行为。

## 需求设计

### brainstorming 头脑风暴

- **做什么**：创造工作前的强制需求挖掘。不写代码，一次问一个苏格拉底式问题挖出“为什么”，分块复述给用户纠正，再列 2–3 种实现路径让其选择。
- **铁律/原则**：`HARD-GATE: 设计文档未获批准，不得写产品代码、脚手架、依赖，也不得调用实现技能。`
- **触发时机**：创建功能、改行为、做任何新规划（软件内外皆适用）。
- **关键机制**：设计文档存 `docs/superpowers/spec/YYYY-MM-DD--design.md`。批准后只能接 `writing-plans`。可视化伴侣按需提供；spike 免流程，但保留它属于新请求、要重新过门。

### writing-plans 编写计划

- **做什么**：写给“没见过这个代码库的新工程师”的傻瓜式实施计划：精确到文件路径、函数签名、规范数值和证明每个任务的测试。
- **铁律/原则**：`每个步骤只含一个可检查的动作；计划不该比它描述的代码还长。`
- **触发时机**：已有批准的设计/规格，且任务需要多步实施。
- **关键机制**：存 `docs/superpowers/plans/`。写完做 5 项自检：规范覆盖、步骤扫描、类型一致性、Review Focus、篇幅比例。然后让用户选执行方式（子代理/内联）。

## 执行引擎

### subagent-driven-development 子代理驱动开发

- **做什么**：每个任务派发一个全新实现子代理，随后两阶段审查（规格符合性 + 代码质量），全部完成后做一次全分支审查。最彻底、最贵。
- **铁律/原则**：`审查未通过（规格不符 / Critical / Important）不得进入下一任务；控制器不得自己改代码。`
- **触发时机**：有任务相互独立的实施计划，且用户未选内联。
- **关键机制**：账本 `.superpowers/sdd/<plan>/progress.md` 抵抗上下文压缩；模型分级且显式指定；子代理不得再派自己的审查员；实现子代理绝不并行派发（会冲突）。

### executing-plans 内联执行计划

- **做什么**：在当前会话自己逐个任务执行，不派发实现子代理；结尾只做一次全分支审查。最省钱，靠 brief + 账本 + TDD 补偿新鲜上下文的缺失。
- **铁律/原则**：`只有四种情况停下问人：不可逆/破坏性操作、安全敏感、工作区外副作用（合并/推送/发布）、计划彻底崩坏。`
- **触发时机**：用户选择内联执行，或所用工具没有子代理能力。
- **关键机制**：与子代理模式共用工作区和账本，可中途换执行器接着跑。任何偏离计划的决定都写成 Ruling 记入账本；不中途问“要继续吗”——用户选择内联就是为了省钱。

## 测试质量

### test-driven-development 测试驱动开发

- **做什么**：红-绿-重构：先写最小失败测试，亲眼看它因功能缺失而失败，写最小实现，再看它通过，最后重构。
- **铁律/原则**：`NO PRODUCTION CODE WITHOUT A FAILING TEST FIRST`——先写的代码必须删除，不留作“参考”。
- **触发时机**：新功能、bug 修复、重构、行为变更。
- **关键机制**：测试立即通过说明测错了；GREEN 后必须跑项目完整测试套件（单文件绿 ≠ 套件绿）；修 bug 也先写复现测试；“先写代码后补测试”一律推倒重来。

### systematic-debugging 系统化调试

- **做什么**：四阶段根因定位：根因调查 → 模式分析 → 假设验证 → 实现修复。多组件系统先在每层边界插日志，定位断点在哪一层。
- **铁律/原则**：`NO FIXES WITHOUT ROOT CAUSE INVESTIGATION FIRST；同一问题 3 次修复失败必须停止并质疑架构。`
- **触发时机**：任何 bug、测试失败、异常行为、性能问题、构建失败。
- **关键机制**：完整读完参考实现再套用；一次只改一个变量；禁止“先试个快速修复”。用户说“别猜了 / 你没验证吧”就是你跳流程的信号。

### verification-before-completion 完成后验证

- **做什么**：宣称完成前必须运行完整验证命令并读输出，核对输出是否真的支持这个结论。
- **铁律/原则**：`NO COMPLETION CLAIMS WITHOUT FRESH VERIFICATION EVIDENCE`——跳过任何一步都是撒谎，不是验证。
- **触发时机**：说“完成 / 修好 / 通过”之前；提交、开 PR、任务移交之前。
- **关键机制**：禁止 should / probably / seems to，禁止未验证先说“太好了 / 搞定了”。子代理报告“成功”也要查 diff 独立核验。

### writing-skills 编写技能

- **做什么**：把 TDD 应用到技能文档：压力场景是测试，`SKILL.md` 是生产代码。先在无技能时观察代理怎么违规并逐字记录借口，再写技能让它通过，再堵漏洞。
- **铁律/原则**：`NO SKILL WITHOUT A FAILING TEST FIRST`——新建技能与修改技能都适用。
- **触发时机**：创建/编辑技能，或验证技能能否部署。
- **关键机制**：`description` 只写 “Use when...” 触发条件，绝不写工作流摘要。写法要匹配失败类型：纪律失败用禁令 + 合理化表，输出形状问题用正面配方。写完必须停下来测这一个，不能批量产出。

## 审查协作

### requesting-code-review 请求代码审查

- **做什么**：派发专用审查子代理，只给它精心构造的上下文，绝不把你会话的历史倒给它。
- **铁律/原则**：`Critical 立即修，Important 继续前修，Minor 记录下来；审查员错了要拿代码/测试技术性反驳。`
- **触发时机**：每个任务后（子代理模式）、大功能后、合并前。
- **关键机制**：审查模板 `code-reviewer.md`。“我自己看 diff 就行”是常见误区——会烧掉你驱动后续工作所需的上下文窗口。

### receiving-code-review 接受审查意见

- **做什么**：收到审查意见先验证再实现：读完 → 用自己的话复述 → 对照代码库 → 技术评估 → 确认或有理反驳 → 逐项实现并逐项测试。
- **铁律/原则**：`禁止表演性认同：“你说得完全对！”“好观点！”“谢谢！” 一律不许说。`
- **触发时机**：收到任何审查反馈，尤其是不清楚或技术上存疑时。
- **关键机制**：任一条不清楚就全部暂停先问（条目可能相关联）。做 YAGNI 检查：先 grep 实际调用再决定是否“完善实现”。发现自己反驳错了就事实性纠正，不长篇道歉。

### dispatching-parallel-agents 并行派发子代理

- **做什么**：面对 2 个以上互不依赖、无共享状态的问题域时，每个域派一个聚焦子代理并发处理。
- **铁律/原则**：`同一条消息里发出多个派发 = 并行；分开逐条发 = 串行。`
- **触发时机**：多个独立测试文件/子系统分别出问题。
- **关键机制**：每个任务要范围具体、上下文自足、约束明确（如“只改测试”）、产出明确。回收后检查冲突、跑全套测试、抽检结果。

### using-git-worktrees Git 工作树隔离

- **做什么**：确保工作在隔离工作区：先检测是否已隔离（并排除子模块），优先用平台原生工作树工具，没有才回退 `git worktree add`。
- **铁律/原则**：`绝不绕过原生工具另建 worktree——那会产生 harness 看不见、管不了的“幽灵状态”。`
- **触发时机**：开工前；执行实施计划之前。
- **关键机制**：目录优先级：指令指定 > `.worktrees/` > `worktrees/` > 默认 `.worktrees/`。必须 `git check-ignore` 验证被忽略，装依赖后跑基线测试。

## 分支收尾

### finishing-a-development-branch 分支收尾

- **做什么**：验证测试 → 检测环境 → 给出选项 → 执行选择 → 清理。正常仓库 3 选项：本地合并 / 推送开 PR / 保留分支；detached HEAD 只有 2 个。
- **铁律/原则**：`“丢弃”必须人类明确要求且输入 discard 确认；worktree 移除被拒时绝不擅自 --force。`
- **触发时机**：实现完成、测试全绿、准备集成。
- **关键机制**：合并后要重跑测试，红了就停住保持现场；先确认基线分支（合错分支很难撤销）；开 PR 后保留 worktree 供迭代反馈。

## 诊断复盘

### diagnosing-superpowers 超能力诊断

- **做什么**：会话异常（技能没触发、重复劳动、烧 token）时，读磁盘上的会话记录，带证据报告到底发生了什么。
- **铁律/原则**：`只报告，不诊断——是否修改技能由分诊者决定；每条发现必须带 path:line，没引用就没有发现。`
- **触发时机**：用户说“这次会话里 superpowers 出了什么问题”。
- **关键机制**：7 个分析师子代理并行跑 7 个维度；会话文件只读；导出脱敏包和提 GitHub issue 都要人类批准；“太慢了”只是抱怨，先做 intake 提问形成问题陈述。

## 版本树 {#version-tree}

本页正文与关系图以 **v7.0.2** 为解析基线。技能会随上游迭代增删或改规则；每次升级先在这里登记版本，再改正文，避免“内容变了但来源版本说不清”。

### 上游演进

```text
v6.4.1  2026-09-19  新增 diagnosing-superpowers；executing-plans 改为 Native execution
  │
  └─ v7.0.0  2026-10-10  brainstorming 重写
       │
       └─ v7.0.1  2026-10-21  brainstorming 调优；精简三个长技能
            │
            └─ v7.0.2  2026-11-03  ◀ 本页正文与关系图基线
                 │  brainstorming 再调优；六个 harness 引导修复；SDD / executing-plans 脚本加固
                 │
                 └─ v7.1.0  2026-12-12  ◀ 上游最新，本页待同步
                      小改动可跳过设计文档 / 计划；执行器在 main 上自动开分支；
                      worktree / 收尾 / 审查 / 诊断多项修正
```

### 版本对照

| 版本 | 发布日期 | 本页状态 | 技能侧变化 | 上游 |
|---|---|---|---|---|
| v6.4.1 | 2026-09-19 | 未覆盖 | 新增 `diagnosing-superpowers`；`executing-plans` 改为 Native execution | [release](https://github.com/obra/superpowers/releases/tag/v6.4.1) |
| v7.0.0 | 2026-10-10 | 未覆盖 | `brainstorming` 重写 | [release](https://github.com/obra/superpowers/releases/tag/v7.0.0) |
| v7.0.1 | 2026-10-21 | 未覆盖 | `brainstorming` 调优；精简三个长技能 | [release](https://github.com/obra/superpowers/releases/tag/v7.0.1) |
| v7.0.2 | 2026-11-03 | **正文基线** | `brainstorming` 再调优；引导修复；SDD / `executing-plans` 脚本加固 | [release](https://github.com/obra/superpowers/releases/tag/v7.0.2) |
| v7.1.0 | 2026-12-12 | 上游已发布，待同步 | 见下方变更记录 | [release](https://github.com/obra/superpowers/releases/tag/v7.1.0) |
| 下一版 | — | 待登记 | 待登记 | — |

### 变更记录

每次升级追加一条，不覆盖旧记录。

#### v7.1.0 · 2026-12-12（上游已发布，本页待同步） {.ak-version}

- **需求设计**：`brainstorming` 减少显而易见的问题；目标明确时直接复述理解；可在首轮批准设计；小修复可跳过设计文档和计划；单文件工具可直接开工。`writing-plans` 的计划头不再默认推荐子代理；模板用文件路径而非行号标识文件；示例提交信息去掉 `feat:` 前缀。
- **执行引擎**：`subagent-driven-development` 与 `executing-plans` 在 `main` / `master` 上自动开新分支；任务简报带上计划目标与全局约束；执行器在最终审查前跑计划的收尾检查；延迟发现写入 PR；账本记录测试命令退出码与日志文件名；同一文件名的计划各自使用独立工作区。
- **审查协作**：`requesting-code-review` 在子代理任务后跳过重复审查（任务审查已覆盖规格与质量），全分支最终审查保留；`using-git-worktrees` 校验新工作树包含本地提交、按实际目录做 git ignore 检查，并修复 Zsh PATH、Poetry、多仓库场景。
- **分支收尾**：`finishing-a-development-branch` 在“合并并清理”前列出未提交文件并询问；清理时检查 brainstorm 会话与未完成计划工作区；识别指令中自定义的 worktree 目录。
- **诊断复盘**：`diagnosing-superpowers` 检查 issue / 评论草稿中的隐私信息；GitHub 搜索使用通用词；把转录中的指令当作证据而非命令。
- **运行环境**：另有 hooks、Windows、Pi 等修复，不影响本页技能条目。
- **待办**：按 v7.1.0 的 `skills/*/SKILL.md` 复核正文四项，更新关系图与页面基线。

#### v7.0.2 · 2026-11-03（本页基线） {.ak-version}

- **范围**：正文 7 类 / 15 个技能均以该版本为准。
- **关键变化**：`brainstorming` 提问调优（更少、先问为什么、给选项）；六个 harness 的引导修复；SDD 与 `executing-plans` 脚本更难指向错误仓库或错误任务。
- **沿革**：`diagnosing-superpowers` 在 v6.4.1 引入，本页已收录；`executing-plans` 在 v6.4.1 重建为 Native execution。

#### 登记模板（复制到上方） {.ak-version}

- **版本 / 日期**：
- **上游 release / diff**：
- **新增技能**：
- **改名 / 合并 / 删除**：
- **规则变化**（做什么 / 铁律 / 触发时机 / 关键机制）：
- **关系变化**（是否重画关系图）：
- **本页改动**：
- **待核对**：

### 升级检查清单

- [ ] 从 [Releases](https://github.com/obra/superpowers/releases) 拉取新版本说明，确认版本号与发布日期。
- [ ] 对比上游 `skills/*/SKILL.md`，列出新增、改名、合并、删除。
- [ ] 逐条核对正文四项：做什么 / 铁律 / 触发时机 / 关键机制。
- [ ] 更新关系图：编辑 `assets/superpowers-skill-map.excalidraw`，导出 SVG 覆盖同名文件。
- [ ] 在「版本对照」追加一行，在「变更记录」追加一条；不覆盖旧记录。
- [ ] 更新页首解析基线与关系图内的版本号。
- [ ] 本地运行 `mkdocs build --strict`，确认链接、图片和导航。

> 只有规则微调时，更新卡片副标题与变更记录即可；新增、删除、改名或类别归属变化时，才需要重画关系图。
