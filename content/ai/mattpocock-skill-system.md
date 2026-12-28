---
title: Matt Pocock 技能体系
description: mattpocock/skills 的 4 类 39 个技能：职责、调用方式与关键机制，附技能关系图、四阶段学习路径与版本更新。
---

# Matt Pocock 技能体系

> 上游仓库：[mattpocock/skills](https://github.com/mattpocock/skills) · 本页正文基线：**`a4351dd`**（2026-12-27） · 4 类 / 39 个技能

Matt Pocock 的技能库（Skills For Real Engineers）把日常工程实践压缩成一组**小而可组合、适配任何模型**的 agent 技能，针对四种常见失败模式：**需求没对齐**（先拷问）、**agent 太啰嗦**（共享领域语言）、**代码不工作**（反馈环与 TDD）、**代码库变成泥球**（深模块与架构巡检）。

它和 Superpowers 的强流程门禁不同，首先按「**谁能调用**」切分：**user-invoked** 技能只能由你打字显式触发（如 `/grill-with-docs`），职责是编排；**model-invoked** 技能可以由你或模型在任务匹配时自动取用，承载可复用的纪律。user-invoked 可以调用 model-invoked，但绝不调用另一个 user-invoked。

## 总览

<div class="ak-table" markdown tabindex="0" role="region" aria-label="Matt Pocock 技能总览">

| 类别 | 技能数（调用方式） | 在体系里的位置 |
|---|---|---|
| 工程 | 20（11 user-invoked + 9 model-invoked） | 日常写代码：从想法到上线的主流程、三条入口支线与词汇层 |
| 生产力 | 7（5 user-invoked + 2 model-invoked） | 通用工作流：拷问原语、交接、教学、问卷、写作与文档 |
| 进行中 | 9（8 user-invoked + 1 model-invoked） | 实验性 beta，不进插件、不写上游文档页，可能随时变化或消失 |
| 杂项 | 3（3 model-invoked） | 作者保留但很少用的工具类技能，不在插件里推广 |
| 合计 | **39**（**24 user-invoked + 15 model-invoked**） | `deprecated/` 为空（退役技能直接删除） |

</div>

四类目录分别对应 `skills/engineering`、`skills/productivity`、`skills/in-progress`、`skills/misc`。

## 技能关系图

[![Matt Pocock 技能体系与学习图：四阶段色带覆盖起步配置、想清楚再动手、实现与质量、元技能与写作，标出主流程、入口支线、词汇层与后台支撑](assets/mattpocock-skill-map.svg){ loading=lazy width=1680 height=1540 }](assets/mattpocock-skill-map.svg){ target="_blank" rel="noopener" }

> 图较密：点击图片或[在新窗口打开原图](assets/mattpocock-skill-map.svg)查看细节。图的源文件：[mattpocock-skill-map.excalidraw](assets/mattpocock-skill-map.excalidraw)，用 Excalidraw 打开修改后导出 SVG 覆盖同名文件即可。
>
> 读图：色带 ①–④ = [建议学习路径](#learning-path)的四个阶段；**深色实线边框卡片** = user-invoked（你显式调用，负责编排），**浅色虚线边框卡片** = model-invoked（模型可自动触发，承载纪律）；实线箭头 = 主流程；蓝色虚线 = 审查 / 反馈；红色虚线 = 调试 / 修复；金色虚线 = 词汇层 / 支撑关系。

## 学习路径 {#learning-path}

建议按四个阶段上手：先在仓库里把配置和路由跑通，再练「想清楚」的流程，然后进入实现与质量闭环，最后补元技能。每个阶段里先记**入口技能**（user-invoked），它们负责编排；model-invoked 的技能会在流程中被自动带入，也可以直接点名使用。

### 阶段 1 · 起步与配置

- **`setup-matt-pocock-skills`**：每个仓库运行一次。选定 issue tracker（GitHub / GitLab / 本地 `.scratch/` markdown / 其他自定义），配置 triage 标签词表和 domain docs 布局；产出 `docs/agents/*.md` 以及 CLAUDE.md / AGENTS.md 里的 `## Agent skills` 块。
- **`ask-matt`**：路由。不确定该用哪个技能或哪条流程时先问它；它也会讲清主流程、三条 on-ramps、codebase health、词汇层和阶段边界。

### 阶段 2 · 想清楚再动手

- 从 **`grill-with-docs`** 开始（有仓库时；没有工作目录用 **`grill-me`**）：底层都是 **`grilling`**，一轮一轮把设计树的分支问清楚，每题带推荐答案。`grill-with-docs` 还会就地维护 `GLOSSARY.md` 和 ADR（由 **`domain-modeling`** 驱动）。
- 需要跑起来才能回答的问题走 **`prototype`**：一次性代码验证状态模型或 UI；原型和原会话之间用 **`handoff`** 往返。
- 超出单个会话容量的模糊大工程用 **`wayfinder`**：在 issue tracker 上画决策地图，逐张解决 ticket，地图清晰后**交给 `to-spec`** 而不是直接开工。
- 缺外部事实用 **`research`**（背景代理查一手资料）；缺口在别人脑子里用 **`to-questionnaire`**。
- 结论汇总成 **`to-spec`**（综合当前对话，不再访谈），再拆成带阻塞边的 **`to-tickets`**。

### 阶段 3 · 实现与质量

- 从 ticket 开工：**`implement`**（每次一张 ticket，来自 spec 或工单）或 **`implement-spec`**（整份 spec 在单条 integration branch 上，把 ticket 当任务图并发跑子代理）。外部来的 issue / PR 先用 **`triage`** 分诊成 `ready-for-agent` 的 brief，再交给 `implement`。
- 循环内用 **`tdd`**：红 → 绿，一次一个垂直切片，测试只写在预先同意的 seam。硬 bug 或性能回归用 **`diagnosing-bugs`**：先建紧反馈环，没有红色可复现命令就不准假设。
- 设计模块时查 **`codebase-design`** 的深模块词汇；定期用 **`improve-codebase-architecture`** 巡检 deepening 机会，挑一个回到 `grill-with-docs`。
- 收尾：**`code-review`**（Standards + Spec 两轴并行审查）→ **`pr`**（最小可视化 + 证据 + 合并风险）→ **`retro`**（只改 agent 的环境，不改代码）。

### 阶段 4 · 元技能与写作

- 写给 agent 的文档读 **`writing-for-agents`**（context pointer、信息层级、修剪）。写作三件套：**`writing-fragments`**（explore，挖碎片）→ **`writing-beats`** 或 **`writing-shape`**（两条 exploit 路线）。学习用 **`teach`**。
- 协作与纠偏：**`handoff`**、**`claude-handoff`**、**`wait-what`**、**`wizard`**。
- 实验（in-progress）：**`loop-me`**、**`chief-of-staff`**、**`software-factory`**、**`perfect-docs`**、**`setup-ts-deep-modules`**。
- 工具类（misc）：**`git-guardrails-claude-code`**、**`migrate-to-shoehorn`**、**`scaffold-exercises`**。

## 主流程与分支

`ask-matt` 把库里的技能画成一条主流程、三条 on-ramps、独立的 codebase health、底层词汇层和通用阶段边界：

- **主流程（idea → ship）**：`grill-with-docs` →（需要可运行答案时经 `handoff` 往返 `prototype`）→ `to-spec` → `to-tickets` → `implement` 或 `implement-spec` →（`tdd` 贯穿）→ `code-review` → `pr` → `retro`。
- **上下文卫生**：步骤 1–3 保持在一个不中断的上下文窗口里（直到 `to-tickets` 之后再清），让拷问、spec、tickets 建立在同一份思考上；之后每张 `implement` 从 ticket 和 spec 重新上路。注意 smart zone（约 150k tokens）；`/retro` 在它所回顾的会话里运行。
- **入口支线 1 · `triage`**：issue / 请求堆积时用；只处理**不是你创建**的（bug 报告、外部请求、外部 PR），`to-tickets` 产出的 ticket 已经 agent-ready，不要 triage。
- **入口支线 2 · `diagnosing-bugs`**：难 bug、间歇性 flake、两个已知好状态之间潜入的回归。修完在同一会话跑 `retro`；若发现缺少能锁死 bug 的好 seam，转 `improve-codebase-architecture`。
- **入口支线 3 · `wayfinder`**：比一个会话还大的迷雾工程。它会对话、原型、调研、任务类 ticket 逐张解决，产出**决策而非交付**；路线清晰后并入 `to-spec`（别直接接 `implement`）。
- **Codebase health**：`improve-codebase-architecture` 随时可跑：找出 deepening 候选，展示为 HTML 报告；选中一个即生成一个想法，带回主流程的 `grill-with-docs`。`codebase-design` 是设计工作台。
- **词汇层（bottom）**：`domain-modeling` 管领域语言（`GLOSSARY.md`、ADR），`codebase-design` 管模块形状（module / interface / depth / seam / adapter / leverage / locality）；其他技能按需引用它们。
- **阶段边界**：两个阶段之间五选一：`Continue`、`/clear`、`/handoff`（换新 harness、换目录、交给同事、分叉侧任务）、subagent、`/compact`（默认，最后才考虑）。详见上游 `skills/engineering/ask-matt/PHASE-BOUNDARIES.md`。

## 工程技能（Engineering）

### User-invoked

#### ask-matt 技能路由

- **做什么**：根据你描述的情况推荐该用的 skill 或 flow；是仓库里所有 user-invoked 技能之上的路由器。
- **调用方式**：user-invoked，只能显式调用。
- **关键机制**：推荐前必须先读对应 `SKILL.md`，摘要只作导航；它定义主流程、on-ramps、codebase health、词汇层与阶段边界五棵树。

#### setup-matt-pocock-skills 一次性仓库配置

- **做什么**：为工程技能配置仓库前提：issue tracker、triage 标签词表、domain docs 布局。
- **调用方式**：user-invoked；首次使用其他工程技能之前，每个仓库跑一次。
- **关键机制**：先探查现状（remote、CLAUDE.md/AGENTS.md、`GLOSSARY.md`、`docs/adr/`、`.scratch/`、triage 是否安装）再逐节确认；写 `docs/agents/issue-tracker.md`、`domain.md`、`triage-labels.md`，并在 CLAUDE.md / AGENTS.md 写入 `## Agent skills` 块（已有 CLAUDE.md 就绝不新建 AGENTS.md）。

#### grill-with-docs 带文档的拷问

- **做什么**：一场针对计划或设计的持续拷问，同时顺手把决策写成文档。
- **调用方式**：user-invoked（有工作目录/仓库时用它）。
- **关键机制**：技能正文只有一句：调用 `grilling` + `domain-modeling`。和 `grill-me` 同一套拷问原语，但会就地更新 `GLOSSARY.md` 与 ADR，留下纸质记录，因此有仓库时严格优于 `grill-me`。

#### to-spec 对话转 spec

- **做什么**：把当前对话的上下文与代码理解综合成一份 spec 并发布到 issue tracker。
- **调用方式**：user-invoked；不再访谈用户，只做综合。
- **关键机制**：先探查仓库，沿用领域词汇并尊重相关 ADR；先草拟测试 seams 并与用户确认（优先既有、尽可能高、理想只有一个）；按模板写 Problem Statement / Solution / User Stories / Implementation Decisions / Testing Decisions / Out of Scope / Further Notes；发布后打 `ready-for-agent` 标签。模板不放具体文件路径或代码片段（例外：原型产出的决策密集片段）。

#### to-tickets 拆 tracer-bullet tickets

- **做什么**：把计划、spec 或当前对话拆成一组**垂直切片** ticket，每张声明阻塞它的 ticket（blocking edges），发布到配置好的 tracker。
- **调用方式**：user-invoked。
- **关键机制**：每片贯穿 schema / API / UI / 测试各层、可独立演示或验证、能塞进单个新鲜上下文窗口；先做 prefactor；宽重构是例外，走 expand–contract（先加新形式、分批迁移、再删旧形式）。草拟成编号列表向用户确认粒度与阻塞边后，再按依赖顺序发布：本地写 `.scratch/<feature-slug>/issues/<NN>-<slug>.md`（一 ticket 一文件），真实 tracker 用原生的阻塞关系并打 `ready-for-agent`。

#### implement 按工单实现

- **做什么**：按用户给的 spec 或 tickets 实现工作。
- **调用方式**：user-invoked。
- **关键机制**：从 tracker 取 ticket（及其 spec）并报出标题；在预先同意的 seams 上调用 `tdd`；经常跑 typecheck、经常跑单个测试文件、最后跑全量测试；完成后提交到当前分支，再调用 `code-review` 审查并把修复提交在顶部。

#### implement-spec 整份 spec 并发实现

- **做什么**：把 `/to-spec` + `/to-tickets` 的产物在一条 integration branch 上全部实现。
- **调用方式**：user-invoked。
- **关键机制**：tickets 不是步骤清单而是**任务图**，始终存在可抓取的 frontier；所有动手工作（含调试）交给全新上下文的子代理，通信以 context pointers 为主（指向 spec、ticket、研究笔记、commit），不复制信息。每个 ticket 一个 implementer 子代理（各自 worktree + 分支，确认基于 integration branch，调 `tdd`，合并 integration tip 后交回），merger 子代理负责合入；frontier 变化即再派发，最大化并发；全部完成后对 integration branch 跑 `code-review`，单个子代理修完所有问题；最后整理 draft PR 或按 tracker 方式关单，并清理 worktree。

#### wayfinder 超大工程的决策地图

- **做什么**：为超出单个会话的巨大模糊工作，在 issue tracker 上建立共享**地图**，逐张解决**决策 ticket**，直到通往目的地的路清晰。
- **调用方式**：user-invoked。
- **关键机制**：地图是一张 `wayfinder:map` issue，子 ticket 带 `wayfinder:<type>`（research / prototype / grilling / task）；每次会话最多解决一张 ticket（research 例外）；认领 = 把自己设为 assignee；阻塞用 tracker 原生依赖关系在 UI 里可视化 frontier；地图是索引不是仓库，决策住在 ticket 里；`Not yet specified` 记「战争迷雾」，`Out of scope` 记划出范围的工作；一切用名字指代（不用裸编号）；默认**产出决策不产出交付**，清晰后交 `to-spec`。

#### improve-codebase-architecture 架构巡检

- **做什么**：扫描代码库寻找 **deepening opportunities**（把浅模块变深的重构），以自包含 HTML 报告呈现，再对选中的候选走拷问。
- **调用方式**：user-invoked。
- **关键机制**：先定范围（优先近期热点）并读 `GLOSSARY.md` / ADR，派新鲜上下文子代理探索；用 `codebase-design` 的词汇（module / interface / depth / seam / adapter / leverage / locality）和 deletion test；报告写到系统临时目录（不进仓库），用 Tailwind + Mermaid CDN，每候选含 Files / Problem / Solution / Benefits / before-after 图 / 推荐强度徽章（Strong / Worth exploring / Speculative），结尾给首选建议；**先不提接口**，用户选定后调用 `grilling` + `domain-modeling`，过程中就地更新 glossary 和 ADR。

#### triage 分诊状态机

- **做什么**：把 issue 和外部 PR 推进一个小型分诊状态机：分类、验证、必要时拷问、写出 agent 可直接开工的 brief。
- **调用方式**：user-invoked。
- **关键机制**：2 个类别角色（`bug` / `enhancement`）+ 5 个状态角色（`needs-triage`、`needs-info`、`ready-for-agent`、`ready-for-human`、`wontfix`）；外部 PR 视为「附带代码的 issue」。流程：收集上下文（做冗余检查、查 `.out-of-scope/` 先前的拒绝）→ 给分类/状态建议 → **验证说法**（复现 bug / checkout PR 跑测试）→ 必要时 `grilling` + `domain-modeling` → 落地（`ready-for-agent` 写 agent brief、`needs-info` 写 triage notes、`wontfix` 按原因关闭或写入 `.out-of-scope/`）；所有评论以 AI 声明开头。

#### retro 会话复盘

- **做什么**：对一次 coding session 做回顾，只提**agent 环境**的改进，不改代码。
- **调用方式**：user-invoked；默认回顾当前会话。
- **关键机制**：先调 `writing-for-agents` 拿写作规范，再读会话一手材料；候选类别：导航指针、自动检查（仓库没有 guardrail 本身就是发现；机械违规→确定性检查，只有判断类才写进 `CODING_STANDARDS.md`）、全局 AGENTS.md、工具经济性、no-ops、信息获取；按严重度呈现。背景原则：实现代理上下压力最大，审查代理最小，所以标准由审查代理施加。

### Model-invoked

#### prototype 一次性原型

- **做什么**：写一次性代码回答一个设计问题：状态 / 逻辑是否顺手，或界面该长什么样。
- **调用方式**：model-invoked（用户或模型都可触发）。
- **关键机制**：先选分支：logic（单 HTML 文件，双击可跑）或 UI（一条命令启动、可切换多个差异很大的界面变体）；规则：第一天就明确标成 prototype 且放在将要使用的位置附近、一条命令可跑、默认不持久化、跳过打磨、每次操作后暴露完整状态。结束时把验证过的决策折叠进真实代码，原型本身作为一手资料提交到 `prototype/<name>` 分支（不并入 main），并在实现 issue 上留指针。

#### diagnosing-bugs 硬 bug 诊断循环

- **做什么**：难 bug 与性能回归的纪律化诊断：建反馈环 → 最小化 → 假设 → 插桩 → 修复 → 回归测试。
- **调用方式**：model-invoked（用户说 diagnose / debug 或报告坏了、抛错、失败、变慢时）。
- **关键机制**：六阶段。① 建紧反馈环（失败测试、curl、CLI、无头浏览器、重放 trace、临时 harness、fuzz、bisect、差分、最后才 HITL 脚本；完成标准 = 一条已跑过的、对**这个** bug 会变红的、确定、秒级、agent 可跑的命令）② 复现并最小化到每个元素都承重 ③ 提 3–5 个可证伪的排序假设并先展示给用户 ④ 每次只改一个变量插桩，debug 日志打唯一前缀 ⑤ 先写回归测试再修；**没有正确 seam 本身就是发现** ⑥ 清理插桩、重跑原始复现、在 commit 里写明正确的假设。输出前必须脱敏。

#### research 背景调研

- **做什么**：把阅读跑腿交给背景代理：针对高可信一手来源调查一个问题，并把发现写成仓库里的 Markdown 文件。
- **调用方式**：model-invoked（在后台运行，不阻塞当前会话）。
- **关键机制**：fresh context window 的背景代理执行；只信 primary sources（官方文档、源码、规范、第一方 API），每条主张追到拥有它的来源并标注引用；写到仓库已有笔记的位置（没有就选合理位置并说明）。

#### tdd 测试驱动开发

- **做什么**：红 → 绿循环的参考手册：什么算好测试、测试写在哪、反模式、循环规则。
- **调用方式**：model-invoked；也可被 `implement` / `implement-spec` 驱动。
- **关键机制**：好测试通过**公共接口**验证行为、读起来像规格、重构后仍存活；测试只写在**预先同意的 seam**（写测试前先列出 seam 并让用户确认，并附「能抓到什么 / 漏掉什么」）；四个反模式：implementation-coupled、tautological（断言用与实现相同方式重算期望值）、mock drift（mock 行为偏离真实依赖）、horizontal slicing（先写全部测试再写实现）；循环规则：red before green、一次一片垂直切片、重构不属于循环（归 `code-review`）。附 `tests.md`、`mocking.md`；接口形状有疑问时引用 `codebase-design`。

#### domain-modeling 领域建模

- **做什么**：在设计中主动构建并打磨项目的领域模型：挑战术语、用边界场景施压、决策成形即写下来。
- **调用方式**：model-invoked（不只是读 glossary，而是改变模型时）。
- **关键机制**：与 glossary 冲突立即指出；模糊或过载的词（如「account」）提出精确的规范术语；用具体场景测试边界；与代码交叉核对；术语确定即就地更新 `GLOSSARY.md`（纯术语，不含实现细节）；ADR 只在三条件同时满足时才提议：**难逆转 + 无上下文会令未来读者惊讶 + 是真实取舍的结果**；支持单 / 多 bounded context（`GLOSSARY-MAP.md`）。附 `GLOSSARY-FORMAT.md`、`ADR-FORMAT.md`。

#### codebase-design 深模块设计

- **做什么**：设计深模块的共享纪律与词汇：大量行为藏在小型接口之后，放在干净的 seam 上，通过接口测试。
- **调用方式**：model-invoked（也作为 `tdd`、`improve-codebase-architecture`、`setup-ts-deep-modules` 的词汇层）。
- **关键机制**：固定术语 Module / Interface / Implementation / Depth / Seam / Adapter / Leverage / Locality，不用 component、service、API、boundary。原则：depth 是接口的属性；**deletion test**（删掉它复杂度消失 = 直通层，复杂度在 N 个调用方重现 = 有价值的深模块）；**接口即测试面**；一个 adapter 只是假设 seam，两个才是真 seam。可测试性三招：依赖传入、返回结果不做副作用、接口小。附 `DEEPENING.md`、`DESIGN-IT-TWICE.md`（并行子代理设计多个差异很大的接口再比较）。

#### code-review 双轴代码审查

- **做什么**：以固定点为基准做两轴审查：**Standards**（是否符合仓库文档化的编码标准，外加 Fowler 坏味道基线）与 **Spec**（是否忠实实现原始 issue / spec）。
- **调用方式**：model-invoked（审查分支、PR、进行中的改动，或「review since X」）。
- **关键机制**：两轴各起一个并行子代理，fresh context，互不污染；先验证固定点与 diff 非空再派发；Standards 规则：仓库标准覆盖坏味道基线，坏味道永远是带标签的 Heuristic，跳过工具已能强制的东西；Spec 子代理缺 spec 时跳过并说明。汇总时两节原文呈现、**不合并、不跨轴排序**，只各给一句本轴合计与最严重项。

#### pr 写 PR 正文

- **做什么**：规定 PR 正文的形状（改编自 Dex Horthy / Humanlayer 的 show-me）。
- **调用方式**：model-invoked（agent 写 PR 正文时自动取用）。
- **关键机制**：三段式：**Summary**（让改动清楚的最小可视化：伪代码、调用树、组件树、文件树、Mermaid、diff 或代码块）；**Evidence**（Before / After 截图或测试输出）；**Merge Danger**（单向门还是双向门 + 一词描述的 Blast Radius）。不写前言，沿用 `GLOSSARY.md` 的领域语言。

#### wizard 人工步骤向导

- **做什么**：生成交互式 bash 向导，陪人逐步完成只有人才能做的步骤：基础设施 provisioning、凭据 / CI secrets、不熟悉的第三方控制台、一次性迁移或切换。
- **调用方式**：model-invoked；agent 自己能做的不要用它。
- **关键机制**：向导 = 打开每个 URL、说明点哪里复制什么、捕获值、写入 `.env` / GitHub secrets、每步确认并显示剩余阶段。基于 `template.sh` 库（阶段进度、确认门、跨平台开 URL 含 WSL、隐藏输入、幂等 `.env` 合并、`gh secret` / `gh var`）——`STAGES` 标记以上的库代码永不手改，只写阶段。流程：圈定步骤与值 → 映射每步精确路径（不知道就查，不编造）→ 基于模板写 stages → `bash -n` / shellcheck + 静态追踪验证。默认为一次性，除非用户要可重复的 setup 路径才提交。

## 生产力技能（Productivity）

### User-invoked

#### grill-me 无状态拷问

- **做什么**：一场不留文档的持续拷问，用来打磨计划或设计。
- **调用方式**：user-invoked。
- **关键机制**：技能正文只有一句：调用 `grilling`。与 `grill-with-docs` 同一套原语，但无状态、不写 `GLOSSARY.md`、不留 ADR；适合没有工作目录的场景，有仓库时改用 `grill-with-docs`。

#### handoff 交接文档

- **做什么**：把当前对话压缩成交接文档，供另一个代理接手。
- **调用方式**：user-invoked；`argument-hint` 询问下一会话的用途。
- **关键机制**：写到操作系统临时目录（`$TMPDIR` / `/tmp` / `%TEMP%`），不写当前工作区；开头写日期时间并提醒下一个代理「所有断言当时为真，但状态可能已变，行动前先核对分支/PR/issue」；包含「suggested skills」小节；不重复 spec / ADR / issue / commit 里已有的内容，改为引用路径或 URL；脱敏。

#### teach 多会话教学

- **做什么**：把当前目录当有状态的教学工作区，跨多个会话教用户一个新技能或概念。
- **调用方式**：user-invoked（`argument-hint`：想学什么）。
- **关键机制**：工作区包含 `MISSION.md`（为什么学）、`RESOURCES.md`、`reference/*.html`（速查）、`learning-records/*.md`（决策记录式学习记录）、`lessons/*.html`（主单元，自包含、短、美、可快速完成）、`assets/`（可复用组件）、`NOTES.md`。理念：知识（高信任资源，**只引用本会话打开的 URL**）+ 技能（交互式反馈环）+ 智慧（引入社区）；区分 fluency 与 storage strength，用 retrieval、spacing、interleaving 设计课程；在最近发展区出题；测验答案等长且正确选项位置打散。

#### to-questionnaire 生成问卷

- **做什么**：把一个用户无法独自回答的决策变成给某个人的 Markdown 问卷，可异步填写或会议里一起填。
- **调用方式**：user-invoked。
- **关键机制**：**拷问「发送」而不是主题**：只访谈用户能回答的部分——收件人是谁（角色、专长、与用户关系）、用户需要拿回什么具体决策或事实；问题瞄准收件人知道而用户不知道的缺口；按重要性排序，每题一个想法、直接附回答占位，必要时加一行「为什么重要」；写成 `to-questionnaire-<slug>.md` 到当前目录。

#### wait-what 没听懂就重讲

- **做什么**：一条纠偏指令：刚才那条消息没听懂，请重新讲一遍。
- **调用方式**：user-invoked（任何会话、任何技能中途都能用）。
- **关键机制**：要求 agent 给出上下文、用 ASD-STE100 简化技术英语、使用 `GLOSSARY.md` 的通用语言（多上下文按 `GLOSSARY-MAP.md` 找对那份）重讲；事后补救，`grill-with-docs` 是事前的根治。

### Model-invoked

#### grilling 拷问原语

- **做什么**：就一个计划、决策或想法持续拷问用户，直到形成共识。
- **调用方式**：model-invoked；是 `grill-me`、`grill-with-docs`、`triage`、`wayfinder`、`improve-codebase-architecture`、`loop-me` 共用的可复用访谈原语。
- **关键机制**：把问题看成**设计树**；按**轮次**推进：每一轮只问 **frontier**（所有前置已定、现在就能问的问题），编号 + 每题附推荐答案，问法让「yes」= 接受推荐；用户回答后再计算下一轮 frontier；**事实是 agent 的活**（派子代理查），**决策归用户**（给出并等待）；frontier 为空且用户确认达成共识之前不得动手。

#### writing-for-agents 写给 agent 的文档

- **做什么**：写任何 agent 会消费的文档的参考：skill、AGENTS.md / CLAUDE.md、被指针引用的文档。
- **调用方式**：model-invoked（也是 `retro` 的前置）。
- **关键机制**：核心概念：**context pointer**（写于上下文中的指针，措辞决定触达率；前置核心词、每个分支一个触发词、删掉正文已承载的身份信息）；两种负载（**context load** 常驻成本 vs **cognitive load** 人的索引成本）；信息层级（in-file step → in-file reference → disclosed reference），渐进披露与共置，反模式是 sprawl；每个步骤要有**完成标准**（清晰度 + 要求强度）；在序列会让代理抢跑时按序列拆分；**leading words**（用预训练里已有的紧凑概念做锚点）与正面提示（避免用否定句把禁止行为拉进上下文）；修剪四原则：单一真相源、环境即真相源（文档不要缓存一行命令能查到的内容）、相关性、逐句排查 no-ops。写 skill 时另读 `SKILL-MECHANICS.md`。

## 进行中技能（In Progress）

上游把 in-progress 标为 beta：**不进插件、不进顶层 README 的文档页、可能无预警变化或消失**。需要时单独安装：`npx skills@latest add mattpocock/skills --skill=<name>`。

#### chief-of-staff 幕僚长

- **做什么**：把活委派给全新上下文的后台子代理，自己保持空闲陪用户；并把学到的东西记进带日期的 wiki，让下一个会话接得上。
- **调用方式**：user-invoked。
- **关键机制**：子代理用 context pointers 下达（wiki 页、研究笔记、commit、issue、文件）+ 目标 + 已排除项 + 范围；回报只讲结果、待用户决定的事和会改变行动细节的信息。记忆是 wiki（`index.md` 索引 + 每页一件事 + 互链 + 来源只引用不复制），三种操作：Ingest / Query / Lint；**写历史不写现在**：每条断言带日期或 commit，变更时追加新断言并标注旧断言被取代。约每五个子代理会话跑一次 retro；遇到摩擦就提议改环境（受约束的接口、数据源、修根因而非绕过），且每个改动都先作为提议。

#### claude-handoff 后台代理接手

- **做什么**：把当前会话交给一个全新的后台代理，立即接着干。
- **调用方式**：user-invoked。
- **关键机制**：写交接摘要到系统临时目录，再用 `claude --bg --name "<描述性名字>" -- "$(cat <summary>)"` 启动；必须给描述性 `--name`；摘要含「suggested skills」、不重复已有 artifact、脱敏。

#### loop-me 工作流规格拷问

- **做什么**：以「工作流」为唯一产出，做有状态的 grilling，为用户的重复模式写规格。
- **调用方式**：user-invoked（可带一个要设计的工作流，或去发现一个）。
- **关键机制**：**loop 视角**：把生活看成循环套循环（职业、一周、早晨、某个重复活动），找到值得委派的循环；工作流 = 一个 loop 的规格，存 `workflows/*.md`，`NOTES.md` 记录用户世界与术语。共享词汇：Trigger（事件或时间表，事件触发通常更高效）、Checkpoint（人在环校验/决策点）、Push right（尽量推迟到最大工作完成之后，一次问清）、Brief（决策就绪的摘要而非原始输出）。**完成标准**：实现者 agent 无需再问任何问题；不强制任何结构（不一定需要 AI、checkpoint 或排期）。

#### perfect-docs 文档站目标态

- **做什么**：库文档站的目标态与审计清单，也用于决定某段文档该放哪或加自动检查保证文档与代码一致。
- **调用方式**：frontmatter 未设 `disable-model-invocation`，偏好 model-invoked（与上游 industry 目录惯例一致）。
- **关键机制**：固定词汇（Learn / Quick start / Mode / Guide / Reference / Concept / **Learning graph**（概念为节点、A→B 表示 B 必须先懂 A，无环）/ Forward mention / Home / Entry / Aside / Fold）。三个 section 各拥有一种事实：Learn 讲概念与学习顺序、Guides 讲任务步骤与选择、Reference 每个公开导出一个条目；一个事实只有一个 home。Learning graph 无环意味着不能有任何 forward mention。五项 CI 自动检查：examples（代码块用编译器按当前源码校验）、coverage（每个公开导出都有条目）、cross-links、links、redirects；机器查不了的（顺序、开场问题、文风）归 style review。附六份主题文件。

#### setup-ts-deep-modules TypeScript 深模块边界

- **做什么**：在 TypeScript 仓库接入 dependency-cruiser，让每个 package 成为深模块：根文件是入口（公开），子目录里的实现私有。
- **调用方式**：user-invoked。
- **关键机制**：四条 error 级规则：入口边界（包外只能 import 该包根文件）、包内自由、测试只走入口（`<pkg>/tests/` 只能 import 入口和本包 tests fixtures）、禁止循环依赖。入口点不是 barrel（可以有多个小入口，鼓励隐藏实现，不鼓励 re-export 整棵子树）。步骤：检测包管理器 / 包根 / 既有配置 → 安装 → 写 `.dependency-cruiser.cjs`（设 `PACKAGES_ROOT`）→ 加 `lint:boundaries` 并入 umbrella check → 脚手架 `example` 包 → **证明规则会咬**（通过 → 故意 deep import 必须失败 → 撤销后再通过）→ 写 `<packages-root>/README.md` 并从 CLAUDE.md / AGENTS.md 加一行指针；先调用 `codebase-design` 拿词汇。

#### software-factory 软件工厂设计语言

- **做什么**：设计「软件工厂」（把 ticket、PR 和排期变成已合并代码并部署的 agent 系统）的共享语言与设计方法。
- **调用方式**：user-invoked（与 grilling 会话搭配使用）。
- **关键机制**：只使用固定术语：Task / Trigger / Run（一次任务执行，黑盒，不等人）/ Runner（一次性机器）；服务槽位 Ticket tracker（人的界面）/ Ticket source / Git host / Orchestrator / Observability platform（可选）。设计两半：services（每个槽位选产品，附四份选型调研文件）+ tasks。**Start slow**：每个 trigger 都是加速器，三个刹车是自动检查、自动审查、人工审查；一次只加一个自动 trigger 并先节流（如十张 bug 报一张、每天一次），给每个 run loop 设重试上限。每个任务回答五问：什么触发、做什么读写哪些服务、接下来触发什么、人在哪里重新进入、什么阻止两个 run 做同一件事。

#### writing-beats 写作（exploit）：beat 旅程

- **做什么**：把原料 markdown 组装成一段一段的「beat」旅程（choose-your-own-adventure 风格）。
- **调用方式**：user-invoked。
- **关键机制**：exploit：探索已结束、原料堆固定，承诺一条路径并从中取料。先定**前置概念**（读者入场就懂什么）；每个 beat 只能依赖已 grounded 的概念，并负责 grounding 新概念（概念不是词）；先给 2–3 个候选起始 beat，用户选定后**只写这一个 beat**并停下；回读文件，再给 2–3 个可到达的候选下一 beat（注明各自 grounding 什么）；循环直到自然结束；原料堆是采石场，允许剩料；边写边追加，保留用户编辑。

#### writing-fragments 写作（explore）：碎片挖掘

- **做什么**：纯 explore：用持续拷问从用户身上挖写作碎片，不碰结构。
- **调用方式**：user-invoked。
- **关键机制**：碎片 = 可能进入最终文章的任意文字（金句、主张 + 理由、vignette、半成品想法、引用、观察列表、抱怨、**leading word**），只要作者自己看得懂；无阶段、无大纲、无标题层级；持续追加到单个 markdown 文件（首个 H1 工作标题，碎片间用 `---` 分隔，不排序、无标签），从用户说的第一句话开始记，静默追加；每次写前重读磁盘，只追加不覆写。

#### writing-shape 写作（exploit）：逐段塑形

- **做什么**：把原料文件（只读）塑形成一篇独立文章，一个段落一个段落来。
- **调用方式**：user-invoked。
- **关键机制**：exploit：原料已定，承诺一个结构去开采；先定前置概念；给 2–3 个暗示不同论点/角度的开头让用户选；之后每次问「给定这个开头，读者接下来需要听到什么？」，并公开辩护格式选择（prose vs list、inline vs callout、table vs 重复结构、quote vs 转述、code block vs inline code）；每段商定后立刻追加；原料不够时明确指出缺口。与 `writing-beats` 是两条并行 exploit 路线（逐段塑形 vs beat 旅程）。

## 杂项技能（Misc）

上游说明：这些是作者保留但很少用的工具，不在插件里推广，同样需要单独安装。

#### git-guardrails-claude-code git 护栏

- **做什么**：配置 Claude Code 的 `PreToolUse` hook，在执行前拦截危险 git 命令：`git push`（含 `--force`）、`git reset --hard`、`git clean -f/-fd`、`git branch -D`、`git checkout .`、`git restore .`。
- **调用方式**：model-invoked。
- **关键机制**：先问范围（项目级 `.claude/settings.json` 或全局 `~/.claude/settings.json`），复制 `block-dangerous-git.sh` 并 `chmod +x`，把 hook 合并进既有 `hooks.PreToolUse`（不覆盖其他设置），按需增删模式，最后用 `echo '{"tool_input":{"command":"git push origin main"}}' | <script>` 验证退出码 2 并输出 BLOCKED。

#### migrate-to-shoehorn 迁移到 shoehorn

- **做什么**：把测试文件里的 `as` 类型断言迁移到 `@total-typescript/shoehorn`（只用于测试代码，绝不用于生产代码）。
- **调用方式**：model-invoked。
- **关键机制**：对应关系：`as Type` → `fromPartial()`，`as unknown as Type` → `fromAny()`，`fromExact()` 用于强制完整对象；流程：问清哪些测试文件、是否大对象的局部数据、是否需要故意传错数据 → 安装 → grep 找 `as [A-Z]` → 替换 → 跑 typecheck。来自 Total TypeScript 生态。

#### scaffold-exercises 练习目录脚手架

- **做什么**：创建能通过 `pnpm ai-hero-cli internal lint` 的练习目录结构（section / 练习 / problem / solution / explainer）。
- **调用方式**：model-invoked（AI Hero 课程专用）。
- **关键机制**：`exercises/XX-section-name/XX.YY-exercise-name/{problem,solution,explainer}`，dash-case；每个子目录需要非空 `readme.md`（有代码还需 `main.ts` > 1 行）；默认脚手架 `explainer/`；移动用 `git mv` 保留历史，改后重跑 lint。lint 规则：至少 `problem/`、`explainer/` 或 `explainer.1/` 之一；无 `.gitkeep` / `speaker-notes.md` / 坏链 / `pnpm run exercise` 命令。

## 版本与更新 {#version-updates}

本页正文与关系图以 **`a4351dd`**（2026-12-27）为解析基线。上游没有 Superpowers 式的发布版本号，仓库直接在主分支高频迭代（本基线前十天就有多次技能级改动），所以每次同步以 commit 为基线登记。

### 基线快照

- 上游 commit：`a4351dd7ce7ab86cc94a183efb05abaccbae2470`（2026-12-27，`implement: call tdd before changing behaviour (#1654)`）。
- 目录与数量：`engineering` 20 · `productivity` 7 · `in-progress` 9 · `misc` 3 · `deprecated` 0，共 **39** 个技能。
- 调用方式：**24 user-invoked**（frontmatter 设 `disable-model-invocation: true`）+ **15 model-invoked**（engineering 9、productivity 2、in-progress 1、misc 3）。
- 安装边界：插件只覆盖稳定目录（engineering、productivity）；`in-progress` 与 `misc` 需单独 `--skill=<name>` 安装。

### 安装与更新

- Claude Code：`claude plugin install mattpocock-skills@claude-plugins-official`（默认自动更新）。
- 通用 / 可编辑文件：`npx skills@latest add mattpocock/skills -a <agent>`；更新 `npx skills@latest update`；可按 commit 固定版本（`npx skills@1.10.1 add https://github.com/mattpocock/skills/tree/<full-sha>/... --copy`）。
- 首次配置：每个仓库运行一次 `/setup-matt-pocock-skills`（见 [阶段 1](#learning-path)）。

### 更新核对清单

- [ ] `git fetch` 上游，记录新基线 commit 与日期；对比 `skills/*/` 列出新增、改名、合并、删除。
- [ ] 核对每条卡片的调用方式（frontmatter 是否有 `disable-model-invocation: true`）。
- [ ] 核对数量快照（当前 20 / 7 / 9 / 3，共 39）与 `deprecated/`。
- [ ] 检查 `skills/in-progress/README.md` 与顶层 README：是否有技能毕业、改名或移出。
- [ ] 规则变化时更新对应卡片；阶段归属或主流程变化时重画关系图（编辑 `assets/mattpocock-skill-map.excalidraw`，导出 SVG 覆盖同名文件）。
- [ ] 更新页首基线与本节快照。
- [ ] 本地运行 `mkdocs build --strict`，确认链接、图片和导航。

### 登记模板（复制到上方）

- **基线 commit / 日期**：
- **上游 diff / PR**：
- **新增 / 改名 / 合并 / 删除 / 毕业**：
- **规则变化**（做什么 / 调用方式 / 关键机制）：
- **关系变化**（是否重画关系图）：
- **本页改动**：
- **待核对**：
