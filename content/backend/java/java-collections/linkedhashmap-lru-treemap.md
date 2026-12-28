---
title: LinkedHashMap、LRU 与 TreeMap
description: 能基于访问顺序与 removeEldestEntry 实现可用的 LRU，并说清 LRU/LFU/W-TinyLFU 的淘汰差异与 TreeMap 的有序性代价。
---

# LinkedHashMap、LRU 与 TreeMap

**一句话**：LinkedHashMap = HashMap + 双向链表，`accessOrder = true` 时就是现成的 LRU；TreeMap 基于红黑树，按 key 有序。

## 导学

**它从哪来**：`HashMap` 只回答「按 key 找到值」，不回答顺序问题：想按插入先后遍历、想做「最近最少使用」淘汰、想查「比 key 大的最小那个」，它都不支持。`LinkedHashMap` 在 HashMap 上串了一条双向链表，补上「顺序」；`TreeMap` 换了一棵红黑树，补上「有序」。三者放在一起看，正好是一张「按 key 存取」的选型表。

**先建立一个心智模型**：LinkedHashMap 像一本带前后绳的登记簿：每个节点除了挂在桶里，还多出 `before` / `after` 两根绳子，把所有节点按顺序串成一条双向链。默认按进店顺序排队（`accessOrder = false`）；把 `accessOrder` 设成 `true` 后，每次有人被访问（`get` 或 `put`）就把他请到队尾，队头自然就是「最久没被访问的人」。再重写 `removeEldestEntry`，当 `size() > capacity` 返回 `true`，队头立刻被请出去——这就是现成的 LRU，`get` 和 `put` 都是 O(1)。TreeMap 则是另一本按 key 排好序的目录：红黑树让增删查都是 O(log n)，还能顺手做范围查询——`floorKey` 找「不大于 key 的最大键」，`subMap` 取一段区间。

> 类比的边界：登记簿的队列只负责记顺序，不会自动请人出去——必须重写 `removeEldestEntry` 才会触发淘汰；另外访问顺序模式下连 `get` 都会改链表，所以 LinkedHashMap 不是线程安全的。

[![LinkedHashMap、LRU 与 TreeMap 知识图：① LinkedHashMap = HashMap + 双向链表，默认插入顺序，accessOrder=true 时 get/put 把节点移到队尾；② LRU 用 new LinkedHashMap<>(cap, 0.75f, true) 并重写 removeEldestEntry，size() > cap 时淘汰队头；③ TreeMap 是红黑树，按 key 有序，O(log n)，支持 subMap / floorKey / ceilingKey；底部是 LRU、LFU、W-TinyLFU 选型与易错对照](assets/linkedhashmap-lru-treemap-map.svg){ loading=lazy width=1280 height=800 }](assets/linkedhashmap-lru-treemap-map.svg){ target="_blank" rel="noopener" }

> 图 `1280×800`：点击图片或[在新窗口打开原图](assets/linkedhashmap-lru-treemap-map.svg)看细节；源文件是 [linkedhashmap-lru-treemap-map.excalidraw](assets/linkedhashmap-lru-treemap-map.excalidraw)，用 Excalidraw 打开修改后导出 SVG 覆盖同名文件即可。
>
> 读图：先看 ① 的 `before / after` 双链表，再看 ② 里 `get(A)` 把 A 移到队尾、超容量时淘汰队头，最后看 ③ 的红黑树。**蓝** = 顺序与指针主线；**金** = 关键机制与被移到队尾的节点；**青** = 队列与树结构；**紫** = 登记簿类比；**绿** = 代码与结论；**红** = 易错与注意。

**阅读路线**：

1. 先看图 ①，弄清「HashMap 管定位，双向链表管顺序」，再分清 `accessOrder` 的 true / false；
2. 看图 ② 的 `get(A)` 移尾和 `put(D)` 淘汰队头，把三行构造 / 重写代码记住；
3. 读「核心要点」，然后看 ③ 的 TreeMap 树和范围查询 API；
4. 读「手撕算法引导」，不看答案手写一遍 `LRUCache`；最后看「进阶视角」与「常见追问」，重点准备 LRU/LFU/W-TinyLFU 的差异、TreeMap 比较器与 `equals` 一致性。

**读完自测**：

??? question "1. 用 LinkedHashMap 实现 LRU，必须改哪三处？"
    构造时传入 `accessOrder = true`（如 `new LinkedHashMap<>(cap, 0.75f, true)`），让每次访问把节点移到队尾；重写 `removeEldestEntry`，返回 `size() > capacity`；同时注意它不是线程安全的，并发场景要加锁或换 Caffeine。

??? question "2. 为什么 TreeMap 适合范围查询，而 LinkedHashMap 不适合？"
    TreeMap 按 key 有序（红黑树），可以用 `subMap`、`floorKey`、`ceilingKey` 做区间和邻近查询，代价是 O(log n) 和 key 必须实现 `Comparable` 或传入 `Comparator`。LinkedHashMap 的链表只记录插入或访问顺序，key 之间没有大小关系，只能从头遍历。

## 核心要点

- LinkedHashMap 默认维护插入顺序；`accessOrder = true` 时每次 get/put 把节点移到链表尾（`afterNodeAccess`）。
- LRU：重写 `removeEldestEntry`，返回 `size() > capacity` 即淘汰队头；构造 `new LinkedHashMap<>(cap, 0.75f, true)`。
- 手写 LRU 的骨架：HashMap + 双向链表，get / put 都是 O(1)。
- TreeMap：红黑树实现，按 key 有序，增删查 O(log n)；key 需实现 Comparable 或构造时传入 Comparator。

## 手撕算法引导

**题目**：手写 `LRUCache<K, V>`：构造时给定容量 `capacity`；`get(key)` 命中返回 value 并把该 key 标记为最近使用，未命中返回 `null`；`put(key, value)` 更新或插入，容量已满时淘汰最久未使用的 key。要求 `get` / `put` 平均 O(1)。

`TreeMap` 的红黑树不要求白板默写；这一节把高频的 LRU 手写练熟，被问到 `TreeMap` 时把有序性、`O(log n)` 和比较器讲清即可。

先只看题目和每一步的小标题，自己在纸上写；卡住了再往下看代码，最后对照折叠块里的完整实现。

**先讲思路（开口 30 秒）**：

1. `HashMap<K, Node>` 按 key 找到节点，保证查找 O(1)；双向链表维护使用顺序，保证移动、淘汰 O(1)。
2. 链表放两个哨兵 `head` / `tail`：`head.next` 是最近使用，`tail.prev` 是最久未使用，增删节点不用判空。
3. `get` 命中：把节点从链表中摘下，插到 `head` 后面，返回 value；未命中返回 `null`。
4. `put`：key 已存在就更新 value 并移到 `head` 后；不存在就新建节点插到 `head` 后，若插入前 `map.size() == capacity`，先淘汰 `tail.prev` 并从 map 中删除。

**第 1 步：节点、字段与哨兵**

```java
private static final class Node<K, V> {
    K key;
    V value;
    Node<K, V> prev;
    Node<K, V> next;

    Node(K key, V value) {
        this.key = key;
        this.value = value;
    }
}

private final int capacity;
private final Map<K, Node<K, V>> map = new HashMap<>();
private final Node<K, V> head = new Node<>(null, null); // 最近使用
private final Node<K, V> tail = new Node<>(null, null); // 最久未使用

public LRUCache(int capacity) {
    if (capacity <= 0) {
        throw new IllegalArgumentException("capacity must be > 0");
    }
    this.capacity = capacity;
    head.next = tail;
    tail.prev = head;
}
```

**第 2 步：链表基础操作**

```java
private void addToHead(Node<K, V> node) {
    node.prev = head;
    node.next = head.next;
    head.next.prev = node;
    head.next = node;
}

private void unlink(Node<K, V> node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
}

private void moveToHead(Node<K, V> node) {
    unlink(node);
    addToHead(node);
}
```

**第 3 步：`get`**

```java
public V get(K key) {
    Node<K, V> node = map.get(key);
    if (node == null) {
        return null;
    }
    moveToHead(node);
    return node.value;
}
```

**第 4 步：`put` 与淘汰**

```java
public void put(K key, V value) {
    Node<K, V> node = map.get(key);
    if (node != null) {
        node.value = value;
        moveToHead(node);
        return;
    }
    if (map.size() == capacity) {
        Node<K, V> oldest = tail.prev;
        unlink(oldest);
        map.remove(oldest.key);
    }
    Node<K, V> created = new Node<>(key, value);
    map.put(key, created);
    addToHead(created);
}
```

**第 5 步：JDK 库版（三处改动）**

```java
Map<K, V> cache = new LinkedHashMap<K, V>(capacity, 0.75f, true) {
    @Override
    protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
        return size() > capacity;
    }
};
```

构造参数 `true` 把 `accessOrder` 打开（按访问顺序而不是插入顺序）；重写 `removeEldestEntry`，在插入后 `size() > capacity` 时淘汰链表头。库版代码短，但 `HashMap` 和链表都在内部，面试官更想听你讲清上面那套手写结构；另外 `LinkedHashMap` 同样不是线程安全的。

**易错点**：

- 淘汰时只从链表 `unlink` 了 `tail.prev`，忘记 `map.remove(oldest.key)`：map 里还留着被淘汰的 key，`size()` 虚高，之后 `get` 还可能拿到已不在链表里的节点。
- `put` 遇到已存在的 key 必须走更新分支并 `moveToHead`，不能直接新建节点；否则链表和 map 会各自指向不同节点。
- 只有 `get` 命中才移动节点，未命中不能动链表。
- 节点必须保存 `key`，因为淘汰时拿到的是链表节点，要靠 `node.key` 反删 `map`。
- 先 `unlink` 再 `addToHead`，不要直接改一半指针；哨兵在构造时就接成 `head <-> tail`。
- 容量要校验 `> 0`，否则 `put` 会先插入再淘汰，容量语义错乱。

**写完自查**：

- [ ] `capacity = 2`，依次 `put(1, "a")`、`put(2, "b")`、`get(1)`、`put(3, "c")` 后，`get(2)` 返回 `null`，`get(1)` 和 `get(3)` 仍命中。
- [ ] 再次 `put` 已存在的 key：只更新 value 并移到最近，`size` 不变、不触发淘汰。
- [ ] `get` 不存在的 key 返回 `null`，不改变任何顺序。
- [ ] 任意操作后，`map.size()` 等于链表中的节点数（不含两个哨兵）。
- [ ] 能说出 `LinkedHashMap` 版的三处关键：`accessOrder = true`、重写 `removeEldestEntry`、注意线程安全。

??? example "完整参考实现（可直接编译）"

    ```java
    import java.util.HashMap;
    import java.util.Map;

    public class LRUCache<K, V> {
        private static final class Node<K, V> {
            K key;
            V value;
            Node<K, V> prev;
            Node<K, V> next;

            Node(K key, V value) {
                this.key = key;
                this.value = value;
            }
        }

        private final int capacity;
        private final Map<K, Node<K, V>> map = new HashMap<>();
        private final Node<K, V> head = new Node<>(null, null); // 最近使用
        private final Node<K, V> tail = new Node<>(null, null); // 最久未使用

        public LRUCache(int capacity) {
            if (capacity <= 0) {
                throw new IllegalArgumentException("capacity must be > 0");
            }
            this.capacity = capacity;
            head.next = tail;
            tail.prev = head;
        }

        public int size() {
            return map.size();
        }

        public V get(K key) {
            Node<K, V> node = map.get(key);
            if (node == null) {
                return null;
            }
            moveToHead(node);
            return node.value;
        }

        public void put(K key, V value) {
            Node<K, V> node = map.get(key);
            if (node != null) {
                node.value = value;
                moveToHead(node);
                return;
            }
            if (map.size() == capacity) {
                Node<K, V> oldest = tail.prev;
                unlink(oldest);
                map.remove(oldest.key);
            }
            Node<K, V> created = new Node<>(key, value);
            map.put(key, created);
            addToHead(created);
        }

        private void moveToHead(Node<K, V> node) {
            unlink(node);
            addToHead(node);
        }

        private void addToHead(Node<K, V> node) {
            node.prev = head;
            node.next = head.next;
            head.next.prev = node;
            head.next = node;
        }

        private void unlink(Node<K, V> node) {
            node.prev.next = node.next;
            node.next.prev = node.prev;
        }

        public static void main(String[] args) {
            LRUCache<Integer, String> cache = new LRUCache<>(2);
            cache.put(1, "a");
            cache.put(2, "b");
            if (!"a".equals(cache.get(1))) {
                throw new AssertionError("get hit failed");
            }
            cache.put(3, "c"); // 淘汰最久未使用的 2
            if (cache.get(2) != null) {
                throw new AssertionError("2 should be evicted");
            }
            if (!"a".equals(cache.get(1)) || !"c".equals(cache.get(3))) {
                throw new AssertionError("survivors failed");
            }
            cache.put(3, "cc"); // 更新已有 key，不新增、不淘汰
            if (cache.size() != 2 || !"cc".equals(cache.get(3))) {
                throw new AssertionError("update failed");
            }
            cache.get(1);       // 1 变最近，3 成为最久
            cache.put(4, "d"); // 淘汰 3
            if (cache.get(3) != null || !"d".equals(cache.get(4))) {
                throw new AssertionError("second eviction failed");
            }
            System.out.println("LRUCache OK");
        }
    }
    ```

## 进阶视角

- 纯 LRU 怕全量扫描冲掉热数据，生产更常用 LFU / W-TinyLFU（Caffeine）；选型要按访问模式判断。
- LinkedHashMap 非线程安全；并发本地缓存优先 Caffeine，或加锁封装并明确淘汰语义。
- TreeMap 适合需要范围查询（`subMap`、`floorKey`、`ceilingKey`）的场景，但要注意比较器与 equals 一致性。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| LinkedHashMap 怎么做到有序？ | 节点继承 HashMap.Node 并增加 `before/after` 指针，组成双向链表，插入或访问时调整指针。 |
| `removeEldestEntry` 何时被调用？ | 每次 put 之后调用，默认返回 false；重写后返回 true 即删除链表头节点。 |
| TreeMap 和 TreeSet 什么关系？ | TreeSet 内部持有一个 TreeMap，只用其 key；两者都是有序集合。 |
