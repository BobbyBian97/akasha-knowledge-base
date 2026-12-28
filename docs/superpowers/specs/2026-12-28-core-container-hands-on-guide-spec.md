# 核心容器手撕算法引导规范

- 日期：2026-12-28
- 状态：已完成；「核心容器」四篇均已加入手撕引导
- 范围：Java 知识地图「核心容器」四篇笔记的 `## 手撕算法引导` 小节正文
- 约束：只改笔记正文、测试与规范；不引入第三方运行时依赖、不新增交互脚本

## 1. 目标

导学负责建立心智模型，知识图负责一张图看懂结构，手撕引导负责把高频手写题落到纸上：给定明确题目，给出开口思路、分步实现、易错点和可编译的完整参考实现，让读者能先自己写、再对照订正。

## 2. 位置与结构

`## 手撕算法引导` 放在 `## 核心要点` 之后、`## 进阶视角` 之前；`HashMap 原理（JDK8）` 一篇放在 `## 存放过程动画` 之后，保证「先看懂过程，再动手写」。同时在「阅读路线」最后一条加入手撕引导的阅读提示。

小节内部固定结构，步骤只用粗体段首标识，不新增 `###` 标题，避免撑长本页目录：

1. **题目**：一段说清要实现什么、关键约束和面试关注点。
2. **先讲思路（开口 30 秒）**：3–4 条编号短句，先讲结构、主流程和关键不变量。
3. **第 N 步：……**：每步一个短代码块 + 1–2 句解释，按「字段/节点 → 核心操作 → 边界或对照」递增。
4. **易错点**：4–6 条短列表，只写真正会写错的地方。
5. **写完自查**：4–5 条 `- [ ]` 清单，可用具体输入/输出验证。
6. **完整参考实现**：`??? example "完整参考实现（可直接编译）"` 折叠块，内含单个可直接 `javac` / `java` 运行的 Java 文件。

## 3. 四篇内容

| 笔记（node id） | 手写目标 | 必须覆盖的关键点 |
| --- | --- | --- |
| `arraylist-resize` | `MyArrayList<E>` | `Object[] data` + `size` + `modCount`；首次 `add` 扩到 10，之后 `old + (old >> 1)` 1.5 倍；`Arrays.copyOf` / `System.arraycopy`；`remove` 左移并置空末尾槽；`expectedModCount` 与 `Iterator.remove()` 的 fail-fast。 |
| `hashmap-principles` | `MyHashMap<K, V>` | `Node` 的 `hash/key/value/next`；`h ^ (h >>> 16)` 扰动；`(table.length - 1) & h`；`Objects.equals` 兼容 null key；尾插；`++size > threshold` 扩容；按 `hash & oldCap` 拆 lo / hi 链并清空尾指针；树化阈值只答不写。 |
| `hashmap-thread-safety` | `SegmentedMap<K, V>` | 从全表 `synchronized` 到 `ReentrantReadWriteLock` 再到 16 段 `ReentrantLock`；`segmentOf` 用扰动后 `& (SEGMENT_COUNT - 1)`；读也要锁段；`unlock()` 必须在 `finally`；`size()` 为弱一致；对照 JDK7 `Segment` 与 JDK8 `ConcurrentHashMap`。 |
| `linkedhashmap-lru-treemap` | `LRUCache<K, V>` | `HashMap<K, Node>` + 带 `head/tail` 哨兵的双向链表；`get` 命中移头；`put` 更新分支不新增节点；淘汰 `tail.prev` 时同时 `map.remove(oldest.key)`；`LinkedHashMap` 的 `accessOrder = true` 与 `removeEldestEntry`；TreeMap 红黑树不要求默写。 |

## 4. 代码规范

- 使用 Java 8 语法与标准库，不依赖第三方库；参考实现自带 `main` 方法，运行后输出 `OK`。
- 公开类名与文件名一致：`MyArrayList`、`MyHashMap`、`SegmentedMap`、`LRUCache`。
- 关键行保留短中文注释；避免不必要的长行，确保桌面与移动端代码块内可横向滚动、页面本身不横向溢出。
- 面试口述部分（如红黑树树化、JDK8 `ConcurrentHashMap` 的无锁读）只写解释，不堆无关实现。

## 5. 验收

- 四篇均含 `## 手撕算法引导`、题目、思路、分步代码、易错点、自查清单和折叠的完整参考实现；四段完整 Java 文件均已用 JDK 8 的 `javac -encoding UTF-8` 编译并用 `java` 运行通过。
- 单元测试校验章节位置、关键算法标记、代码围栏成对与规范文档存在；`mkdocs build --strict` 通过。
- 新增文案涉及字符由 `python scripts/subset_fonts.py` 补进字体子集；在 1440 宽桌面和 390 宽移动端检查折叠块展开、代码块横向滚动与页面无溢出。

## 6. 推广

「核心容器」四篇已按本规范完成，后续其它笔记可按同一骨架补充手撕引导。
