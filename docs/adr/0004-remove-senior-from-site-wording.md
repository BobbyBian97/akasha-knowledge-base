# 站内文案不再出现「资深」

站点是公开可读的知识库，站内所有可见文案统一称「Java 开发工程师」：地图标题与根节点、导航、首页卡片、达标线列名与标签、笔记小标题（`## 进阶视角`）都不再出现「资深」。「资深」只保留在不进站的本地文档（`docs/` 下的 specs 与 ADR、`GLOSSARY.md`、`tests/` 说明）以及代码内部标识（JSON 字段 `senior_bar`、CSS 类 `ak-senior-bar`、URL `backend/java-senior-map/` 与文件名 `java-senior-map.md`）中。无特殊说明时，站内说的「Java 开发工程师」等价于本地所说的「资深 Java 开发工程师」。

## Considered Options

- **保留「资深」**：站内直接承载能力目标，但公开页面不应以「资深」自称，且与站点面向的学习者范围不符。放弃。
- **全仓库移除（含本地文档、GLOSSARY 与代码标识）**：本地文档记录的正是「资深能力体系」的原始意图，代码标识与 URL 改名会破坏已有链接、书签、测试与锚点。放弃。
- **站内去「资深」、本地保留**：公开文案中性统一，本地维护语境与既有链接不受影响。采用。

## Consequences

新增站内页面或改稿时不得再出现「资深」；`tests/test_skill_map.py` 的 `SiteWordingTests` 会扫描 `content/`、`mkdocs.yml` 与 hook 源码防止回退。本地文档引用地图时仍可使用「资深 Java 开发工程师地图」这个旧称，但需知道它对应站内的「Java 开发工程师地图」。
