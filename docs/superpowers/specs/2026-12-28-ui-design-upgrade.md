# Akasha 站点 UI 设计提升设计

- 日期：2026-12-28
- 状态：已与用户确认设计，本地实现完成
- 范围：全站 UI/UX 提升（首页、技能树、地图页、105 篇笔记、侧栏导航、移动端与无障碍）
- 约束：继续 MkDocs Material + 自定义 CSS/JS + hooks；零第三方运行时依赖、不引入字体文件；不改部署结构

## 1. 目标与优先级

按以下优先级推进：**可导航性 → 第一眼观感 → 阅读舒适度 → 移动端与无障碍 → 动效**。
视觉方向：延续并精修「阿卡夏星图 / 古典藏书」风格（羊皮纸、墨蓝、古金、朱砂），做体系化与克制装饰，不更换视觉语言。

## 2. 设计 token 与排版

- 保留现有主色值；新增语义 token：`--ak-surface-raised/sunken`、`--ak-code-surface`、`--ak-border-subtle/strong`、`--ak-focus-ring`、`--ak-shadow-1/2`、`--ak-radius-sm/md/lg`（0.3 / 0.45 / 0.65rem）、`--ak-zebra`、`--ak-sticky-top`。
- 明暗两套主题共用 token，对比度按 WCAG AA 校准（正文 `--ak-ink` / `--ak-ink-soft` 在羊皮纸与墨蓝底上均达标）。
- 排版：正文 0.9rem / 行高 1.85；标题衬线、正文无衬线、编号等宽；H1 clamp(1.8rem…2.2rem)，H2 1.4rem 带 ✦ 金标，H3 1.12rem 带金色细线，H4 0.95rem；阴影收敛为 2 级。
- 装饰：页头细金线、H2 星标、章节 kicker 细线、卡片悬停细光晕、首页极淡径向渐变、表格细边与斑马纹；不新增纹理图片。

## 3. 侧栏导航（105 篇笔记）

- `hooks/skill_map.py` 的 `on_nav` 从 JSON 注入导航树（单一数据源）：后端 tab → 后端导引页、资深 Java 开发工程师地图 → 9 个域分组 → 30 个主题分组 → 105 篇笔记；同时写入 `nav.pages` 并重建 previous/next 链接。
- `mkdocs.yml` 移除 `navigation.sections`（深层 section 可折叠、当前路径自动展开），保留 `navigation.tabs` / `indexes` / `top` / `footer` / `tracking` / `toc.follow`。
- 侧栏样式：嵌套分组标题字重分层、父级引导线、当前笔记金色背景高亮。

## 4. 地图页

- 保留单页与全部原有锚点（`#domain-*`、`#topic-*`、`#<知识点 id>`）。
- 顶部注入吸顶域导航 `nav.ak-mapnav`：9 个域 chip（序号 + 域名 + 知识点数），`akasha-enhance.js` 负责点击平滑滚动（考虑 header/tabs/导航条高度）、滚动 spy 高亮（`is-active` + `aria-current`）、窄屏自动滚动 chip 到可见区域；初始状态支持 URL hash（节点锚点归属到对应域）。
- 每域由「kicker（Domain 01 · 主题数 · 知识点数）+ H2 域名 + 域描述」构成章节；表格三列宽度 24% / 68% / 8%（总览表 8% / 50% / 21% / 21%）。
- 地图页主容器放宽：`.md-main__inner:has(.ak-mapnav)` max-width 80rem、`.md-content__inner:has(.ak-mapnav)` max-width 1040px。
- 右侧 TOC 隐藏三级主题条目（只保留「地图总览 + 9 域」）。
- 锚点滚动留出吸顶导航高度（`scroll-margin-top`）。

## 5. 首页

- Hero 主按钮改为「进入技能地图」→ `backend/java-senior-map/`；次按钮「搜索知识库」保留。
- 「开始阅读」改为「精选阅读」，右上角标「精选 6 篇」，6 张卡：资深 Java 开发工程师地图、HashMap 原理（JDK8）、AQS、MySQL 事务隔离级别/MVCC/幻读、Redis 缓存穿透/击穿/雪崩、秒杀系统设计；原人工智能/数据库 3 篇仍可从领域页进入。
- 区块顺序保持 Hero → 点亮技能树 → 精选阅读 → 领域地图。
- 修正领域地图中数据库/后端的篇数显示（数据库 1 篇、后端 106 篇）。
- 技能树标题右侧新增「重新点亮」按钮（`data-ak-skilltree-replay`），仅允许动效时显示。

## 6. 技能树交互

- 悬停/聚焦节点：浮层升级 + 高亮「根 → 域 → 主题 → 叶子」整条路径，其余元素淡化（`has-highlight` + `is-highlight`）。
- 点击域节点：不再直接跳转，而是聚焦该域（`data-focus`，其余域淡化，域内元素 `is-focus`）；容器顶部显示聚焦条：域名称、描述、知识点数、「查看该域 →」链接（跳地图 `#domain-*`）与「显示全部」按钮；再点该域、点击空白或按 Esc 恢复。
- 叶子点击打开笔记，主题点击跳地图锚点不变；根节点仍跳地图。
- 「重新点亮」重播入场点亮动效（两次 rAF 后加回 `is-lit`）。
- 窄屏列表：顶部新增筛选输入框与匹配计数（`aria-live`），按知识点名称/主题/域名过滤，自动展开有匹配的域，无匹配显示空提示；`<details>` 使用金色自定义展开箭头替代浏览器默认标记。
- `prefers-reduced-motion` / `prefers-contrast` 时不加动画类、直接显示全部点亮状态，隐藏重播按钮。

## 7. 笔记页

- 页头结构：面包屑（后端 › 域 › 主题 › 当前知识点，位于 H1 之前）→ H1 → 资深达标线强调卡（`ak-senior-bar`）→ 正文。
- 面包屑链接使用页面 URL 相对路径（目录 URL 层级）+ 地图锚点；Markdown 尾部链接仍使用 `.md` 相对路径以便 MkDocs 校验改写。
- 文末保留「所属地图 / 在地图中定位 / 同主题」；导航顺序自动生成「上一页 / 下一页」（`navigation.footer`）。
- 排版优化：正文行宽、H1–H4 尺度、表格/代码/引用块样式、右侧 TOC 跟随。

## 8. 无障碍与移动端

- 统一 `:focus-visible` 金色焦点环；`prefers-reduced-motion` 全局降级；技能树 Windows/移动端浮层与筛选均提供文字替代。
- 粗指针设备触控目标 ≥ 44px（导航链接、tabs、地图 chips、重播/显示全部按钮、移动端折叠标题、筛选框）。
- 移动端面包屑与聚焦条换行布局适配。

## 9. 涉及文件

| 文件 | 动作 |
|---|---|
| `hooks/skill_map.py` | 地图页吸顶导航与章节结构；笔记页面包屑/达标线卡；`on_nav` 注入导航树与上下篇 |
| `content/assets/stylesheets/akasha-ui.css` | 新增：语义 token、排版尺度、导航/地图/笔记/技能树新增组件样式 |
| `content/assets/javascripts/akasha-skilltree.js` | 路径高亮、域聚焦、重播、移动端筛选、独立展开箭头 |
| `content/assets/javascripts/akasha-enhance.js` | 新增：地图页吸顶域导航滚动同步与平滑跳转 |
| `content/assets/stylesheets/akasha-skilltree.css` | 移动端折叠标题结构样式 |
| `content/index.md` | Hero CTA、精选阅读 6 卡、重播按钮、领域篇数修正 |
| `mkdocs.yml` | 移除 `navigation.sections`；引入 `akasha-ui.css`、`akasha-enhance.js` |
| `tests/test_skill_map.py` | 更新笔记导航外壳测试、新增地图 chips/章节与面包屑层级测试（22 个用例） |

## 10. 验证与验收

- `mkdocs build --strict` 通过（无警告）；`unittest` 22 个用例通过。
- CDP（Chrome DevTools Protocol）真实浏览器验收 13 项全部通过：明暗主题、技能树渲染/点亮、悬停路径高亮与浮层、点击域聚焦（不跳转）/Esc 恢复、重新点亮、移动端列表筛选、地图 9 chips 与首项高亮/宽布局/TOC 精简、滚动 spy、笔记页面包屑/达标线/侧栏高亮/上下篇、reduced-motion 静态展示。
- 发布方式：本地确认后执行 `deploy/deploy.py`，不自动提交 git。
