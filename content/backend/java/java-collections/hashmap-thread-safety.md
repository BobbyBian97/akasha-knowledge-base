---
title: HashMap 线程不安全、JDK7 vs JDK8
description: 能区分 JDK7 成环与 JDK8 丢数据两类故障，并能从 CPU 100% 的线程栈反推到并发使用 HashMap 的根因。
---

# HashMap 线程不安全、JDK7 vs JDK8

**一句话**：JDK7 头插法在并发扩容时可能形成环形链表导致死循环；JDK8 改尾插不再成环，但仍会覆盖丢数据、size 不准。

## 导学

**它从哪来**：HashMap 的接口看起来和 `ConcurrentHashMap` 一样，但内部没有任何锁或 CAS，它从设计上就只面向单线程。单测全绿不代表线上安全：多个线程共享同一个 HashMap（尤其是 `static` 字段或单例里的缓存）同时写入，故障往往在扩容那一刻出现——JDK7 下 CPU 飙到 100% 且线程卡死，JDK8 下数据悄悄变少、`size` 对不上。理解这两类故障，才知道为什么并发场景必须换 `ConcurrentHashMap`。

**先建立一个心智模型**：把扩容想成搬家：旧桶里的链表要被拆开、重新挂到新数组的桶里。JDK7 用的是**头插法**——每搬一个节点都插到新桶链表的最前面。两个线程同时搬同一条链时，各自按自己的顺序插队头，`A.next = B`、`B.next = A`，链表首尾相接成了环；之后任何 `get` 走进这个桶就像在环里绕圈，永远出不来，CPU 被吃满。JDK8 改成**尾插法**，队伍按原顺序排，不会再绕成环；但「先判断桶是空的，再写入」是两步——两个线程都看到空桶，后写入的直接把先写入的覆盖掉，于是丢数据；`++size` 也不是原子操作，两个线程都读到 1 再各自写回 2，`size` 就失真了。

> 类比的边界：现实里两个人往同一个柜子塞包，包不会凭空消失；内存里是后一次赋值覆盖前一次。还有，环只会出现在 JDK7 及更早版本，JDK8 的并发问题表现是丢数据、`size` 不准，而不是成环死循环。

[![HashMap 线程不安全（JDK7 vs JDK8）知识图：① JDK7 扩容头插法在并发 transfer 时可能让 A.next = B、B.next = A 成环，get/put 死循环、CPU 100%；② JDK8 改尾插不再成环，但两个线程都判断同一桶为空会互相覆盖丢数据，++size 非原子导致 size 失真；③ 用 top -Hp 与 jstack 排查卡在 HashMap.transfer 的线程，并换用 ConcurrentHashMap；底部是 JDK7 与 JDK8 对照表和易错对照](assets/hashmap-thread-safety-map.svg){ loading=lazy width=1280 height=800 }](assets/hashmap-thread-safety-map.svg){ target="_blank" rel="noopener" }

> 图 `1280×800`：点击图片或[在新窗口打开原图](assets/hashmap-thread-safety-map.svg)看细节；源文件是 [hashmap-thread-safety-map.excalidraw](assets/hashmap-thread-safety-map.excalidraw)，用 Excalidraw 打开修改后导出 SVG 覆盖同名文件即可。
>
> 读图：先看 ① 和 ② 两栏对比两个版本的坏法，再看 ③ 的排查与替代，最后看底部对照表。**蓝** = 线程动作与主线；**金** = 排查入口与关键结论；**紫** = 搬家与抢柜子的类比；**红** = 并发故障；**绿** = 替代方案。

**阅读路线**：

1. 先看图 ① 的环（`A ⇄ B`）和图 ② 的「看见空 → 互相覆盖」，把两个版本的故障因果各顺一遍；
2. 记住结论：JDK7 头插会成环（死循环、CPU 100%），JDK8 尾插不成环但仍会丢数据、`size` 不准；
3. 读「核心要点」，对照两版差异，再看「进阶视角」里的排查步骤；
4. 准备追问：「JDK8 为什么改尾插」「HashMap 能不能放 null key」「`synchronizedMap` 为什么不够好」。

**读完自测**：

??? question "1. 同样是并发扩容，JDK7 和 JDK8 的故障表现为什么不同？"
    JDK7 头插法会在并发 `transfer` 时把链表节点顺序互相交叉，甚至形成 `A → B → A` 的环，`get`/`put` 掉进环里死循环，CPU 100%。JDK8 改成尾插法，不再成环，但「判断桶为空」和「写入」不是原子的：两线程同时判断同一桶为空会互相覆盖丢数据；`++size` 非原子也会让 `size` 失真。

??? question "2. 线上 CPU 100% 且怀疑是 HashMap，第一步怎么查？"
    用 `top -Hp <pid>` 找到吃满 CPU 的线程，把线程号转成十六进制后到 `jstack <pid>` 里找对应栈；若多个线程卡在 `HashMap.transfer`（JDK7）或反复扩容，再回头看是否有 `static`/成员变量的 HashMap 被多个线程写入。

## 核心要点

- JDK7：数组 + 链表，扩容采用头插法，并发下链表可能首尾相接成环，get/put 时 CPU 100%。
- JDK8：尾插法避免成环，但两个线程同时判断同一桶为空后会互相覆盖；`++size` 非原子，size 也会失真。
- 多线程映射必须用 `ConcurrentHashMap`；`Hashtable`、`Collections.synchronizedMap` 是全表一把锁，读读也互斥，性能差。

## 进阶视角

- 线上 CPU 100% 时用 `top -Hp` + `jstack` 看线程栈：若多个线程卡在 `HashMap.transfer`（JDK7）或持续扩容，基本可定位到并发共享 HashMap。
- 审查代码时关注 `static` / 成员变量的 HashMap 是否被多个线程写入；单例里的缓存尤其容易踩。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| JDK8 为什么改成尾插？ | 避免成环；同时保持链表元素顺序，扩容拆分后相对顺序不变。 |
| HashMap 允许 null key 吗？ | 允许，null key 的 hash 记为 0，放在 0 号桶；这也是与 ConcurrentHashMap 的关键差异之一。 |
| 为什么 `Collections.synchronizedMap` 不够好？ | 所有方法共用一把锁，读也串行；遍历仍需外部加锁，否则照样可能抛并发修改异常。 |
