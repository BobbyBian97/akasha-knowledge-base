---
title: ArrayList 扩容与 fail-fast
description: 能讲清 1.5 倍扩容与 modCount 校验的源码路径，能在线上定位遍历中结构性修改引发的 ConcurrentModificationException 并给出安全写法。
---

# ArrayList 扩容与 fail-fast

**一句话**：ArrayList 是动态数组，内部 `Object[] elementData`，扩容 1.5 倍，遍历期间结构性修改触发 fail-fast。

## 导学

**它从哪来**：普通数组一创建长度就固定，可业务里常常不知道最后要装多少元素。`ArrayList` 把「一个会自动变长的数组」包了起来：写入时空间不够，就换一个更大的数组并把旧元素搬过去。它给你的是按索引 O(1) 读写、不必预先定长的便利，代价是扩容时的整段复制，以及在中间插入、删除时的元素挪动。

**先建立一个心智模型**：把 ArrayList 想成一排连续编号的储物格，外加两样东西——一个「已用格数」计数 `size`，和一本记着「结构被改过多少次」的流水账 `modCount`。格子放满了，管理员不会一格格加，而是直接租一排 1.5 倍长的新柜子（`newCap = old + (old >> 1)`），把旧元素整段搬过去（`Arrays.copyOf` 底层是 `System.arraycopy`），旧柜子随后退租。想在中间插队或抽走一件，后面所有人都得依次挪一格，所以是 O(n)。遍历时，迭代器手里攥着一张流水账的抄本 `expectedModCount`：每取一个元素前都核对一次，只要有人改了结构（add、remove），两边对不上，就立刻抛 `ConcurrentModificationException`——所以单线程里 `for-each` 边遍历边 `remove` 也会中招。

> 类比的边界：储物格排得满满当当、中间没有空位，所以插入要整体挪动；另外 `new ArrayList<>()` 刚创建时并没有真的租下 10 个格子，而是空数组，第一次 `add` 才扩到 10。

[![ArrayList 扩容与 fail-fast 知识图：① 容量满后按 newCap = old + (old >> 1) 扩为 1.5 倍并整段复制，首次 add 才到 10；② 中间插入删除要挪动后续元素 O(n)，按索引访问 O(1)；③ fail-fast 比较 modCount 与 expectedModCount，不一致抛 ConcurrentModificationException，单线程 for-each 里 remove 也会触发；底部是安全写法与易错对照](assets/arraylist-resize-map.svg){ loading=lazy width=1280 height=800 }](assets/arraylist-resize-map.svg){ target="_blank" rel="noopener" }

> 图 `1280×800`：点击图片或[在新窗口打开原图](assets/arraylist-resize-map.svg)看细节；源文件是 [arraylist-resize-map.excalidraw](assets/arraylist-resize-map.excalidraw)，用 Excalidraw 打开修改后导出 SVG 覆盖同名文件即可。
>
> 读图：按 ① → ② → ③ 看，最后看底部「安全写法」与「易错对照」。**蓝** = 扩容、插入与遍历主线；**金** = 关键数字和公式；**紫** = 储物格与流水账类比；**绿** = 正确写法；**红** = 危险与易错点。

**阅读路线**：

1. 先看图，把「满了 → 1.5 倍新数组 → 整段复制」和「中间插入 → 后面整体右移」两条线走一遍；
2. 记住四个数字与公式：`1.5 倍` = `old + (old >> 1)`、`10`（首次 add 的默认容量）、`O(1)` 随机访问、`O(n)` 中间增删；
3. 读「核心要点」，把 `modCount` / `expectedModCount` 的校验和图上 ③ 对上号；
4. 最后看「进阶视角」和「常见追问」，重点准备「为什么是 1.5 倍」「为什么删倒数第二个有时不抛」「`subList` 和 `Arrays.asList` 的坑」。

**读完自测**：

??? question "1. `new ArrayList<>()` 之后立刻遍历或添加，容量是 10 吗？"
    `new ArrayList<>()` 内部是共享的空数组，容量为 0，并没有立刻分配 10 个格子。第一次 `add` 时才按默认容量 10 分配；如果构造时传了初始容量 `new ArrayList<>(n)`，则直接用 `n`。

??? question "2. 为什么遍历时删倒数第二个元素有时不抛 `ConcurrentModificationException`？"
    删除后 `size` 变小，迭代器下一次 `hasNext()` 直接返回 `false`，循环结束，`next()` 里的 `modCount` 校验根本没机会执行——不是没改，而是没再检查。

## 核心要点

- 扩容：新容量 = `old + (old >> 1)`，由 `Arrays.copyOf` 调用 `System.arraycopy` 复制；无参构造是空数组，**第一次 add 才扩到 10**。
- 中间插入、删除要移动元素，时间复杂度 O(n)；按索引随机访问 O(1)。
- fail-fast：迭代器比较 `modCount` 与 `expectedModCount`，不一致即抛 `ConcurrentModificationException`；单线程 `for-each` 里 remove 同样会触发。
- 安全删除用 `Iterator.remove()` 或 `removeIf`；读多写少且需并发的列表用 `CopyOnWriteArrayList`。

## 进阶视角

- 容量可预估时用 `new ArrayList<>(n)` 避免多次扩容拷贝；内存敏感场景要防「扩容后旧数组暂时共存」的峰值。
- `subList` 返回的是视图而非副本，父子列表互相修改会串联；需要独立列表时显式拷贝。
- 线上出现 `ConcurrentModificationException`，优先核对遍历中的结构性修改和多线程共享同一集合。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么扩容是 1.5 倍？ | 空间与时间折中：比 2 倍浪费少、比小倍数拷贝少；且 `old + (old >> 1)` 可用位运算实现。 |
| 遍历删倒数第二个元素为什么有时不抛？ | 删除后 size 减少，下一次 `hasNext()` 直接为 false，不再校验 `modCount`。 |
| `Arrays.asList` 有什么坑？ | 返回固定长度列表，不支持 add/remove；对元素的修改会写回原数组；基本类型数组会被当成单个元素。 |
