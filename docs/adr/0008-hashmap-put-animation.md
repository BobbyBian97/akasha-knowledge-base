# 0008：HashMap 笔记内嵌「存放过程动画」

- 日期：2026-12-28
- 状态：已采纳
- 相关：`content/backend/java/java-collections/hashmap-principles.md`、`content/assets/javascripts/akasha-hashmap-demo.js`、`content/assets/stylesheets/akasha-hashmap-demo.css`、`mkdocs.yml`

## 背景

「HashMap 原理（JDK8）」已有静态知识图与文字要点，但 `put` 的存放过程——算桶下标、空桶直放、沿链表比较、相同 key 覆盖、冲突尾插——是动态的，静态图难以让读者一眼看清「桶数组 + 链表」如何一步步长出来。用户要求增加存放过程动画，核心体现桶与链表。

## 决策

在笔记「核心要点」与「进阶视角」之间新增 `## 存放过程动画`，内嵌一个零第三方依赖的原生 JS 交互演示（`[data-ak-hashmap-demo]` 占位，由 `akasha-hashmap-demo.js` 构建界面），只出现在该笔记，不影响其它页面。

演示设计：

- 桶数组固定 8 个桶（示例），每个桶是一条链表；左侧桶格 + 右侧 `→` 链表，直观呈现桶与链表。
- 6 次 `put` 操作序列：`apple=10`（空桶直放）、`pear=20`（另一个空桶）、`tea=30`（撞桶尾插：apple → tea）、`apple=11`（相同 key 覆盖 value）、`mocha=40`（再次撞桶尾插成 3 节点链）、`kiwi=50`（第二个桶的链表）。
- key 的桶下标用真实的 Java `String.hashCode()` 与 JDK8 扰动 `h ^ (h >>> 16)`、`(n - 1) & hash` 计算，计算面板按「当前 key → hashCode() → 扰动 → 桶下标」逐步点亮。
- 动画阶段：公式逐步出现 → 目标桶高亮 → 沿链表逐节点高亮比较（`is-probe`）→ 新节点与箭头入场（`is-enter`：箭头展开 + 节点滑入）或覆盖节点闪朱红（`is-update`）→ 状态栏说明当前动作。
- 控制：播放 / 暂停 / 继续 / 重播、下一步（单步执行一次 put）、重置；进度显示 `已完成 / 6`，当前操作在序列条中高亮；底部状态栏 `role="status" aria-live="polite"` 同步文字说明；地图容器 `role="img"` 的 `aria-label` 随桶状态更新。

## 无障碍与降级

- `prefers-reduced-motion: reduce` 时不播放过渡与关键帧动画，点「下一步」直接落到结果状态；CSS 同步关闭动画。
- 所有控制为原生 `<button>`，有焦点样式；`重置` 始终可用，运行中禁用「下一步」防重入。
- 无 JavaScript 时显示占位提示并指向上方静态知识图；动画不依赖字体图标或外部资源，配色复用站点 `--ak-*` 令牌，浅色 / 深色主题均可读；窄屏（≤ 600px）公式改为两列网格、压缩节点与箭头宽度。

## 后果

- 读者可在笔记内反复播放、单步观察桶与链表的形成过程。
- 新增单元测试 `HashmapDemoTests` 守护资源注册、桶/链表关键行为、无障碍标记与笔记嵌入位置。
