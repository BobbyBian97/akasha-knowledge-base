# Akasha 知识图谱 · 整体结构设计

- 日期：2026-12-08
- 状态：已与用户确认（方案：纯 GitHub 静态站，无后端/数据库/本地服务）
- 范围：第一阶段（结构搭建 + 样例内容）

## 1. 背景与目标

构建一个覆盖面广的个人技术知识图谱，覆盖 Java、Python、MySQL、运维等知识领域，以「知识点 + 关系」的结构组织，提供网页浏览、图谱可视化与全文搜索。

**目标**

1. 内容结构化：领域 → 主题 → 知识点，知识点之间建立前置、相关、对比、应用等关系。
2. 纯 GitHub 维护：所有内容与代码存放在 GitHub 仓库，在网页上编辑或提交后自动发布。
3. 零运维：无数据库、无后端服务、无本地运行依赖，托管在 GitHub Pages。
4. 可扩展：新增领域/主题只改配置，新增知识点只加 Markdown 文件。

**非目标（本阶段不做）**

- 用户系统、评论、后端 API、数据库
- RAG 智能问答
- 大规模内容生产（作为下一阶段独立任务）
- 移动端 App
- 动画编辑器 / Manim 等生成流水线（可离线制作素材后提交）

## 2. 总体架构

```text
┌────────────────────────────── GitHub 仓库 ──────────────────────────────┐
│  ontology/*.yaml    content/**/*.md    site/（前端源码）   tools/build.py │
│         │                  │                  │                │        │
│         └──────────┬───────┘                  │                │        │
│                    ▼                          │                │        │
│         push 到 main → GitHub Actions ────────┴────────────────┘        │
│                    │                                                    │
│                    ▼                                                    │
│   build.py：校验内容 → 生成 nodes/edges/search → 组装 _site/             │
│                    │                                                    │
│                    ▼                                                    │
│              GitHub Pages（纯静态托管）                                   │
└─────────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
        浏览器端：hash 路由 + Markdown 渲染 + Cytoscape 图谱 + Fuse 搜索
```

内容维护闭环：**GitHub 网页编辑/新建 Markdown → 提交 → Actions 自动构建 → 线上生效**。

## 3. 仓库结构

```text
akasha-knowledge-base/
├── content/                          # 唯一内容源
│   └── <domain>/<topic>/
│       ├── <concept>.md
│       └── assets/                   # 可选：该主题的图片/动画资源
├── ontology/
│   ├── domains.yaml                  # 领域 → 主题树
│   └── relations.yaml                # 关系类型定义
├── site/                             # 前端源码（构建时整体复制）
│   ├── index.html
│   └── assets/
│       ├── app.js                    # 路由、页面渲染、数据加载
│       ├── graph.js                  # 图谱视图
│       ├── anim.js                   # 分步动画播放器
│       ├── style.css
│       └── vendor/                   # cytoscape / marked / dompurify / fuse 本地副本
├── tools/
│   └── build.py                      # 校验 + 生成索引 + 组装 _site/
├── .github/workflows/deploy.yml
├── docs/superpowers/specs/           # 设计文档
├── _site/                            # 构建产物（gitignore）
└── README.md
```

- `content/` 与 `ontology/` 是唯一事实来源；`_site/` 不提交。
- 文件名使用 ASCII kebab-case，标题用中文写在 front matter 中。

## 4. 知识本体

### 4.1 层级

- **Domain（领域）**：一级分类，如 Java、Python、MySQL、运维。
- **Topic（主题）**：领域下的模块，如 JVM、并发、索引。MVP 阶段主题不嵌套。
- **Concept（知识点）**：最小知识单元，对应一个 Markdown 文件。

### 4.2 节点字段

| 字段 | domain | topic | concept | 说明 |
|---|---|---|---|---|
| `id` | ✓ | ✓ | ✓ | 全局唯一，由路径决定 |
| `type` | `domain` | `topic` | `concept` | 节点类型 |
| `title` | ✓ | ✓ | ✓ | 显示名称 |
| `description` | ✓ | ✓ | — | 领域/主题简介 |
| `domain` | — | ✓ | ✓ | 所属领域 id |
| `topic` | — | — | ✓ | 所属主题 id |
| `tags` | — | — | ✓ | 标签数组 |
| `difficulty` | — | — | ✓ | `basic` / `intermediate` / `advanced` |
| `summary` | — | — | ✓ | 一句话摘要（搜索与卡片展示） |
| `order` | 可选 | 可选 | — | 领域/主题排序 |

### 4.3 关系类型

| id | 含义 | 方向 | 来源 |
|---|---|---|---|
| `contains` | 领域含主题、主题含知识点 | 有向 | 由层级自动生成 |
| `prerequisite` | 前置知识 | 有向 | front matter |
| `related` | 相关知识 | 无向 | front matter |
| `compare` | 易混淆/对比 | 无向 | front matter |
| `applies_to` | 应用到某知识点/场景 | 有向 | front matter |

- 无向关系在产物中只保留一条边（按 id 字典序去重）。
- 关系类型在 `ontology/relations.yaml` 中定义名称与展示颜色，前端不硬编码。

### 4.4 ID 规则

- domain：`<domain>`（1 段，如 `java`）
- topic：`<domain>/<topic>`（2 段，如 `java/jvm`）
- concept：`<domain>/<topic>/<concept>`（恰好 3 段，如 `java/jvm/gc`）
- concept 的 `id` 必须与文件路径 `content/<domain>/<topic>/<concept>.md` 完全一致。

### 4.5 本体文件示例

`ontology/domains.yaml`：

```yaml
- id: java
  title: Java
  description: Java 语言、JVM 与生态
  order: 1
  topics:
    - id: jvm
      title: JVM
      description: 内存模型、类加载、垃圾回收
      order: 1
    - id: concurrency
      title: 并发编程
      order: 2
    - id: collections
      title: 集合框架
      order: 3
- id: python
  title: Python
  order: 2
  topics:
    - id: language-basics
      title: 语言基础
      order: 1
    - id: async
      title: 异步编程
      order: 2
    - id: packaging
      title: 依赖与打包
      order: 3
- id: mysql
  title: MySQL
  order: 3
  topics:
    - id: indexing
      title: 索引
      order: 1
    - id: transactions
      title: 事务
      order: 2
    - id: optimization
      title: 性能优化
      order: 3
- id: ops
  title: 运维
  order: 4
  topics:
    - id: linux
      title: Linux
      order: 1
    - id: networking
      title: 网络
      order: 2
    - id: containers
      title: 容器
      order: 3
```

`ontology/relations.yaml`：

```yaml
- id: prerequisite
  title: 前置
  directed: true
  color: "#e76f51"
- id: related
  title: 相关
  directed: false
  color: "#457b9d"
- id: compare
  title: 对比
  directed: false
  color: "#e9c46a"
- id: applies_to
  title: 应用
  directed: true
  color: "#2a9d8f"
```

`contains` 由构建器自动生成，颜色在前端按类型取默认值。

## 5. 内容文件规范

### 5.1 front matter 字段

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | ✓ | 与相对路径一致 |
| `title` | ✓ | 中文标题 |
| `domain` | ✓ | 领域 id |
| `topic` | ✓ | 主题 id |
| `tags` | ✓ | 数组，可为空 |
| `difficulty` | ✓ | `basic` / `intermediate` / `advanced` |
| `summary` | ✓ | 一句话摘要，建议 ≤ 60 字 |
| `relations` | 可选 | 见下 |
| `relations.prerequisite` | 可选 | concept id 数组 |
| `relations.related` | 可选 | concept id 数组 |
| `relations.compare` | 可选 | concept id 数组 |
| `relations.applies_to` | 可选 | concept id 数组 |

### 5.2 示例

`content/java/jvm/gc.md`：

```markdown
---
id: java/jvm/gc
title: JVM 垃圾回收
domain: java
topic: jvm
tags: [GC, 内存管理]
difficulty: intermediate
summary: JVM 如何识别与回收不再使用的对象，以及常见收集器。
relations:
  prerequisite: [java/jvm/memory-model]
  related: [java/jvm/runtime-data-area]
  compare: [java/jvm/class-loading]
---

## 核心问题

垃圾回收解决的是「哪些内存可以回收」与「何时、如何回收」两个问题。

## 判定算法

- 引用计数
- 可达性分析

## 常见收集器

Serial、Parallel、CMS、G1、ZGC……
```

### 5.3 校验规则（构建失败即阻止部署）

1. `id` 与文件路径一致，且在全局唯一。
2. `domain` / `topic` 必须存在于 `ontology/domains.yaml`，且与路径一致。
3. 必填字段齐全，`difficulty` 取值合法。
4. 关系目标必须是已存在的 concept id，不允许悬空引用。
5. 关系不允许自引用；无向关系去重。
6. front matter 必须能被 YAML 解析，正文不能为空。
7. 图片/视频等本地资源引用必须存在，且位于当前主题的 `assets/` 目录内。
8. 正文禁止出现 `<script>` 或 `on*` 事件属性。
9. 单个媒体资源超过 5MB 输出警告，超过 20MB 构建失败。
10. `[data-anim]` 容器至少包含一个 `[data-step]`，步骤编号从 1 开始且不重复。

错误信息输出 `文件:行/字段 → 原因`，构建以非零码退出。

### 5.4 动画与媒体

支持以下三类动画，按知识点需要选择。

**A. 媒体动画（成品文件）**

- 格式优先级：动画 SVG（文本、可缩放、可 diff）→ WebP / MP4（H.264）→ GIF（仅兼容旧素材）
- 图片引用：`![垃圾回收流程](assets/gc-flow.svg)`
- 视频引用：

```html
<video controls loop muted playsinline preload="metadata">
  <source src="assets/tcp-handshake.mp4" type="video/mp4">
</video>
```

- 媒体文件放在当前主题的 `assets/` 目录，Markdown 中使用相对路径；前端渲染时按 `content/<domain>/<topic>/` 解析。

**B. 代码化分步动画（可交互）**

- 用 `[data-anim]` 容器 + `[data-step]` 帧描述，`anim.js` 生成「上一步 / 播放 / 下一步」控制条。
- 默认逐帧替换；`data-mode="cumulative"` 时累积显示（适合链表逐步构建等场景）。
- 帧内容可以是 HTML 或内联 SVG；过渡效果使用共享 CSS class，禁止 `<script>`。
- 示例：

```html
<figure class="anim" data-anim data-mode="cumulative">
  <div data-step="1">
    <svg viewBox="0 0 320 60"><!-- 链表节点 1 --></svg>
  </div>
  <div data-step="2">
    <svg viewBox="0 0 320 60"><!-- 加入节点 2 --></svg>
  </div>
  <figcaption>链表插入过程</figcaption>
</figure>
```

**C. 纯 CSS/SVG 自动动画**

- 允许直接写内联 SVG + CSS 动画，用于循环演示；优先使用共享动画 class。
- 自定义 `<style>` 必须限定在动画容器作用域内，禁止全局选择器。
- 必须尊重 `prefers-reduced-motion: reduce`，前端提供全局暂停策略。

**安全与可访问性**

- 正文 HTML 经 DOMPurify 白名单过滤：放行 `svg/g/path/...`、`video/source`、`figure/figcaption` 及 `data-*`；禁止 `script` 与 `on*` 事件属性。
- 每个动画必须有 `alt` 或 `figcaption` 文字说明；自动播放的视频静音、循环，并提供控制。

## 6. 构建产物（`_site/data/`）

`nodes.json`：

```json
[
  {
    "id": "java/jvm/gc",
    "type": "concept",
    "title": "JVM 垃圾回收",
    "domain": "java",
    "topic": "jvm",
    "tags": ["GC", "内存管理"],
    "difficulty": "intermediate",
    "summary": "JVM 如何识别与回收不再使用的对象，以及常见收集器。",
    "path": "content/java/jvm/gc.md"
  }
]
```

`edges.json`：

```json
[
  { "source": "java/jvm", "target": "java/jvm/gc", "type": "contains", "directed": true },
  { "source": "java/jvm/gc", "target": "java/jvm/memory-model", "type": "prerequisite", "directed": true }
]
```

`search.json`：

```json
[
  {
    "id": "java/jvm/gc",
    "title": "JVM 垃圾回收",
    "summary": "……",
    "tags": ["GC"],
    "body": "去除 Markdown 标记后的正文纯文本"
  }
]
```

`relations.json`：关系类型元数据（id/title/color/directed），供前端图例与样式使用。

`_site/content/**`：构建时复制的原始 Markdown 与 `assets/` 媒体资源，供知识点页按需 fetch 并渲染；资源引用按知识点所在目录解析。

## 7. 站点设计

### 7.1 路由（hash 路由，静态托管友好）

| 路由 | 页面 |
|---|---|
| `#/` | 首页：领域卡片、统计、全局图谱入口 |
| `#/domain/<domain>` | 领域页：主题列表 + 该领域子图 |
| `#/concept/<id>` | 知识点页：正文、关系、局部图 |
| `#/graph` | 全量图谱，支持 `?domain=`、`?focus=` 参数 |
| `#/search?q=` | 搜索结果页 |

所有资源使用相对路径，避免 Pages 子路径部署问题。

### 7.2 交互

- 图谱：节点按类型着色；点击节点跳转详情；悬停/选中高亮邻接节点与边；按领域筛选；支持缩放拖拽；提供图例。
- 知识点页：展示前置/相关/对比/应用关系列表与被引用列表（反向关系），局部图谱以当前节点为中心。
- 搜索：Fuse.js 匹配 title / tags / summary / body，结果高亮关键词并跳转。
- 动画：分步动画渲染为播放器（上一步/播放/下一步，支持键盘操作）；纯 CSS/SVG 自动动画在 `prefers-reduced-motion` 下暂停。
- 响应式布局，支持浅色/深色（`prefers-color-scheme`）。

### 7.3 技术选型

- 原生 JavaScript（ES Modules），无框架、无 npm 构建；`app.js` 负责路由与渲染，`anim.js` 负责分步动画播放器。
- Cytoscape.js：图谱渲染与交互；首屏布局使用内置 `cose`。
- marked：Markdown 渲染；DOMPurify：HTML 消毒。
- Fuse.js：客户端全文搜索。
- 以上库以本地文件形式存放于 `site/assets/vendor/`，不依赖 CDN；版本固定在 `site/assets/vendor/README.md` 中记录。

## 8. 构建与部署

### 8.1 `tools/build.py`

1. 读取 `ontology/domains.yaml`、`ontology/relations.yaml`。
2. 扫描 `content/**/*.md`，解析 front matter 与正文。
3. 执行第 5.3 节全部校验。
4. 生成 `_site/data/{nodes,edges,search,relations}.json`。
5. 复制 `site/` 与 `content/` 到 `_site/`。
6. 任何校验失败 → 打印错误并以非零码退出。

依赖仅 PyYAML（Actions 中安装）。

### 8.2 GitHub Actions（`.github/workflows/deploy.yml`）

- 触发：push 到 `main`、`workflow_dispatch`
- 权限：`contents: read`、`pages: write`、`id-token: write`
- 步骤：checkout → setup-python → `pip install pyyaml` → `python tools/build.py` → `actions/upload-pages-artifact`（路径 `_site`）→ `actions/deploy-pages`
- 并发组 `pages`，取消进行中的旧部署
- 构建失败时部署中止，线上保留上一版本

### 8.3 Pages 配置（一次性）

仓库 Settings → Pages → Source 选择 **GitHub Actions**。访问地址：
`https://bobbybian97.github.io/akasha-knowledge-base/`

## 9. 首期范围与验收

### 9.1 范围

- 完整链路：本体配置、构建脚本、前端站点、Actions 部署
- 样例内容：4 个领域（Java / Python / MySQL / 运维）× 3 个主题 × 每主题 4 个知识点 ≈ 48 个知识点，另含领域/主题节点
- 其中至少 2 个知识点带演示动画：1 个内联 SVG 分步动画、1 个媒体动画（动画 SVG 或 MP4）
- 样例内容用于验证结构、广度、可视化与动画效果，不追求内容完备

### 9.2 验收标准

1. Pages 地址可访问，首页正确展示 4 个领域与节点统计。
2. 图谱页可渲染全部样例节点；按领域筛选、点击跳转、邻接高亮均正常。
3. 知识点页正确渲染 Markdown 正文与各类关系；反向引用列表正确。
4. 搜索能命中标题、标签、摘要与正文内容。
5. 在 GitHub 网页新增/修改一个 content Markdown 并提交，Actions 构建部署成功，线上生效。
6. 故意制造悬空关系引用时，构建失败且不发布。
7. 分步动画可用「上一步 / 播放 / 下一步」操作，媒体动画正确加载；`prefers-reduced-motion` 下自动动画不自动播放。

## 10. 风险与对策

| 风险 | 对策 |
|---|---|
| 内容规模增长导致整图加载变慢 | 超过约 1500 节点时按领域拆分数据、仅加载所选领域；布局预计算可后置 |
| 内容质量（AI 生成） | 大规模生产放到下一阶段，配套审校流程 |
| front matter 写错导致发布失败 | 构建严格校验并给出文件级错误；失败不覆盖线上版本 |
| GitHub Pages 子路径资源失效 | 全部使用相对路径 + hash 路由 |
| CDN/网络不可用 | 前端依赖全部 vendored 到仓库 |
| 媒体文件导致仓库膨胀 | 优先文本动画（SVG/代码）；单文件 > 5MB 警告、> 20MB 失败；不使用 Git LFS |
| 手写 SVG/动画维护成本高 | 提供共享样式与少量可复用示例；复杂动画可离线制作后提交 |
| 富 HTML 带来 XSS 风险 | DOMPurify 白名单过滤 + 构建时禁止 `script`/`on*` |

## 11. 演进方向（不在本期）

- 阶段二：内容大规模生产与审校（AI 生成初稿 + 人工修订）。
- 阶段三：RAG 问答。索引可下沉到 SQLite / 图数据库，前端数据接口保持不变。
- 主题嵌套、知识点版本历史、学习进度标记等，按需追加。
