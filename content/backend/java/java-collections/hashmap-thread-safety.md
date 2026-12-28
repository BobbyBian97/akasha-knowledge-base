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
4. 读「手撕算法引导」，从全表锁、读写锁写到分段锁；再准备追问：「JDK8 为什么改尾插」「HashMap 能不能放 null key」「`synchronizedMap` 为什么不够好」。

**读完自测**：

??? question "1. 同样是并发扩容，JDK7 和 JDK8 的故障表现为什么不同？"
    JDK7 头插法会在并发 `transfer` 时把链表节点顺序互相交叉，甚至形成 `A → B → A` 的环，`get`/`put` 掉进环里死循环，CPU 100%。JDK8 改成尾插法，不再成环，但「判断桶为空」和「写入」不是原子的：两线程同时判断同一桶为空会互相覆盖丢数据；`++size` 非原子也会让 `size` 失真。

??? question "2. 线上 CPU 100% 且怀疑是 HashMap，第一步怎么查？"
    用 `top -Hp <pid>` 找到吃满 CPU 的线程，把线程号转成十六进制后到 `jstack <pid>` 里找对应栈；若多个线程卡在 `HashMap.transfer`（JDK7）或反复扩容，再回头看是否有 `static`/成员变量的 HashMap 被多个线程写入。

## 核心要点

- JDK7：数组 + 链表，扩容采用头插法，并发下链表可能首尾相接成环，get/put 时 CPU 100%。
- JDK8：尾插法避免成环，但两个线程同时判断同一桶为空后会互相覆盖；`++size` 非原子，size 也会失真。
- 多线程映射必须用 `ConcurrentHashMap`；`Hashtable`、`Collections.synchronizedMap` 是全表一把锁，读读也互斥，性能差。

## 手撕算法引导

**题目**：手写一个线程安全的 `SegmentedMap<K, V>`：多线程同时 `put` / `get` / `remove` 不丢数据、不抛 `ConcurrentModificationException`，并且写操作按段并行。面试通常会从「给 `HashMap` 加锁」开始，再让你一步步优化到分段锁。

先只看题目和每一步的小标题，自己在纸上写；卡住了再往下看代码，最后对照折叠块里的完整实现。

**先讲思路（开口 30 秒）**：

1. 直接给所有方法加 `synchronized`（Hashtable 式）能保证正确，但读读、读写、写写全部互斥，吞吐差。
2. 换成读写锁：读读可以并发，写仍然独占，所有读还会被任意一次写阻塞。
3. 分段锁：按 key 的 hash 把数据分到 16 个段，每段是一个独立 `HashMap` + 一把 `ReentrantLock`；`get` / `put` / `remove` 只锁目标段，不同段可以并行写。
4. 段数取 2 的幂，用 `(h ^ (h >>> 16)) & (SEGMENT_COUNT - 1)` 定位段，保证同一个 key 永远落到同一段。

**第 1 步：全表一把锁**

```java
public synchronized V get(K key) {
    return map.get(key);
}

public synchronized V put(K key, V value) {
    return map.put(key, value);
}
```

这版和 `Hashtable`、`Collections.synchronizedMap` 是一个级别：正确，但任何时刻只有一个线程能访问 map。

**第 2 步：升级为读写锁**

```java
private final Map<K, V> map = new HashMap<>();
private final ReadWriteLock lock = new ReentrantReadWriteLock();
private final Lock read = lock.readLock();
private final Lock write = lock.writeLock();

public V get(K key) {
    read.lock();
    try {
        return map.get(key);
    } finally {
        read.unlock();
    }
}

public V put(K key, V value) {
    write.lock();
    try {
        return map.put(key, value);
    } finally {
        write.unlock();
    }
}
```

读锁可以被多个线程同时持有，`put` 的写锁仍然独占；比全表锁好一点，但一次写会挡住所有读，而且「先 `get` 再 `put`」这种复合操作如果不在同一把锁里完成，仍会被并发穿插。

**第 3 步：段数组与定位**

```java
private static final int SEGMENT_COUNT = 16; // 必须是 2 的幂

private final Map<K, V>[] segments;
private final ReentrantLock[] locks;

@SuppressWarnings("unchecked")
public SegmentedMap() {
    segments = new Map[SEGMENT_COUNT];
    locks = new ReentrantLock[SEGMENT_COUNT];
    for (int i = 0; i < SEGMENT_COUNT; i++) {
        segments[i] = new HashMap<>();
        locks[i] = new ReentrantLock();
    }
}

private int segmentOf(Object key) {
    int h = key == null ? 0 : key.hashCode();
    h ^= h >>> 16;
    return h & (SEGMENT_COUNT - 1);
}
```

`segmentOf` 与 HashMap 的扰动思路一致：先让高位参与运算，再对 2 的幂取低位，避免低位相同的 key 全挤进同一段。每个段内部仍是一个普通 `HashMap`，所以同一段内的读写仍要串行。

**第 4 步：`get` / `put` / `remove` 只锁目标段**

```java
public V get(K key) {
    int i = segmentOf(key);
    locks[i].lock();
    try {
        return segments[i].get(key);
    } finally {
        locks[i].unlock();
    }
}

public V put(K key, V value) {
    int i = segmentOf(key);
    locks[i].lock();
    try {
        return segments[i].put(key, value);
    } finally {
        locks[i].unlock();
    }
}

public V remove(K key) {
    int i = segmentOf(key);
    locks[i].lock();
    try {
        return segments[i].remove(key);
    } finally {
        locks[i].unlock();
    }
}
```

**第 5 步：`size()` 的弱一致**

```java
public int size() {
    int total = 0;
    for (int i = 0; i < SEGMENT_COUNT; i++) {
        locks[i].lock();
        try {
            total += segments[i].size();
        } finally {
            locks[i].unlock();
        }
    }
    return total;
}
```

逐段加锁、累加完就放锁，得到的是弱一致的估算值：统计过程中其他线程可能已经改了别的段。这与 `ConcurrentHashMap.size()` 的语义一致；如果业务要求精确总数，就只能全局锁住所有修改，或者说明业务根本不需要强一致计数。

**第 6 步：和 JDK 实现对照**

- JDK7 的 `ConcurrentHashMap`：`Segment[]` + 每个 `Segment` 继承 `ReentrantLock`，桶数组放在段里，原理和上面的分段锁一致。
- JDK8 的 `ConcurrentHashMap`：放弃分段锁，空桶用 CAS 插入，非空桶对桶头节点 `synchronized`，读操作依靠 `volatile` 无锁读。
- 被追问「为什么不用 `Collections.synchronizedMap`」时，答：全局一把锁读读互斥，遍历还需要调用方额外加锁。

**易错点**：

- 所有 `lock()` 都必须在 `finally` 里 `unlock()`；代码抛异常时漏解锁，会让后续线程永久阻塞。
- 读操作也要加段锁：这里的底层是 `HashMap`，不是线程安全的，节点字段也没有 `volatile`；不要照搬 JDK8 `ConcurrentHashMap` 的无锁读。
- `size()` 逐段统计只是弱一致；如果改成同时锁多个段，必须按固定顺序加锁，避免不同线程交叉持锁造成死锁。
- 复合操作（先 `get` 再 `put`、`containsKey` 再 `put`）如果分两次加锁，中间会被其他线程插入；需要的话在段锁内封装 `putIfAbsent` / `computeIfAbsent`。
- 不要让参与 `hashCode()` / `equals()` 的字段在作为 key 期间改变，否则前后落在不同的段。
- 段数必须是 2 的幂，`& (SEGMENT_COUNT - 1)` 才等价于取模。

**写完自查**：

- [ ] 8 个线程各 `put` 1000 个不同 key，全部 `join` 后 `size()` 为 8000，不抛异常、不丢数据。
- [ ] `get` / `put` / `remove` 的 `unlock()` 都写在 `finally` 里。
- [ ] `null` key 不会触发 `NullPointerException`，读写落在同一段。
- [ ] 能说出分段锁与 JDK7 `Segment`、JDK8 `ConcurrentHashMap` 的对应关系。

??? example "完整参考实现（可直接编译）"

    ```java
    import java.util.HashMap;
    import java.util.Map;
    import java.util.concurrent.locks.ReentrantLock;

    public class SegmentedMap<K, V> {
        private static final int SEGMENT_COUNT = 16; // 必须是 2 的幂

        private final Map<K, V>[] segments;
        private final ReentrantLock[] locks;

        @SuppressWarnings("unchecked")
        public SegmentedMap() {
            segments = new Map[SEGMENT_COUNT];
            locks = new ReentrantLock[SEGMENT_COUNT];
            for (int i = 0; i < SEGMENT_COUNT; i++) {
                segments[i] = new HashMap<>();
                locks[i] = new ReentrantLock();
            }
        }

        private int segmentOf(Object key) {
            int h = key == null ? 0 : key.hashCode();
            h ^= h >>> 16;
            return h & (SEGMENT_COUNT - 1);
        }

        public V get(K key) {
            int i = segmentOf(key);
            locks[i].lock();
            try {
                return segments[i].get(key);
            } finally {
                locks[i].unlock();
            }
        }

        public V put(K key, V value) {
            int i = segmentOf(key);
            locks[i].lock();
            try {
                return segments[i].put(key, value);
            } finally {
                locks[i].unlock();
            }
        }

        public V remove(K key) {
            int i = segmentOf(key);
            locks[i].lock();
            try {
                return segments[i].remove(key);
            } finally {
                locks[i].unlock();
            }
        }

        public int size() {
            int total = 0;
            for (int i = 0; i < SEGMENT_COUNT; i++) {
                locks[i].lock();
                try {
                    total += segments[i].size();
                } finally {
                    locks[i].unlock();
                }
            }
            return total;
        }

        public static void main(String[] args) throws Exception {
            final SegmentedMap<Integer, Integer> map = new SegmentedMap<>();
            final int threads = 8;
            final int perThread = 1000;
            Thread[] workers = new Thread[threads];
            for (int t = 0; t < threads; t++) {
                final int base = t * perThread;
                workers[t] = new Thread(() -> {
                    for (int i = 0; i < perThread; i++) {
                        map.put(base + i, i);
                        if (i % 10 == 0) {
                            map.get(base + i);
                        }
                    }
                });
                workers[t].start();
            }
            for (Thread worker : workers) {
                worker.join();
            }
            if (map.size() != threads * perThread) {
                throw new AssertionError("size=" + map.size());
            }
            map.put(null, 1);
            if (map.get(null) != 1 || map.remove(null) != 1) {
                throw new AssertionError("null key failed");
            }
            System.out.println("SegmentedMap OK, size=" + map.size());
        }
    }
    ```

## 进阶视角

- 线上 CPU 100% 时用 `top -Hp` + `jstack` 看线程栈：若多个线程卡在 `HashMap.transfer`（JDK7）或持续扩容，基本可定位到并发共享 HashMap。
- 审查代码时关注 `static` / 成员变量的 HashMap 是否被多个线程写入；单例里的缓存尤其容易踩。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| JDK8 为什么改成尾插？ | 避免成环；同时保持链表元素顺序，扩容拆分后相对顺序不变。 |
| HashMap 允许 null key 吗？ | 允许，null key 的 hash 记为 0，放在 0 号桶；这也是与 ConcurrentHashMap 的关键差异之一。 |
| 为什么 `Collections.synchronizedMap` 不够好？ | 所有方法共用一把锁，读也串行；遍历仍需外部加锁，否则照样可能抛并发修改异常。 |
