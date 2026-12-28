---
title: HashMap 原理（JDK8）
description: 能讲透哈希扰动、树化阈值与扩容拆分的取舍，并能结合业务场景说明容量与负载因子如何影响内存和查询性能。
---

# HashMap 原理（JDK8）

**一句话**：JDK8 的 HashMap 是「数组 + 链表 + 红黑树」，用 `(n - 1) & hash` 定位桶；关键数字：16、0.75、8、6、64、2 倍。

## 导学

**它从哪来**：数组按下标取值是 O(1)，但下标只能是一个整数；链表能一直往后挂，却得从头一个个找。业务里更常见的问题是「给我一个 key，尽快找到它对应的 value」——`HashMap` 的做法是把两者拼起来：先用 hash 把 key 映射成数组下标，冲突的元素挂在同一个下标后面。它换来的是平均 O(1) 的存取，代价是用空间换时间，以及冲突严重时性能会退化。

**先建立一个心智模型**：把 HashMap 想成一排带编号的快递柜。取件时报的不是名字，而是手机号（`hashCode`）；柜子只有 16 个，手机号却很长，所以柜子只认手机号的后几位——这就是哈希冲突的来源。为了不让号码的前半段白白浪费，HashMap 先把手机号的高位和低位搅在一起（扰动函数 `h ^ (h >>> 16)`），再对柜子数取余（容量是 2 的幂，所以写成 `(n - 1) & hash`）。同一个柜口已经有人时，少的往后排队（链表）；排到 8 个、柜子又足够多（容量 ≥ 64），就把队伍改成一棵按 hash 分支的红黑树；包裹总数超过柜子数的 0.75 时，柜子直接翻倍（2 倍扩容），新旧队伍按 `hash & oldCap` 一分为二，而且不用重新算手机号。

> 类比的边界：快递柜一格只放一件；HashMap 的一个桶里可以挂链表或红黑树。另外扩容后不是所有人都换柜子，有一部分人留在原地。

[![HashMap 原理（JDK8）知识图：① key 经 hashCode、扰动和 (n-1)&hash 定位桶；② 桶数组里冲突尾插链表，长度 ≥8 且容量 ≥64 转红黑树，≤6 退化；③ size 超过容量 ×0.75 时扩容 2 倍，按 hash & oldCap 拆成 lo 原位与 hi 后移 oldCap；底部是 put 主线与三个易错对照](assets/hashmap-principles-map.svg){ loading=lazy width=1280 height=800 }](assets/hashmap-principles-map.svg){ target="_blank" rel="noopener" }

> 图 `1280×800`：点击图片或[在新窗口打开原图](assets/hashmap-principles-map.svg)看细节；源文件是 [hashmap-principles-map.excalidraw](assets/hashmap-principles-map.excalidraw)，用 Excalidraw 打开修改后导出 SVG 覆盖同名文件即可。
>
> 读图：按 ① → ② → ③ 看，最后看底部 `put` 主线。**蓝** = 一次 put / get 的主线步骤；**金** = 必须记住的数字和位运算；**紫** = 快递柜类比；**绿** = 扩容拆分的结论；**红** = 最容易答错的三处。

**阅读路线**：

1. 先看图，把「key → 桶下标 → 桶里排队或成树 → 超 0.75 翻倍」这条主线顺一遍；
2. 记住六个数字：`16`（默认容量，第一次 put 才分配）、`0.75`（负载因子）、`8 / 6`（树化与退化阈值）、`64`（树化要求的最小容量）、`2 倍`（每次扩容的倍数）；
3. 读「核心要点」和「哈希扰动详解」，把 `h ^ (h >>> 16)` 用具体数值手算一遍；再点开「存放过程动画」，把 `put` 的每一步和图上 ① → ② 的流程对上号；
4. 读「手撕算法引导」，不看答案先把 `put` / `get` / 扩容拆分写一遍；最后看「进阶视角」和「常见追问」，重点准备「容量为什么是 2 的幂」「8 和 64 是什么关系」「扩容时怎么拆链」。

**读完自测**：

??? question "1. 容量是 2 的幂，对定位和扩容分别意味着什么？"
    定位：`(n - 1) & hash` 等价于 `hash % n`，但位运算更快；`n - 1` 的低位全是 1，hash 的每一个有效位都参与了取模。扩容：容量翻倍后只多出 1 位参与取模，只要看 `hash & oldCap` 是 0 还是 1，就能决定留在原桶还是后移 `oldCap`，不用重新算 hash。

??? question "2. 链表长度到了 8，一定会转成红黑树吗？"
    不一定：还要同时满足容量 ≥ 64；容量不够时先扩容，冲突通常会被拆开。反过来，已经树化的桶里节点数要降到 ≤ 6 才退化回链表，7 个节点时仍是树。

??? question "3. 为什么 `HashMap` 不直接用 `hashCode()` 算下标，而是先做 `h ^ (h >>> 16)`？"
    桶下标 `(n - 1) & hash` 只取 hash 的低位（容量 16 时只看低 4 位）。如果 key 的 hashCode 高位不同、低位相同，不扰动会全部挤进同一个桶。`h ^ (h >>> 16)` 把高 16 位折进低 16 位，让高位也参与选桶，而且一次移位 + 一次异或成本极低。详细过程见「哈希扰动详解」。

## 核心要点

- 容量是 2 的幂，取模改为 `(n - 1) & hash`；扰动函数 `h ^ (h >>> 16)` 让高 16 位参与计算，减少冲突。
- 冲突时链表尾插；链表长度 ≥ 8 **且** 容量 ≥ 64 转红黑树（树节点 ≤ 6 退化回链表）。
- `size > capacity * 0.75` 时扩容 2 倍；按 `hash & oldCap` 拆成 lo / hi 两条链迁移，无需重算 hash。
- put 流程：算 hash → 定位桶 → 空桶直放 → 首节点相同（hash 相等且 equals）则替换 → 否则链表/树遍历插入 → `++size` → 超阈值扩容。

## 哈希扰动详解

`HashMap` 定位桶时用的不是 `key.hashCode()` 的原值，而是经过扰动函数加工后的 `hash`。JDK8 的源码只有一行：

```java
static final int hash(Object key) {
    int h;
    return (key == null) ? 0 : (h = key.hashCode()) ^ (h >>> 16);
}
```

**先说结论**：扰动 = 无符号右移 16 位 + 异或。它把 32 位 hash 的高 16 位「折」进低 16 位，让高位也参与 `(n - 1) & hash` 的桶下标计算；高 16 位本身不变，低 16 位变成「原低 16 位 XOR 原高 16 位」。

**一、不扰动会怎样：下标只认低位**

`put` / `get` 的桶下标是 `(n - 1) & hash`，其中 n 是 2 的幂。设 `n = 2^k`，则 `n - 1` 的低 k 位全是 1、其余位全是 0。

- 按位与之后，只有 hash 的低 k 位能留下来：容量 16（k = 4）只看低 4 位，容量 32 只看低 5 位，容量 64 只看低 6 位。32 位里其余位直接被掩掉，完全没有参与选桶。
- 如果一批 key 的 `hashCode()` 恰好「高位不同、低位相同」，不扰动时它们会全部挤进同一个桶。比如下面几个值（低 16 位都是 0）：

| `hashCode` | 高 16 位 | 低 16 位 | 容量 16 时 `15 & h` |
| --- | --- | --- | --- |
| `0x00010000` | `0000 0000 0000 0001` | `0000 0000 0000 0000` | 0 |
| `0x00020000` | `0000 0000 0000 0010` | `0000 0000 0000 0000` | 0 |
| `0x00030000` | `0000 0000 0000 0011` | `0000 0000 0000 0000` | 0 |
| `0x00040000` | `0000 0000 0000 0100` | `0000 0000 0000 0000` | 0 |

四个不同的 key 全部落在 0 号桶，只能沿链表一个个比较。这不是假想情况：`Object.hashCode()` 的默认实现与对象地址（常见为 8 字节对齐）有关，自定义 `hashCode()` 也常出现只在高位有差异、或低位有规律重复的写法。

- `HashMap` 是通用容器，无法要求所有 key 的 `hashCode()` 都分布均匀；它只能在拿到 hashCode 之后做一次成本极低的二次加工，把高位的信息「借」给低位。

**二、扰动做了什么：高 16 位折进低 16 位**

把 32 位 `h` 拆成高 16 位 `H` 和低 16 位 `L`：

```text
h               = HHHH HHHH HHHH HHHH | LLLL LLLL LLLL LLLL
h >>> 16        = 0000 0000 0000 0000 | HHHH HHHH HHHH HHHH
h ^ (h >>> 16)  = HHHH HHHH HHHH HHHH | (LLLL LLLL LLLL LLLL
                                        XOR  HHHH HHHH HHHH HHHH)
```

- **高 16 位不变**：`h >>> 16` 的高 16 位是 0，异或后仍是 `H`。
- **低 16 位混合**：变成 `L XOR H`，原低位的每一位都与原高位的对应位异或了一次。高 16 位的差异（如上面例子里的 `0x0001`、`0x0002`、`0x0003`、`0x0004`）被折进低位，从而改变了桶下标。

为什么右移 16 位：

- `int` 是 32 位，右移 16 位正好把整个高半区搬到低半区；一次移位 + 一次异或就能让高 16 位全部参与低 16 位的计算，成本只有两条位运算指令。
- 更复杂的混合（多次移位异或、乘法散列）能进一步打散，但对常见 hashCode 收益有限，反而增加每次 `put` / `get` 的开销；JDK8 选了最便宜的方案，长链冲突交给红黑树兜底。

利用按位与对异或的分配律，还能写出桶下标的等价形式（n 是 2 的幂）：

```text
(n - 1) & (h ^ (h >>> 16))
= ((n - 1) & h) ^ ((n - 1) & (h >>> 16))
```

也就是说：扰动后的桶下标 = 「原低 k 位」XOR「原第 16 到 16+k-1 位」。容量不超过 `2^16`（65536）时，32 位 hashCode 的高、低两半都参与了选桶；容量上限是 `2^30`，最高 2 位始终用不到，但不影响常规场景下的分布。

**三、手算一遍**

以 `h = 0x12345678`、容量 `n = 16` 为例：

```java
int h = 0x12345678;
int hash = h ^ (h >>> 16);    // 0x1234444C：高 0x1234 不变，低 0x5678 ^ 0x1234 = 0x444C
int index = hash & (16 - 1);  // 0xC & 0xF = 12
```

对照不扰动时的 `0x12345678 & 15 = 8`：同一个 key，桶下标从 8 变成了 12。更多例子（容量均为 16）：

| 原始 `hashCode` | 不扰动 `15 & h` | 扰动后 `hash` | 扰动后 `15 & hash` |
| --- | --- | --- | --- |
| `0x00000001` | 1 | `0x00000001` | 1 |
| `0x00010001` | 1 | `0x00010000` | 0 |
| `0x00020000` | 0 | `0x00020002` | 2 |
| `0x00030000` | 0 | `0x00030003` | 3 |
| `0x12345678` | 8 | `0x1234444C` | 12 |

看第二行：`0x00000001` 与 `0x00010001` 不扰动时都落在 1 号桶；扰动后前者仍是 1，后者低 16 位变成 `0x0000`，落到 0 号桶，冲突被拆开。看第三、四行：低 16 位全是 0 的 `0x00020000`、`0x00030000` 不再挤在 0 号桶，而是被高位带到了 2、3 号桶。

**四、为什么用 `>>>` 和 `^`**

**为什么是无符号右移 `>>>`**：`>>>` 高位补 0，`>>` 高位补符号位。hashCode 可以是负数（最高位为 1），用 `>>` 时高 16 位会被补上 16 个 1，扰动结果的高 16 位被翻转：

```text
h        = 0x80000001
h >>> 16 = 0x00008000  ->  h ^ (h >>> 16) = 0x80008001（高 16 位保持 0x8000）
h >> 16  = 0xFFFF8000  ->  h ^ (h >> 16)  = 0x7FFF8001（高 16 位被翻成 0x7FFF）
```

小容量时桶下标只看低 16 位，暂时看不出差别；但容量超过 `2^16`、下标开始用到高位时，`>>` 的符号扩展就会把结果打乱。`>>>` 保证参与混合的是原始的高 16 位，而不是一串凭空补出来的 1。

**为什么是异或 `^`**：`h ^ (h >>> 16)` 在 32 位上是可逆的（已知结果 `y`，高 16 位就是原高 16 位，低 16 位再异或一次高 16 位就能还原 `h`），不会把两个不同的 hashCode 压成同一个 hash；`&` 和 `|` 会丢信息，容易制造新的碰撞。异或也只需要一条指令，适合放在每次查表都要走的路径上。

**为什么只做一次**：一次 16 位折叠已足以打散「高位有差异、低位相同」这类常见坏分布；更激进的扰动（如 MurmurHash 的乘法 + 多轮移位异或）成本更高，HashMap 把抗冲突的剩余工作交给了「链表 + 红黑树」。

**JDK7 与 JDK8 的差异**：JDK7 的扰动更长：

```java
h ^= (h >>> 20) ^ (h >>> 12);
return h ^ (h >>> 7) ^ (h >>> 4);
```

做了多轮移位异或；JDK8 简化为 `h ^ (h >>> 16)`，并把 `hash` 抽成独立静态方法，同时新增红黑树处理长链冲突。被问到时能说出两版写法和「JDK8 更简单、靠树化兜底」即可。

**五、和扩容、树化以及手撕代码的关系**

- 扰动后的 `hash` 会存进 `Node.hash` 字段；`put`、`get`、`remove` 后续定位和比较 key 都直接使用这个已算好的值，不会重复调用 `key.hashCode()` 和扰动。
- 扩容时判断节点留在原桶还是后移 `oldCap`，看的是 `e.hash & oldCap`，这里的 `e.hash` 已经是扰动后的 hash；所以扩容不需要重算 hashCode。容量翻倍，相当于参与选桶的掩码多出 1 位。
- 红黑树内部比较节点也先看 hash（hash 相同再按 key 比较），因此扰动后的 hash 也是树化后查找的依据之一。
- 手撕 `MyHashMap` 时同样要保留这一步：`int h = key == null ? 0 : key.hashCode(); h ^= h >>> 16;` 后存进 Node；`null` key 固定 hash 为 0，落在 0 号桶。

**六、扰动不是万能的**

- 两个 key 的 `hashCode()` 完全相同时（比如都返回 1，或只重写 `equals` 没按契约重写 `hashCode`），扰动是确定性函数，输出必然相同，仍会落在同一个桶。JDK8 会先挂链表，链长到 8 且容量 ≥ 64 时转红黑树，查询从 O(n) 降到 O(log n)，但仍比不过均匀分布。
- 两个不同的 hashCode 扰动后低 k 位碰巧相同，也会碰撞；扰动只降低概率，不消除冲突。HashMap 始终是「hash 相同且 `equals` 为 true 才算同一个 key，否则挂在链表 / 树里」。
- 所以 HashMap 防不住恶意构造碰撞：攻击者可以构造大量 hashCode 相同或低位相同的 key 拖慢查询；业务上要保证 key 的 `hashCode()` 分布良好，并对不可信输入做校验或限流。
- 另外不要把 `null` key 和 `hashCode()` 为 0 的普通 key 混淆：`null` 走固定 hash 0，普通 key 仍走扰动函数。

**面试 30 秒答法**：

> HashMap 用 `(n - 1) & hash` 定位桶，n 是 2 的幂，所以只看 hash 的低位；为了让高位也参与，JDK8 在 `hashCode()` 之后做一次 `h ^ (h >>> 16)`：无符号右移把高 16 位搬到低 16 位，再异或回原值，低 16 位变成高低两半混合，桶下标也随之改变。它只用一次移位和一次异或，不丢信息，能打散「高位不同、低位相同」的坏分布；但避免不了 hashCode 完全相同造成的冲突，那部分交给 `equals` 和链表 / 红黑树。JDK7 的扰动是多轮移位异或，JDK8 简化为一次，并把冲突兜底交给红黑树。

## 存放过程动画

下面用 8 个桶的示例演示 `put` 的存放过程：每个 key 先算出桶下标；桶为空就直接放入，桶已被占用就沿链表比较、相同 key 覆盖 value，否则尾插到链表末尾。点「播放」自动演示，或点「下一步」逐步查看。

<div class="ak-hm-demo" data-ak-hashmap-demo>
  <p class="ak-hm-demo__fallback">存放过程动画需要 JavaScript；静态流程可看上方知识图。</p>
</div>

## 手撕算法引导

**题目**：手写一个简化版 `MyHashMap<K, V>`：默认容量 16、负载因子 0.75，支持 `put` / `get` / `remove`；冲突用链表尾插；容量翻倍时按 `hash & oldCap` 拆分链表。红黑树不要求默写，但被追问时要能说清树化阈值。

先只看题目和每一步的小标题，自己在纸上写；卡住了再往下看代码，最后对照折叠块里的完整实现。

**先讲思路（开口 30 秒）**：

1. 用桶数组 `Node<K, V>[] table` 存链表头；每个节点保存 `hash`、`key`、`value`、`next`。
2. 计算 hash：key 为 `null` 时取 `0`，否则取 `key.hashCode()`，再做扰动 `h ^ (h >>> 16)`。
3. `put`：用 `(table.length - 1) & hash` 定位桶；空桶直接放新节点；否则沿链依次比较 `hash` 与 `equals`，相同就覆盖 value，不同就尾插；最后 `++size > threshold` 时扩容。
4. 扩容：容量翻倍，把每条旧链按 `(e.hash & oldCap) == 0` 拆成 lo（留在原位）和 hi（后移 `oldCap`）两条链，不需要重新计算 hash。

**第 1 步：节点、字段与 `hash`**

```java
static final class Node<K, V> {
    final int hash;
    final K key;
    V value;
    Node<K, V> next;

    Node(int hash, K key, V value, Node<K, V> next) {
        this.hash = hash;
        this.key = key;
        this.value = value;
        this.next = next;
    }
}

private static final int DEFAULT_CAPACITY = 16;
private static final float LOAD_FACTOR = 0.75f;

private Node<K, V>[] table;
private int size;
private int threshold;

static int hash(Object key) {
    int h = key == null ? 0 : key.hashCode();
    return h ^ (h >>> 16);
}
```

`table` 延迟到第一次 `put` 才分配；`threshold = capacity * 0.75`，容量 16 时第一次扩容发生在第 13 个元素插入后。

**第 2 步：`resize`（初始化与拆分）**

```java
@SuppressWarnings("unchecked")
private void resize() {
    int oldCap = table == null ? 0 : table.length;
    int newCap = oldCap == 0 ? DEFAULT_CAPACITY : oldCap << 1;
    Node<K, V>[] newTable = (Node<K, V>[]) new Node[newCap];
    if (oldCap > 0) {
        for (int i = 0; i < oldCap; i++) {
            Node<K, V> loHead = null, loTail = null;
            Node<K, V> hiHead = null, hiTail = null;
            for (Node<K, V> e = table[i]; e != null; e = e.next) {
                if ((e.hash & oldCap) == 0) {
                    if (loTail == null) {
                        loHead = e;
                    } else {
                        loTail.next = e;
                    }
                    loTail = e;
                } else {
                    if (hiTail == null) {
                        hiHead = e;
                    } else {
                        hiTail.next = e;
                    }
                    hiTail = e;
                }
            }
            if (loTail != null) {
                loTail.next = null;
                newTable[i] = loHead;
            }
            if (hiTail != null) {
                hiTail.next = null;
                newTable[i + oldCap] = hiHead;
            }
        }
    }
    table = newTable;
    threshold = (int) (newCap * LOAD_FACTOR);
}
```

为什么只看 `hash & oldCap`：容量是 2 的幂，扩容只多出最高那一位参与取模；旧容量 `oldCap = 16` 时，`hash` 的第 5 位为 0 就留在桶 `i`，为 1 就移到桶 `i + 16`。拆分后两条尾节点的 `next` 必须置 `null`，否则尾巴还挂着另一条链的节点。

**第 3 步：`put` / `get` / `remove`**

```java
public V put(K key, V value) {
    if (table == null) {
        resize();
    }
    int h = hash(key);
    int i = (table.length - 1) & h;
    Node<K, V> head = table[i];
    if (head == null) {
        table[i] = new Node<>(h, key, value, null);
    } else {
        Node<K, V> e = head;
        while (true) {
            if (e.hash == h && Objects.equals(e.key, key)) {
                V old = e.value;
                e.value = value;
                return old;
            }
            if (e.next == null) {
                e.next = new Node<>(h, key, value, null);
                break;
            }
            e = e.next;
        }
    }
    if (++size > threshold) {
        resize();
    }
    return null;
}

public V get(Object key) {
    if (table == null) {
        return null;
    }
    int h = hash(key);
    Node<K, V> e = table[(table.length - 1) & h];
    while (e != null) {
        if (e.hash == h && Objects.equals(e.key, key)) {
            return e.value;
        }
        e = e.next;
    }
    return null;
}

public V remove(Object key) {
    if (table == null) {
        return null;
    }
    int h = hash(key);
    int i = (table.length - 1) & h;
    Node<K, V> prev = null;
    Node<K, V> e = table[i];
    while (e != null) {
        if (e.hash == h && Objects.equals(e.key, key)) {
            if (prev == null) {
                table[i] = e.next;
            } else {
                prev.next = e.next;
            }
            size--;
            return e.value;
        }
        prev = e;
        e = e.next;
    }
    return null;
}
```

`Objects.equals(e.key, key)` 同时兼容 `null` key；覆盖已有 key 时直接返回旧值，不走 `++size`。`remove` 要单独处理删除头节点的分支。

**第 4 步：树化只答不写**

白板版只写链表就够。被追问时补：JDK8 在「链表长度 ≥ 8 且容量 ≥ 64」时把桶转红黑树；节点数降到 ≤ 6 时退化回链表；容量不足 64 时先扩容。手写红黑树成本太高，面试通常只要把阈值、退化条件和原因讲清。

**易错点**：

- `resize` 拆链后忘记 `loTail.next = null` 或 `hiTail.next = null`：尾节点会继续指向另一条链，可能重复遍历甚至成环。
- 比较 key 不能只用 `==`：先比 `hash`，再比 `Objects.equals`；只比 `hash` 会把哈希冲突的不同 key 误判为同一个。
- 覆盖已有 key 时提前 `return old`；如果继续走到 `++size`，`size` 会虚增、扩容也会提前发生。
- `put` 的扩容条件是插入后 `++size > threshold`；构造时 `threshold` 是 `newCap * 0.75`，不是 `newCap`。
- `(table.length - 1) & h` 依赖容量为 2 的幂；初始 16、扩容 `<< 1` 不能改坏。

**写完自查**：

- [ ] 连续 `put` 12 个不同 key，容量仍是 16；第 13 个插入后容量变为 32。
- [ ] 同一个 key 再 `put`：返回旧值、`size` 不变、值已更新。
- [ ] `hashCode` 分别为 0 和 16 的两个 key 在容量 16 时落在同一桶，扩容到 32 后分别落到桶 `i` 与 `i + 16`，两条链相对顺序不变。
- [ ] `null` key 可以 `put` / `get` / `remove`，落在 0 号桶。
- [ ] `remove` 头节点和非头节点都能接回链表，`size` 减 1。

??? example "完整参考实现（可直接编译）"

    ```java
    import java.util.Objects;

    public class MyHashMap<K, V> {
        static final class Node<K, V> {
            final int hash;
            final K key;
            V value;
            Node<K, V> next;

            Node(int hash, K key, V value, Node<K, V> next) {
                this.hash = hash;
                this.key = key;
                this.value = value;
                this.next = next;
            }
        }

        static final class Key {
            final int hashCode;
            final String name;

            Key(int hashCode, String name) {
                this.hashCode = hashCode;
                this.name = name;
            }

            @Override
            public int hashCode() {
                return hashCode;
            }

            @Override
            public boolean equals(Object o) {
                return o instanceof Key && name.equals(((Key) o).name);
            }
        }

        private static final int DEFAULT_CAPACITY = 16;
        private static final float LOAD_FACTOR = 0.75f;

        private Node<K, V>[] table;
        private int size;
        private int threshold;

        static int hash(Object key) {
            int h = key == null ? 0 : key.hashCode();
            return h ^ (h >>> 16);
        }

        public int size() {
            return size;
        }

        public V put(K key, V value) {
            if (table == null) {
                resize();
            }
            int h = hash(key);
            int i = (table.length - 1) & h;
            Node<K, V> head = table[i];
            if (head == null) {
                table[i] = new Node<>(h, key, value, null);
            } else {
                Node<K, V> e = head;
                while (true) {
                    if (e.hash == h && Objects.equals(e.key, key)) {
                        V old = e.value;
                        e.value = value;
                        return old;
                    }
                    if (e.next == null) {
                        e.next = new Node<>(h, key, value, null);
                        break;
                    }
                    e = e.next;
                }
            }
            if (++size > threshold) {
                resize();
            }
            return null;
        }

        public V get(Object key) {
            if (table == null) {
                return null;
            }
            int h = hash(key);
            Node<K, V> e = table[(table.length - 1) & h];
            while (e != null) {
                if (e.hash == h && Objects.equals(e.key, key)) {
                    return e.value;
                }
                e = e.next;
            }
            return null;
        }

        public V remove(Object key) {
            if (table == null) {
                return null;
            }
            int h = hash(key);
            int i = (table.length - 1) & h;
            Node<K, V> prev = null;
            Node<K, V> e = table[i];
            while (e != null) {
                if (e.hash == h && Objects.equals(e.key, key)) {
                    if (prev == null) {
                        table[i] = e.next;
                    } else {
                        prev.next = e.next;
                    }
                    size--;
                    return e.value;
                }
                prev = e;
                e = e.next;
            }
            return null;
        }

        @SuppressWarnings("unchecked")
        private void resize() {
            int oldCap = table == null ? 0 : table.length;
            int newCap = oldCap == 0 ? DEFAULT_CAPACITY : oldCap << 1;
            Node<K, V>[] newTable = (Node<K, V>[]) new Node[newCap];
            if (oldCap > 0) {
                for (int i = 0; i < oldCap; i++) {
                    Node<K, V> loHead = null, loTail = null;
                    Node<K, V> hiHead = null, hiTail = null;
                    for (Node<K, V> e = table[i]; e != null; e = e.next) {
                        if ((e.hash & oldCap) == 0) {
                            if (loTail == null) {
                                loHead = e;
                            } else {
                                loTail.next = e;
                            }
                            loTail = e;
                        } else {
                            if (hiTail == null) {
                                hiHead = e;
                            } else {
                                hiTail.next = e;
                            }
                            hiTail = e;
                        }
                    }
                    if (loTail != null) {
                        loTail.next = null;
                        newTable[i] = loHead;
                    }
                    if (hiTail != null) {
                        hiTail.next = null;
                        newTable[i + oldCap] = hiHead;
                    }
                }
            }
            table = newTable;
            threshold = (int) (newCap * LOAD_FACTOR);
        }

        public static void main(String[] args) {
            MyHashMap<Object, Integer> map = new MyHashMap<>();
            Key a = new Key(0, "a");
            Key b = new Key(16, "b");
            map.put(a, 1);
            map.put(b, 2);
            map.put(null, 0);
            for (int i = 0; i < 10; i++) {
                map.put("k" + i, i); // 第 13 个元素触发 16 -> 32 扩容
            }
            if (map.size() != 13 || map.get(a) != 1 || map.get(b) != 2 || map.get(null) != 0) {
                throw new AssertionError("resize split failed");
            }
            map.put("k0", 100);
            if (map.size() != 13 || map.get("k0") != 100) {
                throw new AssertionError("overwrite failed");
            }
            if (map.remove("k1") != 1 || map.get("k1") != null || map.size() != 12) {
                throw new AssertionError("remove failed");
            }
            if (map.remove(a) != 1 || map.get(a) != null) {
                throw new AssertionError("remove head failed");
            }
            System.out.println("MyHashMap OK, size=" + map.size());
        }
    }
    ```

## 进阶视角

- 容量与负载因子是内存和查询性能的旋钮：已知数据量时预设容量，避免扩容与 rehash 抖动。
- 用可变对象或未重写 `hashCode` / `equals` 的 key 做本地缓存，会出现「存得进、取不出」或内存泄漏。
- 多线程场景禁止直接用 HashMap：换 `ConcurrentHashMap`，或确保发布前不再修改（不可变共享）。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| 为什么容量必须是 2 的幂？ | 可用位运算代替取模；扩容时元素要么留在原位、要么移到「原位 + oldCap」，迁移简单。 |
| 为什么负载因子是 0.75？ | 冲突概率与空间占用的折中；同时 0.75 是 3/4，配合容量 2 的幂，`cap * 0.75` 仍是整数运算结果接近阈值的经典设定。 |
| 为什么树化阈值是 8？ | 哈希冲突长度服从泊松分布，链表长度到 8 的概率约千万分之一；红黑树节点更占内存，阈值太低不划算。 |
| 为什么树化还要求容量 ≥ 64？ | 小容量时冲突多是因为容量不足，应先扩容降低冲突，而不是过早树化。 |
| 扰动为什么用 `>>>` 而不是 `>>`？ | `>>>` 无符号右移、高位补 0，保留原始高 16 位；`>>` 对负的 hashCode 会在高 16 位补 1，污染扰动结果，容量超过 `2^16` 时下标会被打乱。 |
| 扰动能保证不冲突吗？ | 不能。它只降低「高位不同、低位相同」造成的冲突概率；hashCode 完全相同或扰动后低位仍相同的 key 依然落在同一个桶，由 `equals` + 链表 / 红黑树处理。 |
| JDK7 和 JDK8 的扰动有什么不同？ | JDK7 做多轮移位异或（`>>> 20` / `>>> 12` / `>>> 7` / `>>> 4`）；JDK8 简化为 `h ^ (h >>> 16)`，并用红黑树兜底长链冲突。 |
