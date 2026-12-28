# 独立技能树节点「结构化表达」规范

- 日期：2026-12-28
- 状态：已实施
- 范围：在 Java 开发工程师地图末尾新增第 10 个能力域「通用能力」→ 主题「表达与沟通」→ 知识点「结构化表达」，并补齐笔记、导学、知识图、站点计数与测试
- 约束：不引入第三方运行时依赖；站内文案不出现「资深」，统一用「达标线」；不把新节点加入首页「精选阅读」

## 1. 决策

| 决策点 | 结论 |
| --- | --- |
| 节点位置 | 与 9 个技术域并列的第 10 个独立能力域，排在「网络与 IO」之后 |
| 命名 | 域 `general-skills` / 通用能力；主题 `communication` / 表达与沟通；节点 `structured-expression` / 结构化表达 |
| 笔记路径 | `content/backend/java/general-skills/structured-expression.md`（沿用 `backend/java/<domain>/<node>.md` 约定，hook 路径规则不变） |
| 笔记形态 | 标准骨架 + 完整导学 + 知识图（SVG / Excalidraw），不含手撕代码块 |
| 内容主线 | 金字塔原理四原则（结论先行、以上统下、归类分组、逻辑递进）+ MECE / SCQA + 面试 STAR/PREP、技术方案与评审、工作汇报、故障复盘四类场景 |
| 计数文案 | 手动同步为 10 域 / 31 主题 / 106 知识点 / 106 篇笔记；后端领域 107 篇 |

## 2. 数据与文案

- `content/assets/data/java-skill-tree.json`
  - `tagline`：`十个能力域 · 一条从语言内核到系统架构、再到清晰表达的成长路径`
  - `domains` 末尾追加：
    - 域：`id: "general-skills"`，`name: "通用能力"`，`summary: "把复杂问题想清楚、讲明白的底层能力：结构化思考、清晰表达与高效沟通。"`
    - 主题：`id: "communication"`，`name: "表达与沟通"`
    - 节点：`id: "structured-expression"`，`name: "结构化表达"`，`note: "backend/java/general-skills/structured-expression/"`
    - 达标线：`能在面试、方案评审、工作汇报与故障复盘中做到结论先行、逻辑分组、以上统下，并根据听众调整表达重点，让复杂问题被快速听清、记住并支撑决策。`
- 同步位置：
  - `hooks/skill_map.py` 地图导语：「向下展开为十个能力域、主题与知识点」
  - `content/backend/java-senior-map.md` description：「Java 开发工程师的十域能力地图：106 个知识点与每个知识点的达标线。」
  - `content/index.md`：技能树摘要兜底「Java 开发工程师 · 十个能力域」、精选阅读地图卡「十个能力域、106 个知识点」、后端领域状态「已有内容 · 107 篇」
  - `content/backend/index.md`：能力域列表补上「通用能力」，写明「十个能力域共 106 个知识点」
  - `content/assets/stylesheets/akasha-skilltree.css` 与 `akasha-ui.css` 注释中的域数 / 篇数同步更新

## 3. 笔记与知识图

- `content/backend/java/general-skills/structured-expression.md`
  - front matter（`title`、`description`）→ `# 结构化表达` → `**一句话**`
  - `## 导学`：它从哪来 / 先建立一个心智模型 + 类比的边界 + 知识图与读图说明 / 阅读路线 / 读完自测（`??? question`）
  - `## 核心要点`：四原则、MECE、SCQA、STAR / PREP、技术方案、工作汇报、故障复盘、开口前三问
  - `## 进阶视角`：结论先行 ≠ 抛立场、先分类再排序、按听众调颗粒度、书面表达、常见误区、表达闭环、练习方法
  - `## 常见追问`：6 条问答表格
- 知识图资产：`content/backend/java/general-skills/assets/structured-expression-map.svg` 与同名 `.excalidraw`
  - `1280×800` 浅色纸面版，最小字号 18px，沿用暖纸底 `#f8f2e4` 与颜色家族
  - 三栏：① 金字塔原理四原则；② MECE / SCQA；③ 四类高频场景模板
  - 底部：30 秒开口主线（结论 → 理由 → 依据 → 回扣）与三条易错对照 + 图例

## 4. 技能树布局

- 技能树按叶子数比例分配扇区；单叶子域（`general-skills` 只有 1 个知识点）按原比例仅约 3.4°，其域标签会与相邻的「网络与 IO」重叠。
- `content/assets/javascripts/akasha-skilltree.js` 引入 `MIN_DOMAIN_WEIGHT = 8`：每个域的扇区权重取 `Math.max(leafCount(domain), MIN_DOMAIN_WEIGHT)`，叶子在域内的位置仍按真实叶子数计算；首页摘要仍显示真实域数与知识点数（10 域 · 106 知识点）。

## 5. 验收

- 单元测试：`python -m unittest tests.test_skill_map -v` 全部通过，覆盖 10 域 / 31 主题 / 106 知识点 / 106 篇笔记、新节点数据与渲染、笔记导学与图、计数文案同步、布局权重与规范文档。
- `mkdocs build --strict` 通过；`python scripts/subset_fonts.py` 重跑并提交字体（若子集变化）。
- 浏览器 1440 宽桌面与 390 宽移动端：首页技能树 10 个域标签无重叠、单叶子域可聚焦、移动端列表含新域；地图页 10 个域 chip 与 106 个知识点锚点；新笔记页导学、知识图、折叠自测正常，无横向溢出；深色主题可读。
- 完成后 commit + push `origin/main` + `deploy/deploy.py` 发布，并校验线上页面与本地 `_site` 一致。
