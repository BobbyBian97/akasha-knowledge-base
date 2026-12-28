---
title: 不可变集合与防御性拷贝
description: 能在跨线程与跨模块边界识别共享可变集合的风险，并说清 List.of、Collections.unmodifiableXxx 与 Stream.toList 在可变性上的区别。
---

# 不可变集合与防御性拷贝

**一句话**：不可变集合能安全共享；`List.of` 真正不可变，`Collections.unmodifiableXxx` 只是只读视图，`Stream.toList()` 与 `Collectors.toList()` 的可变性不同。

## 核心要点

- `List.of` / `Set.of` / `Map.of`（Java 9+）：不可变、不允许 null、不可添加删除修改；尝试修改抛 `UnsupportedOperationException`。
- `Collections.unmodifiableList(list)`：只读视图，**原集合仍可修改**，视图内容跟着变；它不复制数据。
- `Stream.toList()`（Java 16+）：返回不可变列表，允许 null 元素；`Collectors.toList()` 返回一般为可变 ArrayList。
- 防御性拷贝：对外暴露可变集合前拷贝一份；构造器接收集合入参时也拷贝一份，避免外部修改影响内部状态。

## 进阶视角

- 跨线程共享配置或缓存快照时，用不可变集合发布一次，读者无需加锁；`volatile` 引用 + 不可变内容即可安全发布。
- 警惕「只读视图」误判：使用 `unmodifiableList` 包装的成员变量，如果原集合仍在内部被修改，外部看到的是变化后的内容，且可能在遍历时抛并发修改异常。
- 不可变集合自身线程安全，但其元素对象不一定不可变。

## 常见追问

| 追问 | 回答要点 |
| --- | --- |
| `unmodifiableList` 和 `List.copyOf` 区别？ | `unmodifiableList` 是视图、原集合变了它跟着变；`List.copyOf` 是不可变拷贝、独立快照且拒绝 null。 |
| `Stream.toList()` 与 `Collectors.toList()` 区别？ | 前者返回不可变列表（允许 null），后者通常返回可变 ArrayList。 |
| 不可变集合能防住所有并发问题吗？ | 不能；只保证集合结构不可变，元素对象本身若可变仍需同步或不可变设计。 |
