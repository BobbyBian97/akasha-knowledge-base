# Akasha 知识图谱静态站 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建成一个纯静态、由 GitHub Actions 自动发布的技术知识图谱站点，支持领域/主题/知识点浏览、图谱可视化、全文搜索与知识点内嵌动画。

**Architecture:** Markdown + YAML 是唯一事实来源；Python 构建脚本校验内容并生成节点/边/搜索索引；原生 ES Modules 前端用 Cytoscape.js、marked、DOMPurify、Fuse.js 在浏览器端渲染；GitHub Actions 构建并部署到 GitHub Pages。无数据库、无后端、无本地服务依赖。

**Tech Stack:** Python 3.12 + PyYAML（构建与测试）、原生 ES Modules、Cytoscape.js、marked、DOMPurify、Fuse.js、GitHub Actions、GitHub Pages。

**Spec:** `docs/superpowers/specs/2026-12-08-akasha-knowledge-base-design.md`

## Global Constraints

- 内容与代码全部存放在 GitHub 仓库；无数据库、无后端服务、无本地服务依赖。
- 构建依赖仅 PyYAML（测试用标准库 `unittest`）；前端库以本地文件形式 vendored，页面不依赖 CDN。
- 所有站点资源使用相对路径 + hash 路由，保证 GitHub Pages 子路径可用。
- ID 规则：domain 1 段、topic 2 段、concept 恰好 3 段；concept id 等于 `content/<domain>/<topic>/<concept>.md` 去掉扩展名。
- 关系类型仅 `prerequisite` / `related` / `compare` / `applies_to`；`contains` 由层级自动生成。
- `difficulty` 仅 `basic` / `intermediate` / `advanced`。
- 媒体单文件 > 5MB 输出警告、> 20MB 构建失败；不使用 Git LFS。
- 正文禁止 `<script>` 与 `on*` 事件属性；每个动画必须有 `alt` 或 `figcaption`。
- 提交信息使用 Conventional Commits（`feat` / `fix` / `test` / `docs` / `chore`）。
- 每个任务结束必须通过：`python -m unittest discover -s tools/tests -v`；涉及前端模块时另跑 `node --test tools/js-tests/`。

## File Map

| 文件 | 职责 |
|---|---|
| `ontology/domains.yaml` | 领域 → 主题树 |
| `ontology/relations.yaml` | 关系类型元数据 |
| `tools/build.py` | 内容校验、图谱数据生成、`_site/` 组装 |
| `tools/tests/test_build.py` | 构建与校验的单元/集成测试 |
| `site/index.html` | 站点入口 |
| `site/assets/style.css` | 全站样式与动画播放器样式 |
| `site/assets/app.js` | hash 路由、数据加载、页面渲染、搜索 |
| `site/assets/graph.js` | Cytoscape 图谱视图 |
| `site/assets/anim.js` | 分步动画播放器（DOM 部分） |
| `site/assets/lib/router.js` | hash 解析与构造（纯函数） |
| `site/assets/lib/asset-path.js` | 内容资源路径解析（纯函数） |
| `site/assets/lib/anim-core.js` | 动画步骤校验/归一化（纯函数） |
| `site/assets/lib/search-core.js` | 搜索词归一化与结果映射（纯函数） |
| `site/assets/vendor/` | cytoscape / marked / dompurify / fuse 本地副本与版本记录 |
| `site/assets/vendor/README.md` | vendor 库版本、来源、许可证 |
| `tools/js-tests/*.test.js` | 前端纯函数测试（Node 内置 test runner） |
| `package.json` | `{ "type": "module" }`，仅用于 Node 运行 ES Modules，无依赖 |
| `content/<domain>/<topic>/*.md` | 知识点内容 |
| `content/<domain>/<topic>/assets/` | 主题级图片/动画资源 |
| `.github/workflows/deploy.yml` | 测试 → 构建 → 部署 Pages |
| `.gitignore` | 忽略 `_site/`、`__pycache__/`、测试缓存 |
| `README.md` | 项目说明与内容维护指南 |
| `_site/` | 构建产物（不提交） |

---

### Task 1: 构建核心——front matter、本体与图谱数据

**Files:**
- Create: `ontology/domains.yaml`
- Create: `ontology/relations.yaml`
- Create: `tools/build.py`
- Create: `tools/tests/test_build.py`
- Modify: `.gitignore`

**Interfaces:**
- Produces: `BuildError(list[str])`、`BuildResult`（字段 `nodes` / `edges` / `search` / `relations` / `warnings`）、`parse_front_matter(text: str) -> tuple[dict, str]`、`collect(root: Path) -> BuildResult`。
- Task 2 会在 `collect` 中加入安全/资源校验；Task 3 会基于 `BuildResult` 增加 `build(root, out)`。

- [ ] **Step 1: 写失败测试（图数据与基础校验）**

创建 `tools/tests/test_build.py`：

```python
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import build

DOMAINS = """\
- id: java
  title: Java
  topics:
    - id: jvm
      title: JVM
"""

RELATIONS = """\
- id: prerequisite
  title: 前置
  directed: true
  color: "#e76f51"
- id: related
  title: 相关
  directed: false
  color: "#457b9d"
"""


def make_repo(root: Path, files: dict[str, str]) -> Path:
    (root / "ontology").mkdir(parents=True)
    (root / "ontology" / "domains.yaml").write_text(DOMAINS, encoding="utf-8")
    (root / "ontology" / "relations.yaml").write_text(RELATIONS, encoding="utf-8")
    for rel, text in files.items():
        path = root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
    return root


def concept(cid: str, *, relations: str = "", body: str = "正文内容。") -> str:
    domain, topic, _ = cid.split("/")
    relation_block = f"relations:\n{relations}" if relations else ""
    return (
        "---\n"
        f"id: {cid}\n"
        f"title: {cid} 标题\n"
        f"domain: {domain}\n"
        f"topic: {topic}\n"
        "tags: [tag]\n"
        "difficulty: basic\n"
        "summary: 一句话摘要\n"
        f"{relation_block}"
        "---\n"
        f"{body}\n"
    )


class CollectHappyPathTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = make_repo(Path(self.tmp.name), {
            "content/java/jvm/memory-model.md": concept("java/jvm/memory-model"),
            "content/java/jvm/gc.md": concept(
                "java/jvm/gc",
                relations="  prerequisite: [java/jvm/memory-model]\n",
            ),
        })

    def test_builds_domain_topic_and_concept_nodes(self):
        result = build.collect(self.root)
        self.assertEqual(
            [node["id"] for node in result.nodes],
            ["java", "java/jvm", "java/jvm/gc", "java/jvm/memory-model"],
        )
        self.assertEqual(sum(edge["type"] == "contains" for edge in result.edges), 3)

    def test_builds_relation_edges_and_search_index(self):
        result = build.collect(self.root)
        prereq = [edge for edge in result.edges if edge["type"] == "prerequisite"]
        self.assertEqual(prereq, [{
            "source": "java/jvm/gc",
            "target": "java/jvm/memory-model",
            "type": "prerequisite",
            "directed": True,
        }])
        self.assertEqual(len(result.search), 2)
        self.assertIn("正文内容", result.search[0]["body"])


class ValidationTests(unittest.TestCase):
    def collect_error(self, files: dict[str, str]) -> str:
        with tempfile.TemporaryDirectory() as tmp:
            root = make_repo(Path(tmp), files)
            with self.assertRaises(build.BuildError) as ctx:
                build.collect(root)
            return "\n".join(ctx.exception.args[0])

    def test_id_must_match_path(self):
        text = concept("java/jvm/gc").replace("id: java/jvm/gc", "id: java/jvm/other", 1)
        self.assertIn("必须与路径一致", self.collect_error({"content/java/jvm/gc.md": text}))

    def test_missing_required_field(self):
        text = concept("java/jvm/gc").replace("summary: 一句话摘要\n", "", 1)
        self.assertIn("summary", self.collect_error({"content/java/jvm/gc.md": text}))

    def test_unknown_topic(self):
        text = concept("java/jvm/gc").replace("topic: jvm", "topic: nope", 1)
        self.assertIn("未在本体中定义", self.collect_error({"content/java/jvm/gc.md": text}))
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `python -m unittest discover -s tools/tests -v`
Expected: FAIL，`ModuleNotFoundError: No module named 'build'`。

- [ ] **Step 3: 实现 `tools/build.py` 核心**

```python
#!/usr/bin/env python3
"""Validate Akasha content and assemble knowledge-graph data."""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

import yaml

DIFFICULTIES = {"basic", "intermediate", "advanced"}
RELATION_KEYS = ("prerequisite", "related", "compare", "applies_to")
UNDIRECTED = {"related", "compare"}


class BuildError(Exception):
    """Raised with a list of human-readable validation errors."""


@dataclass
class BuildResult:
    nodes: list[dict] = field(default_factory=list)
    edges: list[dict] = field(default_factory=list)
    search: list[dict] = field(default_factory=list)
    relations: list[dict] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def parse_front_matter(text: str) -> tuple[dict, str]:
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        raise ValueError("缺少 front matter 起始标记 ---")
    end = next((i for i in range(1, len(lines)) if lines[i].strip() == "---"), None)
    if end is None:
        raise ValueError("front matter 未闭合")
    try:
        meta = yaml.safe_load("\n".join(lines[1:end])) or {}
    except yaml.YAMLError as exc:
        raise ValueError(f"front matter YAML 解析失败: {exc}") from exc
    if not isinstance(meta, dict):
        raise ValueError("front matter 必须是键值对")
    return meta, "\n".join(lines[end + 1:]).strip()


def load_domains(root: Path, errors: list[str]) -> tuple[list[dict], dict[str, set[str]]]:
    path = root / "ontology" / "domains.yaml"
    if not path.is_file():
        errors.append("ontology/domains.yaml: 文件不存在")
        return [], {}
    try:
        data = yaml.safe_load(path.read_text(encoding="utf-8")) or []
    except yaml.YAMLError as exc:
        errors.append(f"ontology/domains.yaml: YAML 解析失败: {exc}")
        return [], {}
    if not isinstance(data, list):
        errors.append("ontology/domains.yaml: 顶层必须是数组")
        return [], {}
    domains: list[dict] = []
    topic_index: dict[str, set[str]] = {}
    for domain in data:
        if not isinstance(domain, dict) or not domain.get("id") or not domain.get("title"):
            errors.append("ontology/domains.yaml: 每个领域必须包含 id/title")
            continue
        domain_id = str(domain["id"])
        if domain_id in topic_index:
            errors.append(f"ontology/domains.yaml: 重复领域 {domain_id}")
            continue
        topics: list[dict] = []
        topic_index[domain_id] = set()
        for topic in domain.get("topics") or []:
            if not isinstance(topic, dict) or not topic.get("id") or not topic.get("title"):
                errors.append(f"ontology/domains.yaml: 领域 {domain_id} 的主题必须包含 id/title")
                continue
            topic_id = str(topic["id"])
            if topic_id in topic_index[domain_id]:
                errors.append(f"ontology/domains.yaml: 重复主题 {domain_id}/{topic_id}")
                continue
            topic_index[domain_id].add(topic_id)
            topics.append(topic)
        domains.append({**domain, "id": domain_id, "topics": topics})
    return domains, topic_index


def load_relations(root: Path, errors: list[str]) -> list[dict]:
    path = root / "ontology" / "relations.yaml"
    if not path.is_file():
        errors.append("ontology/relations.yaml: 文件不存在")
        return []
    try:
        data = yaml.safe_load(path.read_text(encoding="utf-8")) or []
    except yaml.YAMLError as exc:
        errors.append(f"ontology/relations.yaml: YAML 解析失败: {exc}")
        return []
    if not isinstance(data, list):
        errors.append("ontology/relations.yaml: 顶层必须是数组")
        return []
    relations: list[dict] = []
    seen: set[str] = set()
    for item in data:
        if not isinstance(item, dict) or not item.get("id") or not item.get("title"):
            errors.append("ontology/relations.yaml: 每项必须包含 id/title")
            continue
        relation_id = str(item["id"])
        if relation_id not in RELATION_KEYS:
            errors.append(f"ontology/relations.yaml: 未知关系类型 {relation_id}")
            continue
        if relation_id in seen:
            errors.append(f"ontology/relations.yaml: 重复关系类型 {relation_id}")
            continue
        seen.add(relation_id)
        relations.append({
            "id": relation_id,
            "title": item["title"],
            "directed": bool(item.get("directed", True)),
            "color": item.get("color", "#888888"),
        })
    return relations


def strip_markdown(body: str) -> str:
    text = re.sub(r"```.*?```", " ", body, flags=re.S)
    text = re.sub(r"<!--.*?-->", " ", text, flags=re.S)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", text)
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"[*_`>#~-]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def collect(root: Path) -> BuildResult:
    root = Path(root)
    errors: list[str] = []
    result = BuildResult()
    domains, topic_index = load_domains(root, errors)
    result.relations = load_relations(root, errors)

    content_dir = root / "content"
    if not content_dir.is_dir():
        errors.append("content/: 目录不存在")
    concept_files: list[tuple[Path, dict, str, str]] = []
    seen_ids: set[str] = set()
    candidates = sorted(content_dir.rglob("*.md")) if content_dir.is_dir() else []
    for md_path in candidates:
        rel_path = md_path.relative_to(root).as_posix()
        try:
            meta, body = parse_front_matter(md_path.read_text(encoding="utf-8"))
        except ValueError as exc:
            errors.append(f"{rel_path}: {exc}")
            continue
        for field_name in ("id", "title", "domain", "topic", "tags", "difficulty", "summary"):
            if meta.get(field_name) in (None, "", []):
                errors.append(f"{rel_path}:{field_name}: 缺少必填字段")
        if not body:
            errors.append(f"{rel_path}:body: 正文不能为空")
        concept_id = meta.get("id")
        expected = rel_path[:-3]
        if not isinstance(concept_id, str):
            errors.append(f"{rel_path}:id: 必须是字符串")
        else:
            if concept_id != expected:
                errors.append(f"{rel_path}:id: 必须与路径一致（期望 {expected}）")
            parts = concept_id.split("/")
            if len(parts) != 3:
                errors.append(f"{rel_path}:id: 必须恰好 3 段 domain/topic/concept")
            else:
                domain_id, topic_id = parts[0], parts[1]
                if meta.get("domain") != domain_id:
                    errors.append(f"{rel_path}:domain: 必须与路径一致（期望 {domain_id}）")
                if meta.get("topic") != topic_id:
                    errors.append(f"{rel_path}:topic: 必须与路径一致（期望 {topic_id}）")
                if topic_id not in topic_index.get(domain_id, set()):
                    errors.append(f"{rel_path}:topic: 主题 {domain_id}/{topic_id} 未在本体中定义")
            if concept_id in seen_ids:
                errors.append(f"{rel_path}:id: 重复的知识点 id {concept_id}")
            seen_ids.add(concept_id)
        if meta.get("difficulty") not in DIFFICULTIES:
            errors.append(f"{rel_path}:difficulty: 取值必须是 basic/intermediate/advanced")
        if not isinstance(meta.get("tags"), list):
            errors.append(f"{rel_path}:tags: 必须是数组")
        concept_files.append((md_path, meta, body, rel_path))

    if errors:
        raise BuildError(errors)

    concept_ids = {meta["id"] for _, meta, _, _ in concept_files}
    edges: list[dict] = []
    seen_edges: set[tuple[str, str, str]] = set()

    def add_edge(source: str, target: str, relation: str) -> None:
        directed = relation not in UNDIRECTED
        if not directed:
            source, target = sorted((source, target))
        key = (source, target, relation)
        if key in seen_edges:
            return
        seen_edges.add(key)
        edges.append({
            "source": source, "target": target,
            "type": relation, "directed": directed,
        })

    for domain in domains:
        domain_id = domain["id"]
        result.nodes.append({
            "id": domain_id, "type": "domain", "title": domain["title"],
            "description": domain.get("description", ""),
            "order": domain.get("order", 0),
        })
        for topic in domain["topics"]:
            topic_id = f"{domain_id}/{topic['id']}"
            result.nodes.append({
                "id": topic_id, "type": "topic", "title": topic["title"],
                "domain": domain_id, "description": topic.get("description", ""),
                "order": topic.get("order", 0),
            })
            add_edge(domain_id, topic_id, "contains")

    for _, meta, body, rel_path in sorted(concept_files, key=lambda item: item[1]["id"]):
        concept_id = meta["id"]
        result.nodes.append({
            "id": concept_id, "type": "concept", "title": meta["title"],
            "domain": meta["domain"], "topic": meta["topic"],
            "tags": meta["tags"], "difficulty": meta["difficulty"],
            "summary": meta["summary"], "path": rel_path,
        })
        add_edge(f"{meta['domain']}/{meta['topic']}", concept_id, "contains")
        for relation, targets in (meta.get("relations") or {}).items():
            if relation in RELATION_KEYS and isinstance(targets, list):
                for target in targets:
                    if isinstance(target, str) and target in concept_ids:
                        add_edge(concept_id, target, relation)
        result.search.append({
            "id": concept_id, "title": meta["title"],
            "summary": meta["summary"], "tags": meta["tags"],
            "body": strip_markdown(body),
        })

    result.edges = edges
    return result
```

- [ ] **Step 4: 创建本体配置**

`ontology/domains.yaml`：

```yaml
- id: java
  title: Java
  description: Java 语言、JVM 与生态
  order: 1
  topics:
    - id: jvm
      title: JVM
      description: 内存模型、类加载、垃圾回收
      order: 1
    - id: concurrency
      title: 并发编程
      order: 2
    - id: collections
      title: 集合框架
      order: 3
- id: python
  title: Python
  order: 2
  topics:
    - id: language-basics
      title: 语言基础
      order: 1
    - id: async
      title: 异步编程
      order: 2
    - id: packaging
      title: 依赖与打包
      order: 3
- id: mysql
  title: MySQL
  order: 3
  topics:
    - id: indexing
      title: 索引
      order: 1
    - id: transactions
      title: 事务
      order: 2
    - id: optimization
      title: 性能优化
      order: 3
- id: ops
  title: 运维
  order: 4
  topics:
    - id: linux
      title: Linux
      order: 1
    - id: networking
      title: 网络
      order: 2
    - id: containers
      title: 容器
      order: 3
```

`ontology/relations.yaml`：

```yaml
- id: prerequisite
  title: 前置
  directed: true
  color: "#e76f51"
- id: related
  title: 相关
  directed: false
  color: "#457b9d"
- id: compare
  title: 对比
  directed: false
  color: "#e9c46a"
- id: applies_to
  title: 应用
  directed: true
  color: "#2a9d8f"
```

- [ ] **Step 5: 更新 `.gitignore` 并运行测试**

在 `.gitignore` 末尾追加：

```gitignore
# 构建产物与缓存
_site/
__pycache__/
*.pyc
.pytest_cache/
```

Run: `python -m unittest discover -s tools/tests -v`
Expected: 5 个测试全部 PASS。

- [ ] **Step 6: 提交**

```bash
git add .gitignore ontology tools
git commit -m "feat(build): validate content and assemble graph data"
```

---
### Task 2: 内容安全与资源校验

**Files:**
- Modify: `tools/build.py`
- Modify: `tools/tests/test_build.py`

**Interfaces:**
- Consumes: Task 1 的 `collect`、`BuildResult`。
- Produces: `BodyInspector`、`scan_text(body: str) -> str`、`validate_asset_ref(...)`；`collect` 在返回前完成第 5.3 节全部校验。

- [ ] **Step 1: 追加失败测试**

在 `tools/tests/test_build.py` 末尾追加：

```python
class SecurityAndResourceTests(unittest.TestCase):
    def collect_error(self, files: dict[str, str]) -> str:
        with tempfile.TemporaryDirectory() as tmp:
            root = make_repo(Path(tmp), files)
            with self.assertRaises(build.BuildError) as ctx:
                build.collect(root)
            return "\n".join(ctx.exception.args[0])

    def happy_files(self, body: str) -> dict[str, str]:
        return {
            "content/java/jvm/gc.md": concept("java/jvm/gc", body=body),
            "content/java/jvm/assets/diagram.svg": "<svg xmlns='http://www.w3.org/2000/svg'/>",
        }

    def test_script_tag_rejected(self):
        msg = self.collect_error(self.happy_files('<script>alert(1)</script>'))
        self.assertIn("禁止 <script>", msg)

    def test_event_handler_rejected(self):
        msg = self.collect_error(self.happy_files('<img src="assets/diagram.svg" onclick="x()">'))
        self.assertIn("禁止 <script>", msg)

    def test_missing_asset_rejected(self):
        msg = self.collect_error(self.happy_files("![图](assets/nope.svg)"))
        self.assertIn("资源不存在", msg)

    def test_asset_outside_assets_dir_rejected(self):
        msg = self.collect_error(self.happy_files("![图](../other/diagram.svg)"))
        self.assertIn("assets/ 目录内", msg)

    def test_anim_steps_must_be_contiguous(self):
        body = (
            '<figure data-anim><div data-step="1">a</div>'
            '<div data-step="3">c</div></figure>'
        )
        msg = self.collect_error(self.happy_files(body))
        self.assertIn("data-step 必须从 1 开始连续且不重复", msg)

    def test_unknown_relation_target_rejected(self):
        text = concept("java/jvm/gc", relations="  prerequisite: [java/jvm/nope]\n")
        msg = self.collect_error({"content/java/jvm/gc.md": text})
        self.assertIn("悬空引用", msg)

    def test_self_relation_rejected(self):
        text = concept("java/jvm/gc", relations="  related: [java/jvm/gc]\n")
        msg = self.collect_error({"content/java/jvm/gc.md": text})
        self.assertIn("不允许自引用", msg)

    def test_undirected_relation_deduplicated(self):
        files = {
            "content/java/jvm/memory-model.md": concept(
                "java/jvm/memory-model",
                relations="  related: [java/jvm/gc]\n",
            ),
            "content/java/jvm/gc.md": concept(
                "java/jvm/gc",
                relations="  related: [java/jvm/memory-model]\n",
            ),
        }
        with tempfile.TemporaryDirectory() as tmp:
            result = build.collect(make_repo(Path(tmp), files))
        related = [edge for edge in result.edges if edge["type"] == "related"]
        self.assertEqual(len(related), 1)
        self.assertEqual(related[0]["source"], "java/jvm/gc")
        self.assertEqual(related[0]["target"], "java/jvm/memory-model")

    def test_media_size_limits(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = make_repo(Path(tmp), {
                "content/java/jvm/gc.md": concept("java/jvm/gc"),
                "content/java/jvm/assets/big.svg": "x" * 11,
            })
            with patch.object(build, "WARN_MEDIA_BYTES", 5), patch.object(build, "MAX_MEDIA_BYTES", 10):
                with self.assertRaises(build.BuildError) as ctx:
                    build.collect(root)
            self.assertIn("超过 20MB 上限", "\n".join(ctx.exception.args[0]))
        with tempfile.TemporaryDirectory() as tmp:
            root = make_repo(Path(tmp), {
                "content/java/jvm/gc.md": concept("java/jvm/gc"),
                "content/java/jvm/assets/warn.svg": "x" * 6,
            })
            with patch.object(build, "WARN_MEDIA_BYTES", 5), patch.object(build, "MAX_MEDIA_BYTES", 100):
                result = build.collect(root)
            self.assertTrue(any("建议压缩" in warning for warning in result.warnings))
```

同时在文件顶部补充 `from unittest.mock import patch`。

- [ ] **Step 2: 运行测试，确认失败**

Run: `python -m unittest discover -s tools/tests -v`
Expected: 新增 9 个测试 FAIL（`BuildError` 未抛出或属性不存在）。

- [ ] **Step 3: 实现安全与资源校验**

在 `tools/build.py` 顶部补充导入与常量：

```python
import sys
from html.parser import HTMLParser
from urllib.parse import unquote

MEDIA_EXTS = {".svg", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".webm"}
WARN_MEDIA_BYTES = 5 * 1024 * 1024
MAX_MEDIA_BYTES = 20 * 1024 * 1024
VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
}
```

在 `strip_markdown` 之前新增：

```python
def scan_text(body: str) -> str:
    """去掉代码块、行内代码与 HTML 注释，避免示例代码触发安全检查。"""
    text = re.sub(r"```.*?```", " ", body, flags=re.S)
    text = re.sub(r"`[^`\n]*`", " ", text)
    return re.sub(r"<!--.*?-->", " ", text, flags=re.S)


def is_local_ref(ref: str) -> bool:
    ref = ref.strip()
    return not (
        re.match(r"^[a-z][a-z0-9+.-]*:", ref, flags=re.I)
        or ref.startswith("//")
        or ref.startswith("#")
    )


class BodyInspector(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.has_script = False
        self.asset_refs: list[str] = []
        self.anim_steps: list[list[int]] = []
        self._stack: list[tuple[str, list[int] | None]] = []

    def handle_starttag(self, tag, attrs) -> None:
        values = dict(attrs)
        if tag == "script" or any(key.startswith("on") for key in values):
            self.has_script = True
        if tag in {"img", "source", "video", "audio"}:
            for key in ("src", "poster"):
                ref = values.get(key)
                if ref and is_local_ref(ref):
                    self.asset_refs.append(ref)
        steps = None
        if "data-anim" in values:
            steps = []
            self.anim_steps.append(steps)
        if tag not in VOID_TAGS:
            self._stack.append((tag, steps))
        if "data-step" in values:
            owner = next(
                (item for _, item in reversed(self._stack) if item is not None),
                None,
            )
            if owner is not None:
                try:
                    owner.append(int(values.get("data-step") or ""))
                except ValueError:
                    owner.append(-1)

    def handle_startendtag(self, tag, attrs) -> None:
        self.handle_starttag(tag, attrs)
        if tag not in VOID_TAGS:
            self.handle_endtag(tag)

    def handle_endtag(self, tag) -> None:
        for index in range(len(self._stack) - 1, -1, -1):
            if self._stack[index][0] == tag:
                del self._stack[index:]
                return


def validate_asset_ref(md_path: Path, rel_path: str, ref: str, errors: list[str]) -> None:
    clean = unquote(ref.split("#", 1)[0].split("?", 1)[0])
    if not clean:
        return
    concept_dir = md_path.parent
    assets_dir = (concept_dir / "assets").resolve()
    resolved = (concept_dir / clean).resolve()
    if not resolved.is_relative_to(assets_dir):
        errors.append(f"{rel_path}:body: 资源 {clean} 必须位于主题 assets/ 目录内")
    elif not resolved.is_file():
        errors.append(f"{rel_path}:body: 资源不存在: {clean}")


def validate_body(md_path: Path, rel_path: str, body: str, errors: list[str]) -> None:
    text = scan_text(body)
    inspector = BodyInspector()
    try:
        inspector.feed(text)
        inspector.close()
    except Exception as exc:  # HTMLParser 对极端输入可能抛错
        errors.append(f"{rel_path}:body: HTML 解析失败: {exc}")
        return
    if inspector.has_script:
        errors.append(f"{rel_path}:body: 禁止 <script> 与 on* 事件属性")
    refs = inspector.asset_refs + re.findall(r"!\[[^\]]*\]\(([^)\s]+)", text)
    for ref in refs:
        validate_asset_ref(md_path, rel_path, ref, errors)
    for steps in inspector.anim_steps:
        if not steps:
            errors.append(f"{rel_path}:body: data-anim 容器至少需要一个 data-step")
        elif sorted(steps) != list(range(1, len(steps) + 1)):
            errors.append(
                f"{rel_path}:body: data-step 必须从 1 开始连续且不重复，实际为 {steps}"
            )


def check_media_sizes(root: Path, errors: list[str], warnings: list[str]) -> None:
    content_dir = root / "content"
    if not content_dir.is_dir():
        return
    for path in content_dir.rglob("*"):
        if not path.is_file() or path.suffix.lower() not in MEDIA_EXTS:
            continue
        size = path.stat().st_size
        rel_path = path.relative_to(root).as_posix()
        if size > MAX_MEDIA_BYTES:
            errors.append(f"{rel_path}: 媒体文件 {size} 字节超过 20MB 上限")
        elif size > WARN_MEDIA_BYTES:
            warnings.append(f"{rel_path}: 媒体文件 {size} 字节超过 5MB，建议压缩")
```

在 `collect` 的概念循环中，把 `concept_files.append(...)` 之前补一行：

```python
        validate_body(md_path, rel_path, body, errors)
```

将 `collect` 中 `if errors: raise BuildError(errors)` 的位置移动到关系校验之后，并插入：

```python
    concept_ids = {
        meta["id"] for _, meta, _, _ in concept_files
        if isinstance(meta.get("id"), str)
    }
    for _, meta, _, rel_path in concept_files:
        relations = meta.get("relations") or {}
        if not isinstance(relations, dict):
            errors.append(f"{rel_path}:relations: 必须是键值对")
            continue
        for relation, targets in relations.items():
            if relation not in RELATION_KEYS:
                errors.append(f"{rel_path}:relations.{relation}: 未知的关系类型")
                continue
            if not isinstance(targets, list):
                errors.append(f"{rel_path}:relations.{relation}: 必须是数组")
                continue
            for target in targets:
                if not isinstance(target, str):
                    errors.append(f"{rel_path}:relations.{relation}: 目标必须是字符串 id")
                elif target == meta.get("id"):
                    errors.append(f"{rel_path}:relations.{relation}: 不允许自引用")
                elif target not in concept_ids:
                    errors.append(f"{rel_path}:relations.{relation}: 悬空引用 {target}")
    check_media_sizes(root, errors, result.warnings)
    if errors:
        raise BuildError(errors)
```

- [ ] **Step 4: 运行全部测试**

Run: `python -m unittest discover -s tools/tests -v`
Expected: 14 个测试全部 PASS。

- [ ] **Step 5: 提交**

```bash
git add tools/build.py tools/tests/test_build.py
git commit -m "feat(build): reject unsafe html, broken assets, and invalid relations"
```

---

### Task 3: 产物生成、站点组装与命令行

**Files:**
- Modify: `tools/build.py`
- Modify: `tools/tests/test_build.py`
- Create: `site/index.html`
- Create: `site/assets/style.css`
- Create: `content/.gitkeep`

**Interfaces:**
- Consumes: Task 1/2 的 `collect`。
- Produces: `build(root: Path, out: Path) -> BuildResult`、`main() -> int`；`_site/data/{nodes,edges,search,relations}.json`；`_site/content/**`。

- [ ] **Step 1: 追加失败测试**

在 `tools/tests/test_build.py` 顶部补 `import json`，并追加：

```python
class BuildOutputTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = make_repo(Path(self.tmp.name), {
            "content/java/jvm/gc.md": concept("java/jvm/gc"),
            "site/index.html": "<!doctype html><title>test</title>",
            "site/assets/style.css": "body{}",
        })
        self.out = self.root / "_site"

    def test_writes_json_data_and_copies_sources(self):
        result = build.build(self.root, self.out)
        self.assertTrue((self.out / "index.html").is_file())
        self.assertTrue((self.out / "assets" / "style.css").is_file())
        self.assertTrue((self.out / "content" / "java" / "jvm" / "gc.md").is_file())
        nodes = json.loads((self.out / "data" / "nodes.json").read_text(encoding="utf-8"))
        edges = json.loads((self.out / "data" / "edges.json").read_text(encoding="utf-8"))
        search = json.loads((self.out / "data" / "search.json").read_text(encoding="utf-8"))
        relations = json.loads((self.out / "data" / "relations.json").read_text(encoding="utf-8"))
        self.assertEqual(len(nodes), len(result.nodes))
        self.assertEqual(len(edges), len(result.edges))
        self.assertEqual(len(search), 1)
        self.assertEqual(relations[0]["id"], "prerequisite")

    def test_validation_failure_writes_nothing(self):
        broken = concept("java/jvm/gc").replace("id: java/jvm/gc", "id: java/jvm/other", 1)
        (self.root / "content" / "java" / "jvm" / "gc.md").write_text(broken, encoding="utf-8")
        with self.assertRaises(build.BuildError):
            build.build(self.root, self.out)
        self.assertFalse(self.out.exists())
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `python -m unittest discover -s tools/tests -v`
Expected: 新测试 FAIL，`AttributeError: module 'build' has no attribute 'build'`。

- [ ] **Step 3: 实现 `build` 与 `main`**

在 `tools/build.py` 顶部补充 `import json`、`import shutil`，并在文件末尾追加：

```python
def build(root: Path, out: Path) -> BuildResult:
    root, out = Path(root), Path(out)
    result = collect(root)
    if not (root / "site").is_dir():
        raise BuildError(["site/: 目录不存在"])
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(root / "site", out)
    shutil.copytree(root / "content", out / "content")
    data_dir = out / "data"
    data_dir.mkdir(parents=True, exist_ok=True)
    payloads = {
        "nodes": result.nodes,
        "edges": result.edges,
        "search": result.search,
        "relations": result.relations,
    }
    for name, payload in payloads.items():
        (data_dir / f"{name}.json").write_text(
            json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
    return result


def main() -> int:
    root = Path(__file__).resolve().parents[1]
    out = root / "_site"
    try:
        result = build(root, out)
    except BuildError as exc:
        print("\n".join(exc.args[0]), file=sys.stderr)
        return 1
    for warning in result.warnings:
        print(f"WARNING: {warning}", file=sys.stderr)
    print(f"Built {len(result.nodes)} nodes, {len(result.edges)} edges -> {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

- [ ] **Step 4: 创建最小站点壳与内容占位**

`site/index.html`：

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Akasha 知识图谱</title>
  <link rel="stylesheet" href="assets/style.css">
</head>
<body>
  <header class="site-header">
    <a class="brand" href="#/">Akasha</a>
  </header>
  <main id="app">
    <p class="notice">知识图谱构建中……</p>
  </main>
</body>
</html>
```

`site/assets/style.css`：

```css
:root {
  color-scheme: light dark;
  --bg: #faf9f6;
  --fg: #1f2933;
  --muted: #6b7280;
  --card: #ffffff;
  --border: #e5e7eb;
  --accent: #2a6f97;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #12161a;
    --fg: #e5e7eb;
    --muted: #9ca3af;
    --card: #1a2027;
    --border: #2b333c;
    --accent: #63b3ed;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font-family: system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  line-height: 1.7;
}
.site-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem 1.5rem;
  border-bottom: 1px solid var(--border);
  background: var(--card);
}
.brand { font-weight: 700; color: var(--fg); text-decoration: none; }
.notice { color: var(--muted); padding: 2rem 1.5rem; }
```

`content/.gitkeep`：空文件。

- [ ] **Step 5: 运行真实构建并验证产物**

Run:

```bash
python -m unittest discover -s tools/tests -v
python tools/build.py
```

Expected:
- 16 个测试 PASS。
- 输出 `Built 16 nodes, 12 edges -> .../_site`（4 领域 + 12 主题节点）。
- `_site/data/nodes.json`、`edges.json`、`search.json`、`relations.json` 均存在。

- [ ] **Step 6: 提交**

```bash
git add site content/.gitkeep tools/build.py tools/tests/test_build.py
git commit -m "feat(build): emit site data and assemble _site output"
```

---
### Task 4: 前端依赖 vendoring 与 Node 测试骨架

**Files:**
- Create: `package.json`
- Create: `site/assets/vendor/cytoscape.min.js`、`marked.min.js`、`purify.min.js`、`fuse.min.js`
- Create: `site/assets/vendor/cytoscape.LICENSE`、`marked.LICENSE`、`purify.LICENSE`、`fuse.LICENSE`
- Create: `site/assets/vendor/README.md`
- Create: `tools/js-tests/vendor.test.js`

**Interfaces:**
- Produces: 浏览器全局 `cytoscape`、`marked`、`DOMPurify`、`Fuse`；`package.json` 的 `"type": "module"` 让 Node 测试可直接 import `site/assets/lib/*.js`。

- [ ] **Step 1: 写失败测试**

`tools/js-tests/vendor.test.js`：

```js
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const vendor = new URL("../../site/assets/vendor/", import.meta.url);

for (const name of ["cytoscape.min.js", "marked.min.js", "purify.min.js", "fuse.min.js"]) {
  test(`${name} is vendored`, () => {
    const source = readFileSync(new URL(name, vendor), "utf8");
    assert.ok(source.length > 10_000, `${name} looks truncated`);
  });
}

for (const name of ["cytoscape.LICENSE", "marked.LICENSE", "purify.LICENSE", "fuse.LICENSE"]) {
  test(`${name} is vendored`, () => {
    const text = readFileSync(new URL(name, vendor), "utf8");
    assert.ok(text.length > 100, `${name} looks truncated`);
  });
}
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `node --test tools/js-tests/`
Expected: FAIL（`ENOENT`，vendor 文件不存在）。

- [ ] **Step 3: 创建 `package.json` 并下载 vendor 文件**

`package.json`：

```json
{
  "name": "akasha-knowledge-base",
  "private": true,
  "type": "module",
  "scripts": {
    "test:js": "node --test tools/js-tests/"
  }
}
```

下载命令（版本已确认可用）：

```bash
mkdir -p site/assets/vendor
curl -fL --retry 3 -o site/assets/vendor/cytoscape.min.js https://unpkg.com/cytoscape@3.30.4/dist/cytoscape.min.js
curl -fL --retry 3 -o site/assets/vendor/marked.min.js https://unpkg.com/marked@12.0.2/marked.min.js
curl -fL --retry 3 -o site/assets/vendor/purify.min.js https://unpkg.com/dompurify@3.2.4/dist/purify.min.js
curl -fL --retry 3 -o site/assets/vendor/fuse.min.js https://unpkg.com/fuse.js@7.0.0/dist/fuse.min.js
curl -fL --retry 3 -o site/assets/vendor/cytoscape.LICENSE https://unpkg.com/cytoscape@3.30.4/LICENSE
curl -fL --retry 3 -o site/assets/vendor/marked.LICENSE https://unpkg.com/marked@12.0.2/LICENSE.md
curl -fL --retry 3 -o site/assets/vendor/purify.LICENSE https://unpkg.com/dompurify@3.2.4/LICENSE
curl -fL --retry 3 -o site/assets/vendor/fuse.LICENSE https://unpkg.com/fuse.js@7.0.0/LICENSE
```

`site/assets/vendor/README.md`：

```markdown
# Vendored frontend libraries

| 文件 | 库 | 版本 | 许可证 | 来源 |
|---|---|---|---|---|
| cytoscape.min.js | Cytoscape.js | 3.30.4 | MIT | https://unpkg.com/cytoscape@3.30.4/dist/cytoscape.min.js |
| marked.min.js | marked | 12.0.2 | MIT | https://unpkg.com/marked@12.0.2/marked.min.js |
| purify.min.js | DOMPurify | 3.2.4 | MPL-2.0 OR Apache-2.0 | https://unpkg.com/dompurify@3.2.4/dist/purify.min.js |
| fuse.min.js | Fuse.js | 7.0.0 | Apache-2.0 | https://unpkg.com/fuse.js@7.0.0/dist/fuse.min.js |

升级步骤：更新本表与下载 URL → 重新执行 Task 4 的下载命令 → 运行 `node --test tools/js-tests/` 与 `python -m unittest discover -s tools/tests -v`。
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `node --test tools/js-tests/`
Expected: 8 个测试全部 PASS。

- [ ] **Step 5: 提交**

```bash
git add package.json site/assets/vendor tools/js-tests/vendor.test.js
git commit -m "chore: vendor frontend libraries and add node test harness"
```

---

### Task 5: 内容——Java（12 个知识点，含 GC 分步动画）

**Files:**
- Create: `content/java/jvm/{memory-model,gc,class-loading,jvm-tuning}.md`
- Create: `content/java/concurrency/{threads,synchronized,juc,cas}.md`
- Create: `content/java/collections/{arraylist-vs-linkedlist,hashmap,concurrent-collections,iterator-fail-fast}.md`

**Interfaces:**
- Consumes: Task 1–3 的构建与校验规则。
- Produces: 12 个 concept 节点与关系边，供后端校验、前端图谱与搜索使用。

内容任务以「构建校验 + 单元测试」作为测试手段。每个文件的 front matter 必须使用下表的值；正文 150–300 字，按 `## 核心概念`、`## 关键机制`、`## 实践要点` 三节组织，每节 2–4 句或 2–4 个要点。

- [ ] **Step 1: 创建第一个知识点，跑通校验**

`content/java/jvm/memory-model.md`：

```markdown
---
id: java/jvm/memory-model
title: JVM 内存模型
domain: java
topic: jvm
tags: [JVM, 内存]
difficulty: intermediate
summary: JVM 运行时数据区、对象分配与 happens-before 可见性规则。
relations:
  related: [java/concurrency/cas]
---

## 核心概念

JVM 把内存划分为程序计数器、虚拟机栈、本地方法栈、堆和方法区。堆是对象分配与 GC 的主要区域，方法区保存类元数据，栈保存方法调用的帧。

## 关键机制

Java 内存模型通过 happens-before 规则定义多线程下的可见性与有序性；未满足 happens-before 的读写可能被重排序或被缓存遮蔽。

## 实践要点

- 栈封闭的变量天然线程安全。
- 共享可变状态必须通过锁、volatile 或原子类建立 happens-before。
- 理解对象分配与逃逸分析有助于减少堆压力。
```

Run: `python tools/build.py`
Expected: 构建成功，节点数增加；若失败按错误信息修正 front matter。

- [ ] **Step 2: 创建其余 11 个知识点**

每个文件使用上一步相同的结构，front matter 取值如下（关系目标的 id 必须已存在）：

| id | 标题 | 难度 | tags | summary | relations |
|---|---|---|---|---|---|
| `java/jvm/gc` | JVM 垃圾回收 | intermediate | JVM, GC | 可达性分析、分代回收与常见收集器。 | prerequisite: `java/jvm/memory-model`；related: `java/jvm/jvm-tuning`；compare: `java/jvm/class-loading` |
| `java/jvm/class-loading` | 类加载机制 | intermediate | JVM, 类加载 | 加载、链接、初始化与双亲委派。 | related: `java/jvm/gc` |
| `java/jvm/jvm-tuning` | JVM 调优 | advanced | JVM, 调优 | 常用参数、诊断工具与调优思路。 | prerequisite: `java/jvm/gc` |
| `java/concurrency/threads` | Java 线程 | basic | 并发, 线程 | 线程创建、状态与协作方式。 | related: `java/jvm/memory-model` |
| `java/concurrency/synchronized` | synchronized 原理 | intermediate | 并发, 锁 | 监视器锁、对象头与锁升级。 | prerequisite: `java/concurrency/threads` |
| `java/concurrency/juc` | JUC 并发工具 | advanced | 并发, JUC | 线程池、并发容器与同步器。 | prerequisite: `java/concurrency/synchronized`；related: `java/concurrency/cas` |
| `java/concurrency/cas` | CAS 与原子类 | advanced | 并发, CAS | 比较并交换、ABA 问题与原子类。 | prerequisite: `java/jvm/memory-model`；related: `java/concurrency/synchronized` |
| `java/collections/arraylist-vs-linkedlist` | ArrayList vs LinkedList | basic | 集合, 数据结构 | 数组与链表的取舍及真实性能差异。 | compare: `java/collections/hashmap` |
| `java/collections/hashmap` | HashMap 原理 | intermediate | 集合, 哈希 | 哈希冲突、扩容与树化。 | related: `java/collections/concurrent-collections` |
| `java/collections/concurrent-collections` | 并发集合 | advanced | 集合, 并发 | ConcurrentHashMap 与 CopyOnWrite 的取舍。 | prerequisite: `java/concurrency/juc`；related: `java/collections/hashmap` |
| `java/collections/iterator-fail-fast` | 迭代器 fail-fast | basic | 集合, 迭代器 | 快速失败机制与安全删除方式。 | prerequisite: `java/collections/arraylist-vs-linkedlist` |

各文件正文必须覆盖的要点：

- `gc`：引用计数与可达性分析；分代假设；Serial/Parallel/CMS/G1/ZGC；STW 与吞吐/延迟权衡。
- `class-loading`：类生命周期；双亲委派模型；破坏双亲委派的场景；SPI 与自定义类加载器。
- `jvm-tuning`：堆/栈/元空间参数；jstat/jmap/jstack；GC 日志分析；OOM 定位。
- `threads`：Thread/Runnable/Callable；六种状态；sleep/wait/join；守护线程。
- `synchronized`：monitorenter/exit；对象头 Mark Word；偏向/轻量/重量锁；可重入。
- `juc`：ThreadPoolExecutor 参数与拒绝策略；ConcurrentHashMap；CountDownLatch/CyclicBarrier/Semaphore；AQS。
- `cas`：CAS 指令；ABA 与版本号；AtomicInteger/LongAdder；自旋开销。
- `arraylist-vs-linkedlist`：随机访问/插入删除复杂度；缓存局部性；内存开销；选型建议。
- `hashmap`：数组+链表+红黑树；hash 扰动；扩容 rehash；fail-fast。
- `concurrent-collections`：CHM 的 CAS+synchronized；CopyOnWriteArrayList 适用场景；弱一致性迭代器。
- `iterator-fail-fast`：modCount 检测；ConcurrentModificationException；Iterator.remove；并发集合的弱一致性。

- [ ] **Step 3: 给 `gc` 添加分步动画**

在 `content/java/jvm/gc.md` 正文末尾追加（步骤必须从 1 连续）：

```html
<figure class="anim" data-anim>
  <div data-step="1">
    <svg viewBox="0 0 420 120" role="img" aria-label="从 GC Root 标记可达对象">
      <rect x="10" y="35" width="90" height="50" rx="8" fill="#2a6f97"/>
      <text x="55" y="65" text-anchor="middle" fill="#fff">GC Root</text>
      <line x1="100" y1="60" x2="160" y2="60" stroke="#2a6f97" stroke-width="3"/>
      <rect x="160" y="35" width="90" height="50" rx="8" fill="#2a9d8f"/>
      <text x="205" y="65" text-anchor="middle" fill="#fff">对象 A</text>
      <rect x="280" y="35" width="90" height="50" rx="8" fill="#d1d5db"/>
      <text x="325" y="65" text-anchor="middle" fill="#333">对象 B</text>
    </svg>
  </div>
  <div data-step="2">
    <svg viewBox="0 0 420 120" role="img" aria-label="对象 B 不可达">
      <rect x="10" y="35" width="90" height="50" rx="8" fill="#2a6f97"/>
      <text x="55" y="65" text-anchor="middle" fill="#fff">GC Root</text>
      <line x1="100" y1="60" x2="160" y2="60" stroke="#2a6f97" stroke-width="3"/>
      <rect x="160" y="35" width="90" height="50" rx="8" fill="#2a9d8f"/>
      <text x="205" y="65" text-anchor="middle" fill="#fff">对象 A</text>
      <rect x="280" y="35" width="90" height="50" rx="8" fill="#fee2e2" stroke="#dc2626" stroke-dasharray="6 4"/>
      <text x="325" y="65" text-anchor="middle" fill="#dc2626">对象 B</text>
    </svg>
  </div>
  <div data-step="3">
    <svg viewBox="0 0 420 120" role="img" aria-label="清除不可达对象">
      <rect x="10" y="35" width="90" height="50" rx="8" fill="#2a6f97"/>
      <text x="55" y="65" text-anchor="middle" fill="#fff">GC Root</text>
      <line x1="100" y1="60" x2="160" y2="60" stroke="#2a6f97" stroke-width="3"/>
      <rect x="160" y="35" width="90" height="50" rx="8" fill="#2a9d8f"/>
      <text x="205" y="65" text-anchor="middle" fill="#fff">对象 A</text>
      <text x="325" y="65" text-anchor="middle" fill="#9ca3af">已回收</text>
    </svg>
  </div>
  <figcaption>可达性分析：从 GC Root 出发标记，清除不可达对象。</figcaption>
</figure>
```

- [ ] **Step 4: 运行构建与测试**

Run:

```bash
python -m unittest discover -s tools/tests -v
python tools/build.py
```

Expected: 测试全部 PASS；构建成功；`_site/data/nodes.json` 中出现 12 个 `java/*` concept 节点。

- [ ] **Step 5: 提交**

```bash
git add content/java
git commit -m "content(java): add twelve java knowledge points with gc animation"
```

---
### Task 6: 内容——Python（12 个知识点）

**Files:**
- Create: `content/python/language-basics/{data-model,mutable-vs-immutable,decorators,context-managers}.md`
- Create: `content/python/async/{event-loop,coroutine,asyncio-tasks,async-io}.md`
- Create: `content/python/packaging/{virtualenv,pip,pyproject,dependency-management}.md`

**Interfaces:**
- Consumes: Task 1–3 的构建与校验规则。
- Produces: 12 个 concept 节点与关系边。

内容结构与 Task 5 相同：front matter 用下表值，正文 150–300 字，按 `## 核心概念` / `## 关键机制` / `## 实践要点` 组织。

- [ ] **Step 1: 创建 12 个文件**

| id | 标题 | 难度 | tags | summary | relations |
|---|---|---|---|---|---|
| `python/language-basics/data-model` | Python 数据模型 | intermediate | Python, 数据模型 | 对象、类型与特殊方法构成的协议体系。 | related: `python/language-basics/mutable-vs-immutable` |
| `python/language-basics/mutable-vs-immutable` | 可变与不可变对象 | basic | Python, 对象 | 可变性对赋值、传参与哈希的影响。 | prerequisite: `python/language-basics/data-model`；related: `python/language-basics/context-managers` |
| `python/language-basics/decorators` | 装饰器 | intermediate | Python, 装饰器 | 用高阶函数包装函数或类行为。 | prerequisite: `python/language-basics/data-model`；related: `python/language-basics/context-managers` |
| `python/language-basics/context-managers` | 上下文管理器 | intermediate | Python, with | with 协议与资源释放保证。 | related: `python/language-basics/decorators` |
| `python/async/event-loop` | 事件循环 | intermediate | Python, asyncio | 单线程调度协程与 I/O 回调的运行时。 | prerequisite: `python/language-basics/data-model`；related: `python/async/coroutine`；related: `python/async/async-io` |
| `python/async/coroutine` | 协程 | intermediate | Python, 协程 | async/await 与协程状态机。 | prerequisite: `python/async/event-loop`；related: `python/async/asyncio-tasks` |
| `python/async/asyncio-tasks` | Task 与并发编排 | advanced | Python, asyncio | Task、gather 与取消传播。 | prerequisite: `python/async/coroutine`；related: `python/async/async-io` |
| `python/async/async-io` | 异步 I/O | advanced | Python, 异步, IO | 非阻塞 socket 与异步库生态。 | prerequisite: `python/async/event-loop`；related: `python/async/asyncio-tasks` |
| `python/packaging/virtualenv` | 虚拟环境 | basic | Python, 环境 | 隔离解释器与依赖的工程实践。 | related: `python/packaging/pyproject` |
| `python/packaging/pip` | pip 依赖管理 | basic | Python, pip | 安装、锁版本与依赖来源。 | prerequisite: `python/packaging/virtualenv` |
| `python/packaging/pyproject` | pyproject.toml | intermediate | Python, 打包 | 现代 Python 项目元数据与构建配置。 | prerequisite: `python/packaging/pip` |
| `python/packaging/dependency-management` | 依赖管理策略 | advanced | Python, 依赖 | 版本约束、锁文件与可复现构建。 | prerequisite: `python/packaging/pyproject`；related: `python/packaging/pip` |

各文件正文必须覆盖的要点：

- `data-model`：`__dunder__` 协议；一切皆对象；`__eq__`/`__hash__` 约定；协议优于继承。
- `mutable-vs-immutable`：可变对象共享引用的陷阱；不可变对象可哈希；默认参数陷阱；深浅拷贝。
- `decorators`：函数是一等对象；闭包与 `functools.wraps`；带参装饰器；类装饰器。
- `context-managers`：`__enter__`/`__exit__`；异常抑制；`contextlib.contextmanager`；资源释放顺序。
- `event-loop`：单线程事件循环；就绪队列与回调；阻塞调用的危害；`asyncio.run`。
- `coroutine`：`async def` 与 `await`；协程对象与状态；可等待对象；取消与超时。
- `asyncio-tasks`：`create_task`；`gather` 与 `TaskGroup`；异常传播；取消传播。
- `async-io`：非阻塞 socket；异步 HTTP/DB 客户端；连接池；与线程池的边界。
- `virtualenv`：解释器隔离；`venv` 与 conda；激活脚本；不要提交环境目录。
- `pip`：`requirements.txt`；版本约束；`pip freeze` 的局限；私有源配置。
- `pyproject`：`[project]` 元数据；构建后端；可选依赖；工具配置集中化。
- `dependency-management`：语义化版本；锁文件；可复现构建；依赖审计。

- [ ] **Step 2: 运行构建与测试**

Run:

```bash
python -m unittest discover -s tools/tests -v
python tools/build.py
```

Expected: 测试 PASS；构建成功；`_site/data/nodes.json` 中出现 12 个 `python/*` concept 节点。

- [ ] **Step 3: 提交**

```bash
git add content/python
git commit -m "content(python): add twelve python knowledge points"
```

---

### Task 7: 内容——MySQL（12 个知识点）

**Files:**
- Create: `content/mysql/indexing/{b-plus-tree,clustered-index,covering-index,index-optimization}.md`
- Create: `content/mysql/transactions/{acid,isolation-levels,mvcc,locks}.md`
- Create: `content/mysql/optimization/{explain,slow-query,table-design,connection-pool}.md`

**Interfaces:**
- Consumes: Task 1–3 的构建与校验规则。
- Produces: 12 个 concept 节点与关系边。

内容结构与 Task 5 相同。

- [ ] **Step 1: 创建 12 个文件**

| id | 标题 | 难度 | tags | summary | relations |
|---|---|---|---|---|---|
| `mysql/indexing/b-plus-tree` | B+ 树索引 | intermediate | MySQL, 索引 | B+ 树结构与磁盘友好性。 | related: `mysql/indexing/clustered-index` |
| `mysql/indexing/clustered-index` | 聚簇索引 | intermediate | MySQL, 索引 | InnoDB 主键与数据行的组织方式。 | prerequisite: `mysql/indexing/b-plus-tree`；related: `mysql/indexing/covering-index` |
| `mysql/indexing/covering-index` | 覆盖索引 | advanced | MySQL, 索引 | 不回表即可完成查询的索引设计。 | prerequisite: `mysql/indexing/clustered-index` |
| `mysql/indexing/index-optimization` | 索引优化 | advanced | MySQL, 优化 | 最左前缀、选择性与索引失效。 | prerequisite: `mysql/indexing/covering-index`；related: `mysql/optimization/explain` |
| `mysql/transactions/acid` | 事务 ACID | basic | MySQL, 事务 | 原子性、一致性、隔离性与持久性。 | related: `mysql/transactions/isolation-levels` |
| `mysql/transactions/isolation-levels` | 隔离级别 | intermediate | MySQL, 事务 | 四种隔离级别与并发异常。 | prerequisite: `mysql/transactions/acid`；related: `mysql/transactions/mvcc` |
| `mysql/transactions/mvcc` | MVCC | advanced | MySQL, 事务 | 版本链、Read View 与快照读。 | prerequisite: `mysql/transactions/isolation-levels`；related: `mysql/transactions/locks` |
| `mysql/transactions/locks` | 锁机制 | advanced | MySQL, 锁 | 行锁、间隙锁与死锁。 | prerequisite: `mysql/transactions/acid`；related: `mysql/transactions/mvcc` |
| `mysql/optimization/explain` | EXPLAIN 执行计划 | intermediate | MySQL, 优化 | 读懂执行计划与访问类型。 | prerequisite: `mysql/indexing/index-optimization` |
| `mysql/optimization/slow-query` | 慢查询分析 | intermediate | MySQL, 优化 | 慢日志采集与瓶颈定位。 | prerequisite: `mysql/optimization/explain` |
| `mysql/optimization/table-design` | 表设计 | intermediate | MySQL, 建模 | 字段类型、范式与反范式取舍。 | related: `mysql/indexing/index-optimization` |
| `mysql/optimization/connection-pool` | 连接池 | intermediate | MySQL, 连接 | 连接复用、池大小与超时治理。 | related: `mysql/optimization/slow-query` |

各文件正文必须覆盖的要点：

- `b-plus-tree`：B+ 树与 B 树差异；叶子链表；磁盘页与扇出；范围查询优势。
- `clustered-index`：主键即数据；二级索引回表；主键选择；页分裂。
- `covering-index`：索引覆盖；`Using index`；联合索引列顺序；减少回表。
- `index-optimization`：最左前缀；选择性；函数/隐式转换导致失效；索引下推。
- `acid`：四大特性；undo/redo；隔离性与一致性的关系。
- `isolation-levels`：读未提交/读已提交/可重复读/串行化；脏读、不可重复读、幻读。
- `mvcc`：undo 版本链；Read View；快照读与当前读；可重复读下的幻读边界。
- `locks`：记录锁、间隙锁、临键锁；意向锁；死锁检测与规避。
- `explain`：`type`/`key`/`rows`/`Extra`；全表扫描；覆盖索引；执行计划稳定性。
- `slow-query`：慢日志参数；`mysqldumpslow`/`pt-query-digest`；采样与复现。
- `table-design`：字段类型选择；范式与反范式；大字段拆分；字符集与排序规则。
- `connection-pool`：池化收益；池大小与数据库上限；连接泄漏；超时与重试。

- [ ] **Step 2: 运行构建与测试**

Run:

```bash
python -m unittest discover -s tools/tests -v
python tools/build.py
```

Expected: 测试 PASS；构建成功；`_site/data/nodes.json` 中出现 12 个 `mysql/*` concept 节点。

- [ ] **Step 3: 提交**

```bash
git add content/mysql
git commit -m "content(mysql): add twelve mysql knowledge points"
```

---
### Task 8: 内容——运维（12 个知识点，含 TCP 握手动画）

**Files:**
- Create: `content/ops/linux/{process-management,file-descriptors,signals,performance-tools}.md`
- Create: `content/ops/networking/{tcp-handshake,http-https,dns,load-balancing}.md`
- Create: `content/ops/containers/{docker-basics,image-layers,network-modes,kubernetes-basics}.md`
- Create: `content/ops/networking/assets/tcp-handshake.svg`

**Interfaces:**
- Consumes: Task 1–3 的构建与校验规则。
- Produces: 12 个 concept 节点、关系边，以及一个媒体动画资源。

内容结构与 Task 5 相同。

- [ ] **Step 1: 创建 12 个文件**

| id | 标题 | 难度 | tags | summary | relations |
|---|---|---|---|---|---|
| `ops/linux/process-management` | 进程管理 | basic | Linux, 进程 | 进程、线程、调度与常用排查命令。 | related: `ops/linux/performance-tools` |
| `ops/linux/file-descriptors` | 文件描述符 | intermediate | Linux, IO | fd、打开文件表与句柄泄漏。 | prerequisite: `ops/linux/process-management` |
| `ops/linux/signals` | 信号 | intermediate | Linux, 信号 | 常用信号语义与优雅退出。 | prerequisite: `ops/linux/process-management` |
| `ops/linux/performance-tools` | 性能排查工具 | advanced | Linux, 性能 | top/vmstat/iostat/perf 的使用场景。 | prerequisite: `ops/linux/process-management`；related: `ops/linux/file-descriptors` |
| `ops/networking/tcp-handshake` | TCP 三次握手 | intermediate | 网络, TCP | 建立连接的状态流转与常见异常。 | related: `ops/networking/http-https` |
| `ops/networking/http-https` | HTTP 与 HTTPS | basic | 网络, HTTP | 请求模型、TLS 握手与缓存。 | prerequisite: `ops/networking/tcp-handshake`；related: `ops/networking/dns` |
| `ops/networking/dns` | DNS 解析 | basic | 网络, DNS | 递归解析、缓存与常见记录类型。 | related: `ops/networking/http-https` |
| `ops/networking/load-balancing` | 负载均衡 | intermediate | 网络, 负载均衡 | 四层/七层转发与健康检查。 | prerequisite: `ops/networking/http-https`；related: `ops/networking/dns` |
| `ops/containers/docker-basics` | Docker 基础 | basic | 容器, Docker | 镜像、容器与运行时的基本模型。 | related: `ops/containers/image-layers` |
| `ops/containers/image-layers` | 镜像分层 | intermediate | 容器, 镜像 | 分层缓存、构建上下文与镜像瘦身。 | prerequisite: `ops/containers/docker-basics` |
| `ops/containers/network-modes` | 容器网络模式 | intermediate | 容器, 网络 | bridge/host/overlay 与端口映射。 | prerequisite: `ops/containers/docker-basics` |
| `ops/containers/kubernetes-basics` | Kubernetes 基础 | advanced | 容器, K8s | Pod、Deployment、Service 与声明式运维。 | prerequisite: `ops/containers/image-layers`；related: `ops/containers/network-modes` |

各文件正文必须覆盖的要点：

- `process-management`：进程与线程；调度与优先级；`ps`/`top`/`kill`；僵尸与孤儿进程。
- `file-descriptors`：fd 与打开文件表；`ulimit`；lsof 排查；句柄泄漏。
- `signals`：SIGTERM/SIGKILL/SIGHUP；信号处理与优雅退出；`kill` 与进程组。
- `performance-tools`：负载/CPU/内存/IO 四条线；`vmstat`/`iostat`/`pidstat`；`perf` 采样；先定位再优化。
- `tcp-handshake`：SYN/SYN-ACK/ACK；半连接与全连接队列；SYN Flood；TIME_WAIT。
- `http-https`：请求/响应模型；状态码；TLS 握手；缓存与代理。
- `dns`：递归与迭代；A/AAAA/CNAME/MX；TTL 与缓存；`dig` 排查。
- `load-balancing`：四层与七层；轮询/最少连接/一致性哈希；健康检查；会话保持。
- `docker-basics`：镜像与容器；namespace/cgroup；`docker run` 常用参数；数据卷。
- `image-layers`：联合文件系统；分层缓存；多阶段构建；镜像瘦身。
- `network-modes`：bridge/host/none/overlay；端口映射；容器 DNS；跨主机通信。
- `kubernetes-basics`：Pod/Deployment/Service；声明式 API；滚动更新；探针与资源限制。

- [ ] **Step 2: 创建 TCP 握手动画资源**

`content/ops/networking/assets/tcp-handshake.svg`：

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 240" role="img" aria-label="TCP 三次握手时序">
  <style>
    .msg { opacity: 0; animation: show 6s infinite; }
    .m1 { animation-delay: 0s; }
    .m2 { animation-delay: 2s; }
    .m3 { animation-delay: 4s; }
    @keyframes show {
      0% { opacity: 0; }
      8%, 36% { opacity: 1; }
      44%, 100% { opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .msg { animation: none; opacity: 1; }
    }
  </style>
  <text x="80" y="24" text-anchor="middle" font-size="14" fill="#6b7280">客户端</text>
  <text x="340" y="24" text-anchor="middle" font-size="14" fill="#6b7280">服务端</text>
  <line x1="80" y1="34" x2="80" y2="220" stroke="#9ca3af" stroke-dasharray="4 4"/>
  <line x1="340" y1="34" x2="340" y2="220" stroke="#9ca3af" stroke-dasharray="4 4"/>
  <g class="msg m1">
    <line x1="80" y1="70" x2="340" y2="90" stroke="#2a6f97" stroke-width="2"/>
    <text x="210" y="64" text-anchor="middle" font-size="13" fill="#2a6f97">SYN, seq=x</text>
  </g>
  <g class="msg m2">
    <line x1="340" y1="120" x2="80" y2="140" stroke="#2a9d8f" stroke-width="2"/>
    <text x="210" y="114" text-anchor="middle" font-size="13" fill="#2a9d8f">SYN+ACK, ack=x+1</text>
  </g>
  <g class="msg m3">
    <line x1="80" y1="170" x2="340" y2="190" stroke="#e76f51" stroke-width="2"/>
    <text x="210" y="164" text-anchor="middle" font-size="13" fill="#e76f51">ACK, ack=y+1</text>
  </g>
</svg>
```

在 `content/ops/networking/tcp-handshake.md` 正文中引用：

```markdown
![TCP 三次握手动画](assets/tcp-handshake.svg)
```

- [ ] **Step 3: 运行构建与测试**

Run:

```bash
python -m unittest discover -s tools/tests -v
python tools/build.py
```

Expected: 测试 PASS；构建成功；`_site/content/ops/networking/assets/tcp-handshake.svg` 存在；节点中出现 12 个 `ops/*` concept。

- [ ] **Step 4: 提交**

```bash
git add content/ops
git commit -m "content(ops): add twelve ops knowledge points with tcp handshake animation"
```

---

### Task 9: 站点壳、hash 路由与首页/领域页

**Files:**
- Modify: `site/index.html`
- Modify: `site/assets/style.css`
- Create: `site/assets/app.js`
- Create: `site/assets/lib/router.js`
- Create: `tools/js-tests/router.test.js`

**Interfaces:**
- Consumes: `_site/data/*.json`（Task 3）、vendored 全局对象（Task 4）。
- Produces: `parseHash(hash) -> {path, params}`、`buildHash(path, params) -> string`；`app.js` 导出无；页面通过 `#/`、`#/domain/<id>` 导航。

- [ ] **Step 1: 写失败测试**

`tools/js-tests/router.test.js`：

```js
import test from "node:test";
import assert from "node:assert/strict";
import { parseHash, buildHash } from "../../site/assets/lib/router.js";

test("parseHash defaults to home", () => {
  assert.deepEqual(parseHash(""), { path: "/", params: {} });
  assert.deepEqual(parseHash("#"), { path: "/", params: {} });
});

test("parseHash splits path and query", () => {
  assert.deepEqual(parseHash("#/search?q=gc"), { path: "/search", params: { q: "gc" } });
});

test("buildHash omits empty params", () => {
  assert.equal(buildHash("/", { q: "" }), "#/");
  assert.equal(buildHash("/graph", {}), "#/graph");
});

test("buildHash encodes params", () => {
  assert.equal(
    buildHash("/search", { q: "垃圾 回收" }),
    "#/search?q=%E5%9E%83%E5%9C%BE+%E5%9B%9E%E6%94%B6",
  );
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `node --test tools/js-tests/`
Expected: FAIL（`Cannot find module .../router.js`）。

- [ ] **Step 3: 实现路由纯函数**

`site/assets/lib/router.js`：

```js
export function parseHash(hash) {
  const raw = String(hash || "").replace(/^#/, "");
  const [pathPart = "/", queryPart = ""] = raw.split("?");
  const path = pathPart.startsWith("/") ? pathPart : `/${pathPart}`;
  return { path: path || "/", params: Object.fromEntries(new URLSearchParams(queryPart)) };
}

export function buildHash(path, params = {}) {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value != null && value !== ""),
  ).toString();
  return `#${path}${query ? `?${query}` : ""}`;
}
```

- [ ] **Step 4: 实现站点壳与首页/领域页**

`site/index.html` 替换为：

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Akasha 知识图谱</title>
  <link rel="stylesheet" href="assets/style.css">
</head>
<body>
  <header class="site-header">
    <a class="brand" href="#/">Akasha</a>
    <nav class="nav">
      <a href="#/">首页</a>
      <a href="#/graph">图谱</a>
    </nav>
    <form id="search-form" class="search" role="search">
      <input id="search-input" type="search" placeholder="搜索知识点…" aria-label="搜索知识点">
    </form>
  </header>
  <main id="app" class="app" tabindex="-1"></main>
  <script src="assets/vendor/cytoscape.min.js"></script>
  <script src="assets/vendor/marked.min.js"></script>
  <script src="assets/vendor/purify.min.js"></script>
  <script src="assets/vendor/fuse.min.js"></script>
  <script type="module" src="assets/app.js"></script>
</body>
</html>
```

`site/assets/style.css` 替换为（保留 Task 3 的变量，增加布局类）：

```css
:root {
  color-scheme: light dark;
  --bg: #faf9f6;
  --fg: #1f2933;
  --muted: #6b7280;
  --card: #ffffff;
  --border: #e5e7eb;
  --accent: #2a6f97;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #12161a;
    --fg: #e5e7eb;
    --muted: #9ca3af;
    --card: #1a2027;
    --border: #2b333c;
    --accent: #63b3ed;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font-family: system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  line-height: 1.7;
}
a { color: var(--accent); }
.site-header {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  padding: 0.75rem 1.5rem;
  border-bottom: 1px solid var(--border);
  background: var(--card);
  flex-wrap: wrap;
}
.brand { font-weight: 700; color: var(--fg); text-decoration: none; }
.nav { display: flex; gap: 1rem; }
.nav a { text-decoration: none; }
.search { margin-left: auto; }
.search input {
  padding: 0.4rem 0.75rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg);
  color: var(--fg);
  min-width: 220px;
}
.app { max-width: 1100px; margin: 0 auto; padding: 1.5rem; }
.hero { padding: 1.5rem 0 2rem; }
.hero h1 { margin: 0 0 0.5rem; font-size: 2rem; }
.stats { color: var(--muted); }
.muted { color: var(--muted); }
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 1rem;
}
.card {
  display: block;
  padding: 1rem 1.25rem;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 12px;
  color: inherit;
  text-decoration: none;
}
.card:hover { border-color: var(--accent); }
.card h2 { margin: 0 0 0.35rem; font-size: 1.15rem; }
.badge {
  display: inline-block;
  margin-top: 0.5rem;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--accent) 12%, transparent);
  color: var(--accent);
  font-size: 0.8rem;
}
.button {
  display: inline-block;
  margin-top: 0.75rem;
  padding: 0.45rem 0.9rem;
  border-radius: 8px;
  background: var(--accent);
  color: #fff;
  text-decoration: none;
}
.breadcrumb { color: var(--muted); margin-bottom: 1rem; font-size: 0.9rem; }
.page-head { padding: 1rem 0 1.5rem; }
.page-head h1 { margin: 0 0 0.4rem; }
.topic {
  margin: 1.5rem 0;
  padding: 1rem 1.25rem;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 12px;
}
.topic h2 { margin: 0 0 0.5rem; font-size: 1.1rem; }
.link-list { list-style: none; margin: 0; padding: 0; }
.link-list li {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 0.4rem 0;
  border-top: 1px solid var(--border);
}
.link-list li:first-child { border-top: 0; }
.notice { color: var(--muted); padding: 2rem 0; }
```

`site/assets/app.js`：

```js
import { parseHash, buildHash } from "./lib/router.js";

const app = document.querySelector("#app");
const searchForm = document.querySelector("#search-form");
const searchInput = document.querySelector("#search-input");

const state = {
  nodes: [],
  edges: [],
  search: [],
  relations: [],
  byId: new Map(),
};

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[char]));
}

async function loadData() {
  const [nodes, edges, search, relations] = await Promise.all([
    fetch("data/nodes.json").then((response) => response.json()),
    fetch("data/edges.json").then((response) => response.json()),
    fetch("data/search.json").then((response) => response.json()),
    fetch("data/relations.json").then((response) => response.json()),
  ]);
  Object.assign(state, { nodes, edges, search, relations });
  state.byId = new Map(nodes.map((node) => [node.id, node]));
}

function conceptCount(domainId) {
  return state.nodes.filter(
    (node) => node.type === "concept" && node.domain === domainId,
  ).length;
}

function renderHome() {
  const domains = state.nodes
    .filter((node) => node.type === "domain")
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  app.innerHTML = `
    <section class="hero">
      <h1>Akasha 知识图谱</h1>
      <p class="muted">覆盖 Java、Python、MySQL、运维等领域的技术知识网络。</p>
      <p class="stats">${state.nodes.filter((node) => node.type === "concept").length} 个知识点 · ${state.edges.length} 条关系</p>
      <a class="button" href="${buildHash("/graph")}">打开全局图谱</a>
    </section>
    <section class="card-grid">
      ${domains.map((domain) => `
        <a class="card" href="${buildHash(`/domain/${domain.id}`)}">
          <h2>${escapeHtml(domain.title)}</h2>
          <p class="muted">${escapeHtml(domain.description || "")}</p>
          <span class="badge">${conceptCount(domain.id)} 个知识点</span>
        </a>`).join("")}
    </section>`;
}

function renderDomain(domainId) {
  const domain = state.byId.get(domainId);
  if (!domain || domain.type !== "domain") return renderNotFound();
  const topics = state.nodes.filter(
    (node) => node.type === "topic" && node.domain === domainId,
  );
  const concepts = state.nodes.filter(
    (node) => node.type === "concept" && node.domain === domainId,
  );
  app.innerHTML = `
    <nav class="breadcrumb"><a href="${buildHash("/")}">首页</a> / ${escapeHtml(domain.title)}</nav>
    <section class="page-head">
      <h1>${escapeHtml(domain.title)}</h1>
      <p class="muted">${escapeHtml(domain.description || "")}</p>
      <a class="button" href="${buildHash("/graph", { domain: domainId })}">查看领域图谱</a>
    </section>
    ${topics.map((topic) => {
      const topicSlug = topic.id.slice(domainId.length + 1);
      const items = concepts.filter((concept) => concept.topic === topicSlug);
      return `<section class="topic">
        <h2>${escapeHtml(topic.title)}</h2>
        <ul class="link-list">${items.map((concept) => `
          <li><a href="${buildHash(`/concept/${concept.id}`)}">${escapeHtml(concept.title)}</a>
          <span class="muted">${escapeHtml(concept.summary)}</span></li>`).join("")}</ul>
      </section>`;
    }).join("")}`;
}

function renderNotFound() {
  app.innerHTML = `<section class="page-head"><h1>未找到</h1>
    <p class="muted">页面不存在。</p>
    <a class="button" href="${buildHash("/")}">返回首页</a></section>`;
}

function renderPlaceholder(title, hint) {
  app.innerHTML = `<section class="page-head"><h1>${escapeHtml(title)}</h1>
    <p class="muted">${escapeHtml(hint)}</p></section>`;
}

function route() {
  const { path, params } = parseHash(window.location.hash);
  if (path === "/") return renderHome();
  const domainMatch = path.match(/^\/domain\/(.+)$/);
  if (domainMatch) return renderDomain(decodeURIComponent(domainMatch[1]));
  if (/^\/concept\/(.+)$/.test(path)) {
    return renderPlaceholder("知识点", "知识点页面将在后续任务实现。");
  }
  if (path === "/graph") {
    return renderPlaceholder("图谱", "图谱视图将在后续任务实现。");
  }
  if (path === "/search") {
    return renderPlaceholder("搜索", `搜索词：${params.q || ""}`);
  }
  return renderNotFound();
}

searchForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = searchInput.value.trim();
  if (query) window.location.hash = buildHash("/search", { q: query });
});

window.addEventListener("hashchange", route);

loadData()
  .then(route)
  .catch((error) => {
    app.innerHTML = `<p class="notice">数据加载失败：${escapeHtml(error.message)}</p>`;
  });
```

- [ ] **Step 5: 运行测试与手工验证**

Run:

```bash
node --test tools/js-tests/
python tools/build.py
python -m http.server 8000 --directory _site &
SERVER_PID=$!
sleep 1
curl -s http://localhost:8000/ | grep -q "Akasha"
kill $SERVER_PID
```

Expected: Node 测试 12 个 PASS；构建成功；首页 HTML 包含 `Akasha`。
再用浏览器打开 `http://localhost:8000/#/`，确认首页显示 4 个领域卡片；打开 `#/domain/java`，确认 3 个主题与 12 个知识点链接。

- [ ] **Step 6: 提交**

```bash
git add site/index.html site/assets/style.css site/assets/app.js site/assets/lib/router.js tools/js-tests/router.test.js
git commit -m "feat(site): add routed shell with home and domain pages"
```

---
### Task 10: 知识点页——Markdown 渲染、关系与资源路径

**Files:**
- Create: `site/assets/lib/asset-path.js`
- Create: `tools/js-tests/asset-path.test.js`
- Modify: `site/assets/app.js`
- Modify: `site/assets/style.css`

**Interfaces:**
- Consumes: Task 9 的 `state`、`route`、`escapeHtml`。
- Produces: `resolveContentRef(conceptId: string, ref: string) -> string`；`renderConcept(conceptId)`；知识点页 DOM 结构 `.concept .markdown`。

- [ ] **Step 1: 写失败测试**

`tools/js-tests/asset-path.test.js`：

```js
import test from "node:test";
import assert from "node:assert/strict";
import { resolveContentRef } from "../../site/assets/lib/asset-path.js";

test("resolves relative asset against concept directory", () => {
  assert.equal(
    resolveContentRef("java/jvm/gc", "assets/gc.svg"),
    "content/java/jvm/assets/gc.svg",
  );
});

test("keeps external urls", () => {
  assert.equal(resolveContentRef("java/jvm/gc", "https://example.com/a.png"), "https://example.com/a.png");
  assert.equal(resolveContentRef("java/jvm/gc", "//cdn.example.com/a.png"), "//cdn.example.com/a.png");
});

test("keeps anchors and absolute paths", () => {
  assert.equal(resolveContentRef("java/jvm/gc", "#section"), "#section");
  assert.equal(resolveContentRef("java/jvm/gc", "/absolute/path.png"), "/absolute/path.png");
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `node --test tools/js-tests/`
Expected: FAIL（`asset-path.js` 不存在）。

- [ ] **Step 3: 实现路径解析**

`site/assets/lib/asset-path.js`：

```js
const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\/)/i;

export function resolveContentRef(conceptId, ref) {
  if (!ref || EXTERNAL.test(ref)) return ref;
  return new URL(ref, `https://local/content/${conceptId}`).pathname.replace(/^\//, "");
}
```

- [ ] **Step 4: 在 `app.js` 中实现知识点页**

在 `app.js` 顶部补充导入：

```js
import { resolveContentRef } from "./lib/asset-path.js";
```

新增常量与函数：

```js
const PURIFY_OPTIONS = {
  ADD_TAGS: ["video", "source", "figure", "figcaption"],
  ADD_ATTR: [
    "controls", "loop", "muted", "playsinline", "preload", "poster",
    "data-anim", "data-step", "data-mode",
  ],
};

function stripFrontMatter(markdown) {
  return markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");
}

function rewriteContentRefs(container, conceptId) {
  container
    .querySelectorAll("img[src], source[src], video[src], video[poster], a[href]")
    .forEach((element) => {
      const attr = element.hasAttribute("src")
        ? "src"
        : element.hasAttribute("poster")
          ? "poster"
          : "href";
      const ref = element.getAttribute(attr);
      if (ref) element.setAttribute(attr, resolveContentRef(conceptId, ref));
    });
}

function linkTo(nodeId) {
  const node = state.byId.get(nodeId);
  if (!node) return escapeHtml(nodeId);
  return `<a href="${buildHash(`/concept/${nodeId}`)}">${escapeHtml(node.title)}</a>`;
}

function renderRelations(nodeId) {
  const outgoing = state.edges.filter(
    (edge) => edge.source === nodeId && edge.type !== "contains",
  );
  const incoming = state.edges.filter(
    (edge) => edge.target === nodeId && edge.type !== "contains",
  );
  const groups = new Map();
  for (const edge of outgoing) {
    const title = state.relations.find((relation) => relation.id === edge.type)?.title || edge.type;
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title).push(linkTo(edge.target));
  }
  const backlinks = [...new Set(incoming.map((edge) => edge.source))];
  return `
    ${[...groups].map(([title, links]) => `
      <section class="relations"><h2>${escapeHtml(title)}</h2><p>${links.join(" · ")}</p></section>`).join("")}
    ${backlinks.length ? `
      <section class="relations"><h2>被引用</h2><p>${backlinks.map(linkTo).join(" · ")}</p></section>` : ""}`;
}

async function renderConcept(conceptId) {
  const node = state.byId.get(conceptId);
  if (!node || node.type !== "concept") return renderNotFound();
  app.innerHTML = `<p class="notice">加载中……</p>`;
  try {
    const response = await fetch(node.path);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const markdown = stripFrontMatter(await response.text());
    const html = DOMPurify.sanitize(marked.parse(markdown), PURIFY_OPTIONS);
    app.innerHTML = `
      <nav class="breadcrumb">
        <a href="${buildHash("/")}">首页</a> /
        <a href="${buildHash(`/domain/${node.domain}`)}">${escapeHtml(state.byId.get(node.domain)?.title || node.domain)}</a> /
        ${escapeHtml(node.title)}
      </nav>
      <article class="concept">
        <header class="page-head">
          <h1>${escapeHtml(node.title)}</h1>
          <p class="muted">${escapeHtml(node.summary)}</p>
          <p class="meta">
            <span class="badge">${escapeHtml(node.difficulty)}</span>
            ${node.tags.map((tag) => `<span class="badge">${escapeHtml(tag)}</span>`).join("")}
          </p>
          <a class="button" href="${buildHash("/graph", { focus: node.id })}">在图谱中查看</a>
        </header>
        <section class="markdown">${html}</section>
        ${renderRelations(node.id)}
      </article>`;
    rewriteContentRefs(app.querySelector(".markdown"), node.id);
  } catch (error) {
    app.innerHTML = `<p class="notice">内容加载失败：${escapeHtml(error.message)}</p>`;
  }
}
```

把 `route()` 中的 concept 占位分支替换为：

```js
  const conceptMatch = path.match(/^\/concept\/(.+)$/);
  if (conceptMatch) return renderConcept(decodeURIComponent(conceptMatch[1]));
```

在 `style.css` 追加：

```css
.meta { display: flex; gap: 0.4rem; flex-wrap: wrap; }
.markdown { margin-top: 1.5rem; }
.markdown img { max-width: 100%; height: auto; }
.markdown pre { overflow: auto; padding: 0.75rem; background: var(--card); border: 1px solid var(--border); border-radius: 8px; }
.markdown code { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
.relations { margin-top: 1.5rem; padding-top: 1rem; border-top: 1px solid var(--border); }
.relations h2 { font-size: 1rem; margin: 0 0 0.35rem; }
```

- [ ] **Step 5: 运行测试与手工验证**

Run:

```bash
node --test tools/js-tests/
python tools/build.py
python -m http.server 8000 --directory _site &
SERVER_PID=$!
sleep 1
curl -s http://localhost:8000/ | grep -q "Akasha"
kill $SERVER_PID
```

Expected: Node 测试全部 PASS；构建成功。
浏览器打开 `http://localhost:8000/#/concept/java/jvm/gc`，确认：正文渲染、难度/tags、前置/相关/对比链接、被引用列表均显示；点击关系链接可跳转。

- [ ] **Step 6: 提交**

```bash
git add site/assets/app.js site/assets/lib/asset-path.js site/assets/style.css tools/js-tests/asset-path.test.js
git commit -m "feat(site): render concept pages with markdown and relations"
```

---

### Task 11: 图谱视图

**Files:**
- Create: `site/assets/graph.js`
- Modify: `site/assets/app.js`
- Modify: `site/assets/style.css`

**Interfaces:**
- Consumes: `state.nodes` / `state.edges` / `state.relations`，浏览器全局 `cytoscape`。
- Produces: `renderGraph(container, { nodes, edges, relations, domain, focus, navigate }) -> cytoscape.Core`。

- [ ] **Step 1: 实现 `graph.js`**

```js
export function renderGraph(container, { nodes, edges, relations, domain, focus, navigate }) {
  const visible = domain
    ? nodes.filter((node) => node.id === domain || node.domain === domain)
    : nodes;
  const visibleIds = new Set(visible.map((node) => node.id));
  const elements = [];

  for (const node of visible) {
    elements.push({
      data: {
        id: node.id,
        label: node.title,
        type: node.type,
        domain: node.domain,
      },
    });
  }
  for (const edge of edges) {
    if (!visibleIds.has(edge.source) || !visibleIds.has(edge.target)) continue;
    elements.push({
      data: {
        id: `${edge.source}=>${edge.target}:${edge.type}`,
        source: edge.source,
        target: edge.target,
        type: edge.type,
      },
    });
  }

  const relationStyles = relations.map((relation) => ({
    selector: `edge[type = "${relation.id}"]`,
    style: {
      "line-color": relation.color,
      "target-arrow-shape": relation.directed ? "triangle" : "none",
      "arrow-scale": 0.8,
    },
  }));

  const cy = cytoscape({
    container,
    elements,
    wheelSensitivity: 0.2,
    style: [
      {
        selector: "node",
        style: {
          label: "data(label)",
          "font-size": 11,
          "text-wrap": "wrap",
          "text-max-width": 90,
          color: "#374151",
          "background-color": "#93c5fd",
          width: 26,
          height: 26,
        },
      },
      {
        selector: 'node[type = "domain"]',
        style: {
          shape: "round-rectangle",
          width: 70,
          height: 38,
          "background-color": "#1d4ed8",
          color: "#ffffff",
          "text-valign": "center",
          "text-halign": "center",
        },
      },
      {
        selector: 'node[type = "topic"]',
        style: {
          shape: "round-rectangle",
          width: 56,
          height: 30,
          "background-color": "#60a5fa",
        },
      },
      {
        selector: "edge",
        style: {
          width: 1.2,
          "line-color": "#cbd5e1",
          "target-arrow-shape": "none",
          "curve-style": "bezier",
          opacity: 0.8,
        },
      },
      ...relationStyles,
      {
        selector: ".highlight",
        style: { "border-width": 3, "border-color": "#f59e0b" },
      },
    ],
    layout: { name: "cose", animate: false, fit: true, padding: 30 },
  });

  cy.on("tap", "node", (event) => {
    navigate(event.target.id(), event.target.data("type"));
  });

  if (focus) {
    const target = cy.getElementById(focus);
    if (target.nonempty()) {
      cy.elements().removeClass("highlight");
      target.addClass("highlight");
      target.neighborhood().addClass("highlight");
      cy.fit(target.closedNeighborhood(), 60);
    }
  }
  return cy;
}
```

- [ ] **Step 2: 在 `app.js` 中接入图谱页**

顶部补充：

```js
import { renderGraph } from "./graph.js";
```

新增：

```js
let currentGraph = null;

function destroyGraph() {
  currentGraph?.destroy();
  currentGraph = null;
}

function renderGraphPage(params) {
  const domain = params.domain || "";
  const focus = params.focus || "";
  const domains = state.nodes.filter((node) => node.type === "domain");
  app.innerHTML = `
    <section class="page-head">
      <h1>知识图谱</h1>
      <p class="muted">点击节点查看详情；可缩放、拖拽，按领域筛选。</p>
      <label class="muted">领域：
        <select id="graph-domain">
          <option value="">全部</option>
          ${domains.map((item) => `
            <option value="${item.id}" ${item.id === domain ? "selected" : ""}>${escapeHtml(item.title)}</option>`).join("")}
        </select>
      </label>
    </section>
    <div id="graph" class="graph-canvas"></div>
    <div class="legend">
      ${state.relations.map((relation) => `
        <span><i style="background:${relation.color}"></i>${escapeHtml(relation.title)}</span>`).join("")}
      <span><i style="background:#94a3b8"></i>包含</span>
    </div>`;
  currentGraph = renderGraph(document.querySelector("#graph"), {
    nodes: state.nodes,
    edges: state.edges,
    relations: state.relations,
    domain,
    focus,
    navigate: (id, type) => {
      if (type === "concept") window.location.hash = buildHash(`/concept/${id}`);
      else if (type === "domain") window.location.hash = buildHash(`/domain/${id}`);
      else window.location.hash = buildHash("/graph", { domain: id.split("/")[0], focus: id });
    },
  });
  document.querySelector("#graph-domain").addEventListener("change", (event) => {
    window.location.hash = buildHash("/graph", { domain: event.target.value });
  });
}
```

把 `route()` 中 `/graph` 的占位分支替换为：

```js
  if (path === "/graph") return renderGraphPage(params);
```

并在 `route()` 开头调用 `destroyGraph()`：

```js
function route() {
  const { path, params } = parseHash(window.location.hash);
  destroyGraph();
  ...
}
```

- [ ] **Step 3: 追加样式**

```css
.graph-canvas {
  height: 70vh;
  min-height: 480px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--card);
}
.legend {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  margin-top: 0.75rem;
  color: var(--muted);
  font-size: 0.85rem;
}
.legend i {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 3px;
  margin-right: 0.35rem;
  vertical-align: middle;
}
```

- [ ] **Step 4: 手工验证**

Run:

```bash
python tools/build.py
python -m http.server 8000 --directory _site &
SERVER_PID=$!
sleep 1
curl -s http://localhost:8000/ | grep -q "Akasha"
```

浏览器打开：
1. `http://localhost:8000/#/graph`：出现全部节点，领域/主题为矩形、知识点为圆形；图例显示 4 种关系 + 包含。
2. 切换领域下拉框，图只保留该领域节点。
3. 点击知识点节点跳转详情页。
4. 打开 `#/graph?focus=java/jvm/gc`，gc 节点及邻居高亮并居中。

验证后 `kill $SERVER_PID`。

- [ ] **Step 5: 提交**

```bash
git add site/assets/graph.js site/assets/app.js site/assets/style.css
git commit -m "feat(site): add interactive graph view"
```

---
### Task 12: 分步动画播放器

**Files:**
- Create: `site/assets/lib/anim-core.js`
- Create: `site/assets/anim.js`
- Create: `tools/js-tests/anim-core.test.js`
- Modify: `site/assets/app.js`
- Modify: `site/assets/style.css`

**Interfaces:**
- Consumes: 知识点正文中的 `[data-anim]` / `[data-step]` / `[data-mode]`。
- Produces: `normalizeSteps(values) -> number[] | null`、`initAnimations(root: Element) -> void`。

- [ ] **Step 1: 写失败测试**

`tools/js-tests/anim-core.test.js`：

```js
import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSteps } from "../../site/assets/lib/anim-core.js";

test("accepts contiguous steps in any order", () => {
  assert.deepEqual(normalizeSteps(["3", "1", "2"]), [1, 2, 3]);
});

test("rejects duplicates", () => {
  assert.equal(normalizeSteps([1, 1, 2]), null);
});

test("rejects gaps", () => {
  assert.equal(normalizeSteps([1, 3]), null);
});

test("rejects empty and non-numeric steps", () => {
  assert.equal(normalizeSteps([]), null);
  assert.equal(normalizeSteps(["1", "x"]), null);
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `node --test tools/js-tests/`
Expected: FAIL（`anim-core.js` 不存在）。

- [ ] **Step 3: 实现纯函数与播放器**

`site/assets/lib/anim-core.js`：

```js
export function normalizeSteps(values) {
  const numbers = values.map(Number);
  if (numbers.some((value) => !Number.isInteger(value))) return null;
  const unique = [...new Set(numbers)].sort((a, b) => a - b);
  const valid = unique.length === numbers.length
    && unique.length > 0
    && unique.every((value, index) => value === index + 1);
  return valid ? unique : null;
}
```

`site/assets/anim.js`：

```js
import { normalizeSteps } from "./lib/anim-core.js";

export function initAnimations(root) {
  root.querySelectorAll("[data-anim]").forEach((container) => {
    const frames = [...container.querySelectorAll("[data-step]")];
    const steps = normalizeSteps(frames.map((frame) => frame.dataset.step));
    if (!steps) return;

    const mode = container.dataset.mode === "cumulative" ? "cumulative" : "replace";
    let index = 0;
    let timer = null;

    const controls = document.createElement("div");
    controls.className = "anim-controls";
    controls.innerHTML = `
      <button type="button" data-action="prev" aria-label="上一步">上一步</button>
      <button type="button" data-action="play" aria-label="播放">播放</button>
      <button type="button" data-action="next" aria-label="下一步">下一步</button>
      <span class="anim-status" aria-live="polite"></span>`;
    container.append(controls);

    const status = controls.querySelector(".anim-status");
    const playButton = controls.querySelector('[data-action="play"]');

    function render() {
      frames.forEach((frame, frameIndex) => {
        frame.hidden = mode === "cumulative"
          ? frameIndex > index
          : frameIndex !== index;
      });
      status.textContent = `${index + 1} / ${frames.length}`;
    }

    function stop() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      playButton.textContent = "播放";
    }

    function go(delta) {
      index = Math.min(frames.length - 1, Math.max(0, index + delta));
      render();
      if (index === frames.length - 1) stop();
    }

    function play() {
      if (timer) return stop();
      if (index === frames.length - 1) index = 0;
      render();
      playButton.textContent = "暂停";
      timer = setInterval(() => go(1), 1500);
    }

    controls.addEventListener("click", (event) => {
      const action = event.target.closest("button")?.dataset.action;
      if (action === "prev") { stop(); go(-1); }
      if (action === "next") { stop(); go(1); }
      if (action === "play") play();
    });

    render();
  });
}
```

- [ ] **Step 4: 在知识点页接入播放器**

`app.js` 顶部补充：

```js
import { initAnimations } from "./anim.js";
```

在 `renderConcept` 中 `rewriteContentRefs(...)` 之后追加：

```js
    initAnimations(app.querySelector(".markdown"));
```

`style.css` 追加：

```css
.anim { margin: 1.5rem 0; }
.anim [data-step][hidden] { display: none; }
.anim-controls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: 0.5rem;
}
.anim-controls button {
  padding: 0.25rem 0.6rem;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--card);
  color: var(--fg);
  cursor: pointer;
}
.anim-controls button:hover { border-color: var(--accent); }
.anim-status { color: var(--muted); font-size: 0.85rem; }
@media (prefers-reduced-motion: reduce) {
  .anim * { transition: none !important; animation: none !important; }
}
```

- [ ] **Step 5: 运行测试与手工验证**

Run:

```bash
node --test tools/js-tests/
python tools/build.py
python -m http.server 8000 --directory _site &
SERVER_PID=$!
sleep 1
curl -s http://localhost:8000/ | grep -q "Akasha"
```

浏览器打开 `http://localhost:8000/#/concept/java/jvm/gc`：
1. 页面底部出现「上一步 / 播放 / 下一步」与 `1 / 3`。
2. 点击下一步依次显示标记、不可达、清除三帧；上一步可回退。
3. 点击播放自动轮播，再次点击暂停。
4. 打开 `#/concept/ops/networking/tcp-handshake`，TCP 动画 SVG 正常显示并循环。

验证后 `kill $SERVER_PID`。

- [ ] **Step 6: 提交**

```bash
git add site/assets/anim.js site/assets/lib/anim-core.js site/assets/app.js site/assets/style.css tools/js-tests/anim-core.test.js
git commit -m "feat(site): add step animation player with reduced-motion support"
```

---

### Task 13: 全文搜索

**Files:**
- Create: `site/assets/lib/search-core.js`
- Create: `tools/js-tests/search-core.test.js`
- Modify: `site/assets/app.js`
- Modify: `site/assets/style.css`

**Interfaces:**
- Consumes: `state.search`（Task 3 生成的 `search.json`）、浏览器全局 `Fuse`。
- Produces: `normalizeQuery(value) -> string`、`snippetAround(text, query, radius?) -> string`、`buildFuseOptions() -> object`；搜索路由 `#/search?q=`。

- [ ] **Step 1: 写失败测试**

`tools/js-tests/search-core.test.js`：

```js
import test from "node:test";
import assert from "node:assert/strict";
import { buildFuseOptions, normalizeQuery, snippetAround } from "../../site/assets/lib/search-core.js";

test("normalizeQuery trims and collapses whitespace", () => {
  assert.equal(normalizeQuery("  gc   回收 "), "gc 回收");
  assert.equal(normalizeQuery(null), "");
});

test("snippetAround centers the match", () => {
  const text = "a".repeat(80) + "关键内容" + "b".repeat(80);
  const snippet = snippetAround(text, "关键内容", 10);
  assert.ok(snippet.includes("关键内容"));
  assert.ok(snippet.startsWith("…"));
  assert.ok(snippet.endsWith("…"));
});

test("snippetAround falls back to the head", () => {
  assert.equal(snippetAround("短文本", "不存在"), "短文本");
});

test("fuse options cover all searchable fields", () => {
  const options = buildFuseOptions();
  assert.deepEqual(options.keys.map((key) => key.name), ["title", "tags", "summary", "body"]);
  assert.equal(options.threshold, 0.35);
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `node --test tools/js-tests/`
Expected: FAIL（`search-core.js` 不存在）。

- [ ] **Step 3: 实现搜索纯函数**

`site/assets/lib/search-core.js`：

```js
export function normalizeQuery(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

export function snippetAround(text, query, radius = 60) {
  const source = String(text || "");
  const needle = normalizeQuery(query);
  const head = source.slice(0, radius * 2) + (source.length > radius * 2 ? "…" : "");
  if (!source || !needle) return head;
  const index = source.toLowerCase().indexOf(needle.toLowerCase());
  if (index < 0) return head;
  const start = Math.max(0, index - radius);
  const end = Math.min(source.length, index + needle.length + radius);
  return `${start > 0 ? "…" : ""}${source.slice(start, end)}${end < source.length ? "…" : ""}`;
}

export function buildFuseOptions() {
  return {
    keys: [
      { name: "title", weight: 0.45 },
      { name: "tags", weight: 0.25 },
      { name: "summary", weight: 0.2 },
      { name: "body", weight: 0.1 },
    ],
    threshold: 0.35,
    ignoreLocation: true,
    includeScore: true,
    minMatchCharLength: 1,
  };
}
```

- [ ] **Step 4: 在 `app.js` 中接入搜索页**

顶部补充：

```js
import { buildFuseOptions, normalizeQuery, snippetAround } from "./lib/search-core.js";
```

新增：

```js
function highlightMatch(text, query) {
  const safe = escapeHtml(text);
  const needle = escapeHtml(query);
  if (!needle) return safe;
  const pattern = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return safe.replace(new RegExp(pattern, "gi"), (match) => `<mark>${match}</mark>`);
}

function renderSearch(params) {
  const query = normalizeQuery(params.q || "");
  if (searchInput) searchInput.value = query;
  app.innerHTML = `
    <section class="page-head">
      <h1>搜索</h1>
      <p class="muted">${query ? `“${escapeHtml(query)}” 的结果` : "在标题、标签、摘要与正文中搜索。"}</p>
    </section>
    <div id="results" class="results"></div>`;
  const resultsEl = document.querySelector("#results");
  if (!query) return;

  const fuse = new Fuse(state.search, buildFuseOptions());
  const results = fuse.search(query, { limit: 30 });
  if (!results.length) {
    resultsEl.innerHTML = `<p class="notice">没有找到相关内容。</p>`;
    return;
  }
  resultsEl.innerHTML = results.map(({ item }) => `
    <article class="result-card">
      <h2>${highlightMatch(item.title, query)}</h2>
      <p class="muted">${highlightMatch(item.summary, query)}</p>
      <p class="snippet">${highlightMatch(snippetAround(item.body, query), query)}</p>
      <a class="button" href="${buildHash(`/concept/${item.id}`)}">查看知识点</a>
    </article>`).join("");
}
```

把 `route()` 中 `/search` 的占位分支替换为：

```js
  if (path === "/search") return renderSearch(params);
```

`style.css` 追加：

```css
.results { display: grid; gap: 1rem; }
.result-card {
  padding: 1rem 1.25rem;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 12px;
}
.result-card h2 { margin: 0 0 0.35rem; font-size: 1.1rem; }
.snippet { color: var(--muted); font-size: 0.92rem; }
mark {
  background: color-mix(in srgb, var(--accent) 25%, transparent);
  color: inherit;
  padding: 0 0.15em;
  border-radius: 3px;
}
```

- [ ] **Step 5: 运行测试与手工验证**

Run:

```bash
node --test tools/js-tests/
python tools/build.py
python -m http.server 8000 --directory _site &
SERVER_PID=$!
sleep 1
curl -s http://localhost:8000/ | grep -q "Akasha"
```

浏览器打开 `http://localhost:8000/#/search?q=事务`：应出现 ACID、隔离级别等 MySQL 知识点；搜索 `GC` 应命中 JVM 垃圾回收与相关条目；点击结果进入详情页。

验证后 `kill $SERVER_PID`。

- [ ] **Step 6: 提交**

```bash
git add site/assets/lib/search-core.js site/assets/app.js site/assets/style.css tools/js-tests/search-core.test.js
git commit -m "feat(site): add full-text search page"
```

---
### Task 14: GitHub Actions 构建部署与 Pages 启用

**Files:**
- Create: `.github/workflows/deploy.yml`

**Interfaces:**
- Consumes: `tools/build.py`、`_site/`、GitHub Pages。
- Produces: `main` 分支推送后自动测试、构建、部署；线上地址 `https://bobbybian97.github.io/akasha-knowledge-base/`。

- [ ] **Step 1: 创建 workflow**

`.github/workflows/deploy.yml`：

```yaml
name: Deploy Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - run: pip install pyyaml
      - run: python -m unittest discover -s tools/tests -v
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
      - run: node --test tools/js-tests/
      - run: python tools/build.py
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: _site

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Step 2: 本地校验**

Run:

```bash
python -c "import yaml; yaml.safe_load(open('.github/workflows/deploy.yml', encoding='utf-8'))"
python -m unittest discover -s tools/tests -v
node --test tools/js-tests/
python tools/build.py
```

Expected: YAML 可解析；Python/Node 测试全 PASS；构建成功。

- [ ] **Step 3: 启用 GitHub Pages（build_type=workflow）**

```bash
TOKEN=$(printf 'protocol=https\nhost=github.com\n\n' | GCM_INTERACTIVE=never git credential fill | sed -n 's/^password=//p')
API=https://api.github.com/repos/BobbyBian97/akasha-knowledge-base/pages
CODE=$(curl -s -o /tmp/pages.json -w '%{http_code}' -X POST \
  -H "Authorization: token $TOKEN" \
  -H "Accept: application/vnd.github+json" \
  -H "Content-Type: application/json" \
  -d '{"build_type":"workflow"}' "$API")
if [ "$CODE" = "409" ] || [ "$CODE" = "422" ]; then
  CODE=$(curl -s -o /tmp/pages.json -w '%{http_code}' -X PUT \
    -H "Authorization: token $TOKEN" \
    -H "Accept: application/vnd.github+json" \
    -H "Content-Type: application/json" \
    -d '{"build_type":"workflow"}' "$API")
fi
echo "HTTP $CODE"
grep -E '"(html_url|build_type|message)"' /tmp/pages.json | head -5
```

Expected: `HTTP 201`（新建）或 `HTTP 204`（更新）。
若返回 403/404，改为人工操作：仓库 Settings → Pages → Build and deployment → Source 选择 **GitHub Actions**。

- [ ] **Step 4: 提交并推送**

```bash
git add .github/workflows/deploy.yml
git commit -m "ci: build and deploy github pages"
git push origin main
```

Expected: 推送成功，Actions 被触发。

- [ ] **Step 5: 等待部署并验证**

```bash
TOKEN=$(printf 'protocol=https\nhost=github.com\n\n' | GCM_INTERACTIVE=never git credential fill | sed -n 's/^password=//p')
REPO=BobbyBian97/akasha-knowledge-base
for i in $(seq 1 60); do
  BODY=$(curl -s -H "Authorization: token $TOKEN" \
    "https://api.github.com/repos/$REPO/actions/runs?branch=main&per_page=1")
  STATUS=$(printf '%s' "$BODY" | grep -o '"status": *"[^"]*"' | head -1)
  CONCLUSION=$(printf '%s' "$BODY" | grep -o '"conclusion": *"[^"]*"' | head -1)
  echo "$STATUS $CONCLUSION"
  if printf '%s' "$STATUS" | grep -q completed; then break; fi
  sleep 10
done
```

Expected: 最终出现 `"status": "completed"` 且 `"conclusion": "success"`。
若失败：用 `curl -H "Authorization: token $TOKEN" .../actions/runs/<id>/jobs` 取 job 列表，再下载失败日志定位。

线上验证：

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://bobbybian97.github.io/akasha-knowledge-base/
curl -s https://bobbybian97.github.io/akasha-knowledge-base/data/nodes.json | grep -c '"type": "concept"'
```

Expected: `200`；concept 数量为 48。

- [ ] **Step 6: 提交（如第 5 步未产生新改动则跳过）**

若验证过程中修改了任何文件：

```bash
git add -A
git commit -m "fix: address pages deployment issues"
git push origin main
```

---

### Task 15: README、作者指南与最终验收

**Files:**
- Modify: `README.md`

**Interfaces:**
- Consumes: 前 14 个任务的全部产物。
- Produces: 内容维护文档；最终验收记录。

- [ ] **Step 1: 重写 `README.md`**

````markdown
# Akasha 知识图谱

覆盖 Java、Python、MySQL、运维等领域的技术知识图谱，纯 GitHub 维护、静态托管。

- 在线站点：https://bobbybian97.github.io/akasha-knowledge-base/
- 设计文档：[docs/superpowers/specs/2026-12-08-akasha-knowledge-base-design.md](docs/superpowers/specs/2026-12-08-akasha-knowledge-base-design.md)
- 实现计划：[docs/superpowers/plans/2026-12-08-akasha-knowledge-base.md](docs/superpowers/plans/2026-12-08-akasha-knowledge-base.md)

## 技术结构

- 内容：`content/<domain>/<topic>/<concept>.md`，front matter 描述元数据与关系。
- 本体：`ontology/domains.yaml` 定义领域与主题；`ontology/relations.yaml` 定义关系类型。
- 构建：`tools/build.py` 校验内容，生成 `_site/data/*.json` 并组装 `_site/`。
- 前端：原生 ES Modules + Cytoscape.js + marked + DOMPurify + Fuse.js，全部本地 vendored。
- 部署：GitHub Actions 在每次 push 到 `main` 后构建并部署 GitHub Pages。

## 本地校验与预览

```bash
python -m unittest discover -s tools/tests -v   # 构建/校验测试
node --test tools/js-tests/                     # 前端纯函数测试
python tools/build.py                           # 生成 _site/
python -m http.server 8000 --directory _site    # 本地预览（仅静态文件）
```

打开 `http://localhost:8000/`。

## 新增知识点

1. 在 `content/<domain>/<topic>/` 下新建 `<concept>.md`。
2. front matter 必须与路径一致：

```yaml
---
id: java/jvm/gc
title: JVM 垃圾回收
domain: java
topic: jvm
tags: [GC, 内存管理]
difficulty: intermediate
summary: 一句话摘要
relations:
  prerequisite: [java/jvm/memory-model]
  related: [java/jvm/runtime-data-area]
---
```

3. 正文使用 Markdown；提交后 Actions 自动发布。

校验规则：id/路径一致、领域与主题必须存在于本体、关系目标必须存在、正文禁止 `<script>` 与 `on*`、媒体单文件 ≤ 20MB。

## 在知识点中使用动画

- 媒体动画：资源放在主题的 `assets/` 目录，Markdown 中相对引用：

```markdown
![GC 流程](assets/gc-flow.svg)
```

- 分步动画：

```html
<figure class="anim" data-anim>
  <div data-step="1">第一帧</div>
  <div data-step="2">第二帧</div>
  <figcaption>过程说明</figcaption>
</figure>
```

- 纯 CSS/SVG 自动动画：内联 SVG + 共享 class；需兼容 `prefers-reduced-motion`。

## 内容领域

Java（JVM / 并发 / 集合）、Python（语言基础 / 异步 / 打包）、MySQL（索引 / 事务 / 优化）、运维（Linux / 网络 / 容器）。
````

- [ ] **Step 2: 运行全部验证**

```bash
python -m unittest discover -s tools/tests -v
node --test tools/js-tests/
python tools/build.py
```

Expected: 全部 PASS；构建输出 `Built 64 nodes` 左右（4 领域 + 12 主题 + 48 知识点 = 64）。

- [ ] **Step 3: 逐项核对验收标准**

| 验收项 | 验证方式 | 期望 |
|---|---|---|
| 1. Pages 可访问、首页展示 4 领域 | `curl -s https://bobbybian97.github.io/akasha-knowledge-base/ \| grep -c class=\"card\"` 或浏览器 | 200，4 张领域卡片 |
| 2. 图谱渲染、筛选、跳转、高亮 | 浏览器 `#/graph`、`#/graph?focus=java/jvm/gc` | 上述交互正常 |
| 3. 知识点正文与关系、反向引用 | 浏览器 `#/concept/java/jvm/gc` | 正文、前置/相关/对比、被引用均显示 |
| 4. 搜索命中标题/标签/摘要/正文 | 浏览器 `#/search?q=事务`、`q=GC` | 有结果并可跳转 |
| 5. GitHub 提交内容后自动发布 | 在 GitHub 网页编辑任一 concept 的 summary 并提交，等待 Actions | 部署成功、线上摘要更新 |
| 6. 悬空关系阻止发布 | 本地临时制造悬空引用后 `python tools/build.py` | 非零退出并报错；恢复后测试通过 |
| 7. 动画可操作、减少动态生效 | 浏览器 GC 页与 TCP 页；系统开启减少动态 | 分步可操作；自动动画不播放 |

- [ ] **Step 4: 提交并推送**

```bash
git add README.md
git commit -m "docs: add usage guide and authoring instructions"
git push origin main
```

Expected: 推送成功，Actions 绿。

---

## Plan Self-Review

- **Spec coverage:** 逐节核对通过——总体架构/零运维（Task 3/14）、仓库结构（Task 1–4）、本体与 ID 规则（Task 1）、内容规范与校验（Task 1–2）、构建产物（Task 3）、站点路由与页面（Task 9–11）、动画（Task 5/8/12）、搜索（Task 13）、Actions/Pages（Task 14）、首期 48 知识点（Task 5–8）、验收标准（Task 15）。
- **Placeholder scan:** 无 TBD/TODO；每个任务包含可执行命令、预期结果与关键实现代码。内容任务的每篇正文以「必覆盖要点」+ 元数据表约束，避免空泛占位。
- **Type consistency:** `collect(root) -> BuildResult`、`build(root, out) -> BuildResult`、`normalizeSteps(values) -> number[] | null`、`resolveContentRef(conceptId, ref) -> string`、`parseHash(hash) -> {path, params}`、`buildHash(path, params) -> string`、`renderGraph(container, options) -> cytoscape.Core`、`initAnimations(root) -> void` 在前后任务中保持一致。
- **Known deviation:** spec 的 Actions 步骤只列了 Python 构建；计划额外加入 `node --test` 作为前端纯函数测试步骤，不增加运行时依赖（Node 由 runner 提供），不影响静态部署约束。

## Execution Handoff

计划完成，保存在 `docs/superpowers/plans/2026-12-08-akasha-knowledge-base.md`。两种执行方式：

1. **Subagent-Driven（推荐）**：每个任务派发独立子代理，任务间做两阶段审查，迭代快、上下文干净。
2. **Inline Execution**：在当前会话按 `executing-plans` 分批执行，按检查点暂停评审。

选择哪一种？

