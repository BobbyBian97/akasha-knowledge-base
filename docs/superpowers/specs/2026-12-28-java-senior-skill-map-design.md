# 资深 Java 开发工程师地图设计

- 日期：2026-12-28
- 状态：已与用户确认设计
- 范围：在本地 `akasha-knowledge-base` 仓库内建立「资深 Java 开发工程师地图」：后端领域地图页 + 首页「点亮技能树」+ 单一数据源
- 不包含：线上部署（不执行 `deploy/deploy.py`）、`knowledge.ai-bong.cn` 子域名、个人进度/掌握度追踪、引用仓库外材料（`八股文`、`AI-面试` 等）

## 1. 背景与目标

Akasha 知识库已有本地 MkDocs Material 站点，八个知识领域中 `backend/` 仍为空。本次在本地建立一份**长期能力体系地图**，描述资深 Java 开发工程师应具备的能力结构，并在首页用一棵「点亮技能树」展示全貌。

**目标**

1. `content/backend/java-senior-map.md` 以三层结构（根 → 域 → 主题 → 知识点）呈现地图，每个知识点带一句资深达标线。
2. 首页 Hero 之后新增「点亮技能树」区块：径向星图式完整树，滚动进入视口时沿分支逐个点亮（纯入场动效）。
3. 地图页与首页技能树由**同一份结构化数据**驱动，杜绝两处维护不一致。
4. 站点其他部分完整接入：`backend/index.md` 导引页、`mkdocs.yml` 导航、首页领域状态更新。
5. 本地 `mkdocs build --strict` 通过且不产生警告。

**非目标**

- 不部署、不改服务器、不动 nginx。
- 不记录个人进度或掌握度；「点亮」不代表任何状态。
- 不把 `八股文` 骨架卡等仓库外内容搬进仓库，也不链接仓库外路径。
- 不引入第三方前端库，沿用现有 `akasha.css` / `akasha-motion.js` 的零依赖做法。

## 2. 术语

见仓库根目录 `GLOSSARY.md`：资深 Java 开发工程师地图、域、主题、知识点、资深达标线、笔记、技能树、点亮、动效展示。

## 3. 内容模型

### 3.1 层级与数量

- 根：`资深 Java 开发工程师`
- 九个域（按能力递进排序）：

| # | 域 | 说明 |
|---|---|---|
| 1 | Java 集合 | 集合框架源码机制、并发容器与选型 |
| 2 | Java 并发 | 线程模型、锁与同步器、并发工具、线程池实践 |
| 3 | JVM | 运行时内存、类加载、垃圾收集、调优排障 |
| 4 | Spring | IoC、AOP、事务、Spring Boot、安全与响应式 |
| 5 | MySQL | 索引优化、事务与锁、InnoDB 机制、高可用 |
| 6 | Redis | 数据结构与持久化、缓存与高可用、进阶运维 |
| 7 | 分布式与消息队列 | 分布式基础、消息队列、治理与可观测性 |
| 8 | 系统设计与场景 | 设计方法与三高、典型场景、排障与工程实践 |
| 9 | 网络与 IO | TCP/IP、IO 模型与 Netty、应用层协议 |

- 主题：每个域 2–4 个主题。
- 知识点：共 **105** 个 = 现有 76 张骨架卡标题一一映射的种子节点 + 29 个补齐长期体系缺口的节点（虚拟线程、ZGC、Spring Security、云原生部署、TDD/CI、TLS 等）。不新增 Java 语言基础类节点，保持「8 年 Java 后端」范围。

### 3.2 知识点字段

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | 是 | 全图唯一 kebab-case；作为地图页锚点（`#<id>`）与技能树节点标识 |
| `name` | 是 | 知识点名称 |
| `senior_bar` | 是 | 一句话资深达标线：资深在该知识点上比普通开发多做到什么（原理 + 调优/排障/取舍/案例导向） |
| `note` | 否 | 站内笔记相对链接；缺省或 `null` 表示暂无笔记，地图页「笔记」列显示 `—` |

资深达标线由实现方起草、写入数据文件，供用户后续审校修改。

## 4. 单一数据源

数据文件：`content/assets/data/java-skill-tree.json`

```json
{
  "title": "资深 Java 开发工程师",
  "tagline": "九个能力域 · 一条从语言内核到系统架构的成长路径",
  "map_url": "backend/java-senior-map/",
  "domains": [
    {
      "id": "java-collections",
      "name": "Java 集合",
      "summary": "……",
      "topics": [
        {
          "id": "core-containers",
          "name": "核心容器",
          "nodes": [
            {
              "id": "arraylist-resize",
              "name": "ArrayList 扩容与 fail-fast",
              "senior_bar": "……"
            }
          ]
        }
      ]
    }
  ]
}
```

消费方：

1. **地图页**：`hooks/skill_map.py` 作为 MkDocs hook 注册在 `mkdocs.yml` 的 `hooks:` 中；在 `on_page_markdown` 里遇到 `backend/java-senior-map.md` 时，从 JSON 生成整页 Markdown 并校验数据（必填字段、id 唯一）。数据非法时抛出异常，构建失败（`--strict` 下即为硬错误）。`content/backend/java-senior-map.md` 只保留 front matter 与一行占位注释。
2. **首页技能树**：`content/assets/javascripts/akasha-skilltree.js` 在首页 `fetch('assets/data/java-skill-tree.json')` 后现场渲染 SVG 树与移动端列表；JSON 由 MkDocs 作为静态资源原样复制到 `_site/assets/data/`。

## 5. 地图页 `content/backend/java-senior-map.md`

生成的页面结构：

1. `# 资深 Java 开发工程师地图` + 一段定位说明（长期能力体系、资深达标线含义、与求职无关、无进度状态）。
2. `## 地图总览`：表格列出九个域的序号、域名（锚点到域小节）、主题数、知识点数；合计一行。
3. 每域一节：`## 1. Java 集合 {#domain-java-collections}` + 域说明；其下每个主题 `### 核心容器 {#topic-core-containers}`；主题内表格：

   | 知识点 | 资深达标线 | 笔记 |
   | --- | --- | --- |
   | `<span id="arraylist-resize"></span>`ArrayList 扩容与 fail-fast | …… | — |

   单元格内使用原始 HTML `<span id>` 提供稳定锚点（不使用中文自动锚点）；`note` 非空时「笔记」列为站内相对链接。

## 6. 后端领域导引页 `content/backend/index.md`

沿用 `content/ai/index.md` 等既有领域页写法：front matter（title/description）+ 标题 + 领域简介 + `ak-grid` / `ak-card`，卡片链接到 `java-senior-map/`。

## 7. 首页改动 `content/index.md`

### 7.1 点亮技能树区块

Hero 之后、开始阅读之前新增独立区块（保留开始阅读、领域地图原样）：

```html
<section class="ak-section ak-skilltree" aria-labelledby="ak-skilltree-title">
  <div class="ak-section__head">
    <h2 class="ak-section__title" id="ak-skilltree-title">点亮技能树</h2>
    <span class="ak-section__note">资深 Java 开发工程师 · 9 域 · 105 知识点</span>
  </div>
  <div class="ak-skilltree" data-ak-skilltree
       data-src="assets/data/java-skill-tree.json" data-map="backend/java-senior-map/">
    <noscript>…链接到地图页…</noscript>
  </div>
</section>
```

区块说明文字（计数）按数据渲染或与数据保持一致；无 JavaScript 时显示指向地图页的降级提示。

### 7.2 领域地图状态

「领域地图」中后端卡片从 `待建设` 改为 `<a class="ak-domain ak-domain--ready" href="backend/">…已有内容 · 1 篇</a>`；区块计数从 `2 / 8` 改为 `3 / 8`。

## 8. 首页技能树（视觉、交互与动效）

### 8.1 布局

- 径向星图式 SVG：`viewBox 0 0 1000 1000`，根节点居中，9 个域节点位于内环（半径约 150），主题节点位于中环（约 300），知识点叶子位于外环（约 440）。每个域按叶子数比例分配扇区角度，域内主题按叶子数细分扇区，顺时针从正上方排列。
- 连线：根→域、域→主题、主题→叶子的三次贝塞尔曲线（主干较粗、叶脉较细）。
- 域节点：小圆点 + 常显域名称标签（沿径向摆放，避免重叠）；根节点：中心圆 + 两行标题。主题节点：小菱形/小圆点，不常显文字（悬停浮层显示名称）。叶子节点：小圆点（r≈4），不常显名称。
- 配色沿用 akasha 变量：连线与节点使用 `--ak-gold` / `--ak-gold-bright` / `--ak-line-strong`，文字使用 `--ak-ink`，明暗主题由 CSS 变量自动适配。

### 8.2 交互

- 节点可聚焦（叶子与域节点为 `<a>`，带 `aria-label`）；鼠标悬停或键盘聚焦时显示 HTML 浮层：知识点显示「名称 + 资深达标线」，域显示「名称 + 描述」，主题显示名称。浮层相对 stage 绝对定位并做边界收敛。
- 点击叶子：若数据有 `note` 则打开笔记；否则跳转地图页对应锚点 `backend/java-senior-map/#<id>`。点击域跳转 `#domain-<id>`，主题跳转 `#topic-<id>`。
- 键盘 Esc 关闭浮层；失焦（blur）隐藏浮层。

### 8.3 点亮动效（纯动效展示）

- 点亮只表示入场动画，不表示掌握度、进度或笔记是否存在。
- 以 `IntersectionObserver`（阈值约 0.2）监听区块；首次进入视口时给 stage 添加 `.is-lit`，每条连线/节点按 DFS 顺序（根 → 域1 主干 → 其主题与叶子 → 域2 …）设置递增的 `--ak-i` 序号，通过 `transition-delay: calc(var(--ak-i) * 18ms)` 依次点亮；同时节点从缩放 0.6/透明过渡到正常并带淡金色光晕。动画只播放一次。
- `prefers-reduced-motion: reduce` 或 `prefers-contrast: more` 时不加动画类，直接显示全部点亮状态；JS 未执行/失败时显示降级链接。
- 桌面端（> 59.984375em）显示 SVG；窄屏隐藏 SVG、显示 JS 生成的纵向列表（每个域一个 `<details>`，内含主题与知识点及资深达标线）。

## 9. 新增/修改文件

| 文件 | 动作 |
|---|---|
| `GLOSSARY.md` | 已创建（术语） |
| `docs/superpowers/specs/2026-12-28-java-senior-skill-map-design.md` | 新增（本文档） |
| `content/assets/data/java-skill-tree.json` | 新增：唯一数据源（105 节点） |
| `hooks/skill_map.py` | 新增：校验 + 地图页 Markdown 生成 |
| `content/backend/java-senior-map.md` | 新增：front matter 占位页 |
| `content/backend/index.md` | 新增：后端领域导引页 |
| `content/index.md` | 修改：技能树区块 + 后端领域状态 + 计数 |
| `content/assets/stylesheets/akasha-skilltree.css` | 新增：技能树样式与响应式 |
| `content/assets/javascripts/akasha-skilltree.js` | 新增：拉取数据、渲染 SVG 树/列表、浮层、点亮动效 |
| `mkdocs.yml` | 修改：`hooks`、`nav` 后端、`extra_css`、`extra_javascript` |
| `tests/test_skill_map.py` | 新增：数据校验与地图页渲染的单测 |

## 10. 验证与验收

**本地**

1. `.venv/Scripts/python -m mkdocs build --strict` 通过、无警告。
2. `.venv/Scripts/python -m unittest discover -s tests` 全部通过（含新增 skill map 测试）。
3. `_site/backend/java-senior-map/index.html` 含 9 个域小节、105 个知识点锚点、总览表合计 105。
4. `_site/assets/data/java-skill-tree.json` 原样存在。
5. `_site/index.html` 含技能树区块、数据属性、脚本与样式引用；后端领域卡片为 `ready` 且链接到 `backend/`。
6. `mkdocs serve` 本地打开首页与地图页目视检查：SVG 树结构正确、悬停/聚焦浮层正常、点亮动效沿分支依次播放、窄屏切换纵向列表、明暗主题可读。

**红线**

- 不修改 `deploy/`、nginx 与服务器。
- 不自动 `git commit`。
- 不改动既有笔记内容与既有 `ak-*` 样式行为。

## 11. 知识点笔记（补全）

105 个知识点各有一篇独立笔记，挂在地图的「笔记」列与首页技能树叶子节点上。

### 11.1 位置与 URL

- 文件：`content/backend/java/<domain-id>/<node-id>.md`（共 9 个目录、105 个文件）。
- 数据字段 `note`：站点根相对 URL `backend/java/<domain-id>/<node-id>/`，全部 105 个节点必填。
- 地图页「笔记」列由 hook 生成 `.md` 相对链接（`java/<domain>/<node>.md`），MkDocs 校验后改写为目录 URL；首页技能树 JS 直接使用 `note` URL。
- 笔记页不加入侧边栏 nav（MkDocs 以 info 级别记录 omitted_files，不影响 `--strict`）；入口为地图页表格、首页技能树与笔记页互链。

### 11.2 笔记结构

每篇笔记的作者内容包含四部分：

1. `**一句话**`：本质结论。
2. `## 核心要点`：3–5 条关键机制/流程。
3. `## 资深视角`：取舍、调优、排障、案例。
4. `## 常见追问`：2–3 条追问与回答要点表格。

hook 在构建时自动注入的「导航外壳」（不写进笔记文件，保持单一数据源）：

- 标题之后插入 `> **资深达标线**：…` 引用块（取自 JSON `senior_bar`）。
- 文末追加：所属地图链接、域 › 主题、`在地图中定位`（指向地图页 `#<id>` 锚点）、同主题其他知识点链接。
- 若 `backend/java/**` 下存在数据中不存在的笔记文件，构建直接失败（PluginError）。

### 11.3 站点联动

- 首页领域地图中后端状态更新为「已有内容 · 106 篇」（地图页 1 + 笔记 105）。
- 后端领域导引页描述同步提及「每个知识点附一句资深达标线与一篇独立笔记」。

### 11.4 文件清单增补

| 文件 | 动作 |
|---|---|
| `content/backend/java/<domain>/<node>.md` | 新增 105 篇笔记 |
| `hooks/skill_map.py` | 增加笔记链接生成、笔记页导航外壳注入、孤儿笔记校验 |
| `tests/test_skill_map.py` | 增加笔记文件与数据一致性、导航外壳、注入测试（共 21 个用例） |

## 12. 回滚

本次改动全部为新增文件与少量首页/mkdocs 配置修改，未提交前可直接用 `git checkout -- content/index.md mkdocs.yml` 与删除新增文件回滚。
