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
4. 读「手撕算法引导」，把 `MyArrayList` 的扩容和 fail-fast 迭代器动手写一遍；最后看「进阶视角」和「常见追问」，重点准备「为什么是 1.5 倍」「为什么删倒数第二个有时不抛」「`subList` 和 `Arrays.asList` 的坑」。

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

## 手撕算法引导

**题目**：手写一个 `MyArrayList<E>`，支持 `add` / `get` / `remove(int)` 和带 fail-fast 校验的 `Iterator`（含 `Iterator.remove()`）。面试官主要看三件事：扩容倍数、移动元素的边界、`modCount` 校验。

先只看题目和每一步的小标题，自己在纸上写；卡住了再往下看代码，最后对照折叠块里的完整实现。

**先讲思路（开口 30 秒）**：

1. 用 `Object[] data` 存元素、`int size` 记有效个数、`int modCount` 记结构性修改次数。
2. `add` 前先确保容量：空数组首次分配 `10`，之后按 `old + (old >> 1)` 扩为 1.5 倍，用 `Arrays.copyOf` 复制到新数组。
3. `remove(index)` 把 `index` 之后的元素整体左移一格，把原末尾槽置 `null`，再 `size--`。
4. 迭代器创建时记下 `expectedModCount = modCount`；`next()` 前核对，不等就抛 `ConcurrentModificationException`；`Iterator.remove()` 删除后要同步 `expectedModCount`。

**第 1 步：字段、构造与 `size()`**

```java
public class MyArrayList<E> implements Iterable<E> {
    private Object[] data;
    private int size;
    private int modCount;

    public MyArrayList() {
        this.data = new Object[0]; // 无参构造不分配 10 个槽，首次 add 才扩
    }

    public int size() {
        return size;
    }
}
```

**第 2 步：扩容 `ensureCapacity`**

```java
private void ensureCapacity(int minCapacity) {
    if (minCapacity <= data.length) {
        return;
    }
    int oldCapacity = data.length;
    int newCapacity = oldCapacity == 0 ? 10 : oldCapacity + (oldCapacity >> 1);
    if (newCapacity < minCapacity) {
        newCapacity = minCapacity;
    }
    data = Arrays.copyOf(data, newCapacity);
}
```

`minCapacity` 是「这次至少要放下多少元素」，普通 `add` 传 `size + 1`；以后扩展 `addAll` 一次加很多元素时，1.5 倍之后仍不够就由 `newCapacity < minCapacity` 兜底。注意空数组第一次是直接到 `10`，不是 `0 + (0 >> 1)`。

**第 3 步：`add` / `get` / `remove`**

```java
public boolean add(E e) {
    ensureCapacity(size + 1);
    data[size++] = e;
    modCount++;
    return true;
}

@SuppressWarnings("unchecked")
public E get(int index) {
    checkIndex(index);
    return (E) data[index];
}

public E remove(int index) {
    checkIndex(index);
    @SuppressWarnings("unchecked")
    E old = (E) data[index];
    int moved = size - index - 1;
    if (moved > 0) {
        System.arraycopy(data, index + 1, data, index, moved);
    }
    data[--size] = null; // 置空，避免旧对象被数组强引用而无法回收
    modCount++;
    return old;
}

private void checkIndex(int index) {
    if (index < 0 || index >= size) {
        throw new IndexOutOfBoundsException("index=" + index + ", size=" + size);
    }
}
```

**第 4 步：fail-fast 迭代器**

```java
public Iterator<E> iterator() {
    return new Itr();
}

private class Itr implements Iterator<E> {
    private int cursor;
    private int lastRet = -1;
    private int expectedModCount = modCount;

    @Override
    public boolean hasNext() {
        return cursor != size;
    }

    @Override
    public E next() {
        checkForComodification();
        if (cursor >= size) {
            throw new NoSuchElementException();
        }
        @SuppressWarnings("unchecked")
        E e = (E) data[cursor];
        lastRet = cursor++;
        return e;
    }

    @Override
    public void remove() {
        if (lastRet < 0) {
            throw new IllegalStateException();
        }
        checkForComodification();
        MyArrayList.this.remove(lastRet);
        cursor = lastRet;
        lastRet = -1;
        expectedModCount = modCount;
    }

    private void checkForComodification() {
        if (modCount != expectedModCount) {
            throw new ConcurrentModificationException();
        }
    }
}
```

`remove()` 后把 `cursor` 退回 `lastRet`，是因为左移后下一个元素正好补到了 `lastRet` 这个位置；`lastRet` 置 `-1` 防止连续删两次；`expectedModCount = modCount` 让迭代器自己的删除不会被下一轮 `next()` 误判为并发修改。

**易错点**：

- 遍历用 `size` 不用 `data.length`：容量里的空槽会让遍历多走、`get` 越界。
- `remove` 的移动个数是 `size - index - 1`，别写成 `size - index`；末尾槽要置 `null`。
- 迭代器之外直接调用 `list.remove` 不会同步 `expectedModCount`，下一次 `next()` 就抛异常。
- 删倒数第二个元素有时不抛，是 `hasNext()` 先返回了 `false`、校验根本没执行，不是规则例外。

**写完自查**：

- [ ] 连续 `add` 11 个元素，容量按 `0 → 10 → 15` 变化。
- [ ] `remove(0)`、`remove(size - 1)`、空列表删除分别得到正确结果或越界异常。
- [ ] 在 `for-each` 中调用 `list.remove(i)` 删除非末尾元素，下一轮抛 `ConcurrentModificationException`；改用 `it.remove()` 不抛。
- [ ] 同一迭代器连续调用两次 `remove()` 抛 `IllegalStateException`。

??? example "完整参考实现（可直接编译）"

    ```java
    import java.util.Arrays;
    import java.util.ConcurrentModificationException;
    import java.util.Iterator;
    import java.util.NoSuchElementException;

    public class MyArrayList<E> implements Iterable<E> {
        private Object[] data;
        private int size;
        private int modCount;

        public MyArrayList() {
            this.data = new Object[0]; // 无参构造不分配 10 个槽，首次 add 才扩
        }

        public int size() {
            return size;
        }

        public boolean add(E e) {
            ensureCapacity(size + 1);
            data[size++] = e;
            modCount++;
            return true;
        }

        @SuppressWarnings("unchecked")
        public E get(int index) {
            checkIndex(index);
            return (E) data[index];
        }

        public E remove(int index) {
            checkIndex(index);
            @SuppressWarnings("unchecked")
            E old = (E) data[index];
            int moved = size - index - 1;
            if (moved > 0) {
                System.arraycopy(data, index + 1, data, index, moved);
            }
            data[--size] = null; // 置空，避免旧对象被数组强引用而无法回收
            modCount++;
            return old;
        }

        public Iterator<E> iterator() {
            return new Itr();
        }

        private void ensureCapacity(int minCapacity) {
            if (minCapacity <= data.length) {
                return;
            }
            int oldCapacity = data.length;
            int newCapacity = oldCapacity == 0 ? 10 : oldCapacity + (oldCapacity >> 1);
            if (newCapacity < minCapacity) {
                newCapacity = minCapacity;
            }
            data = Arrays.copyOf(data, newCapacity);
        }

        private void checkIndex(int index) {
            if (index < 0 || index >= size) {
                throw new IndexOutOfBoundsException("index=" + index + ", size=" + size);
            }
        }

        private class Itr implements Iterator<E> {
            private int cursor;
            private int lastRet = -1;
            private int expectedModCount = modCount;

            @Override
            public boolean hasNext() {
                return cursor != size;
            }

            @Override
            public E next() {
                checkForComodification();
                if (cursor >= size) {
                    throw new NoSuchElementException();
                }
                @SuppressWarnings("unchecked")
                E e = (E) data[cursor];
                lastRet = cursor++;
                return e;
            }

            @Override
            public void remove() {
                if (lastRet < 0) {
                    throw new IllegalStateException();
                }
                checkForComodification();
                MyArrayList.this.remove(lastRet);
                cursor = lastRet;
                lastRet = -1;
                expectedModCount = modCount;
            }

            private void checkForComodification() {
                if (modCount != expectedModCount) {
                    throw new ConcurrentModificationException();
                }
            }
        }

        public static void main(String[] args) {
            MyArrayList<String> list = new MyArrayList<>();
            for (int i = 0; i < 11; i++) {
                list.add("e" + i); // 容量 0 -> 10 -> 15
            }
            if (list.size() != 11 || !"e10".equals(list.get(10))) {
                throw new AssertionError("add/get failed");
            }
            list.remove(0);
            if (list.size() != 10 || !"e1".equals(list.get(0))) {
                throw new AssertionError("remove failed");
            }
            Iterator<String> it = list.iterator();
            while (it.hasNext()) {
                if ("e5".equals(it.next())) {
                    it.remove(); // 迭代器删除，不应触发 fail-fast
                }
            }
            if (list.size() != 9) {
                throw new AssertionError("iterator remove failed");
            }
            try {
                for (String s : list) {
                    list.add(s); // 遍历中结构性修改，下一轮 next() 抛 CME
                }
                throw new AssertionError("expected ConcurrentModificationException");
            } catch (ConcurrentModificationException expected) {
                // 预期
            }
            System.out.println("MyArrayList OK");
        }
    }
    ```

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
