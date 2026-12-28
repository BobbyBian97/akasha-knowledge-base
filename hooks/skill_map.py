"""MkDocs hook for the Java senior skill map and its knowledge-point notes.

The data file ``content/assets/data/java-skill-tree.json`` drives the Markdown
map page, the homepage skill tree (rendered in the browser by
``akasha-skilltree.js``), the navigation tree and the chrome of each
knowledge-point note page.
"""
from __future__ import annotations

import html
import json
import posixpath
from pathlib import Path
from typing import Any, Iterator

DATA_RELATIVE_PATH = Path("content/assets/data/java-skill-tree.json")
MAP_PAGE_SRC = "backend/java-senior-map.md"
NOTE_DIR_PREFIX = "backend/java/"
BACKEND_INDEX_SRC = "backend/index.md"


def data_path(repo_root: Path) -> Path:
    return repo_root / DATA_RELATIVE_PATH


def load_data(path: Path) -> dict[str, Any]:
    data = json.loads(path.read_text(encoding="utf-8"))
    validate(data)
    return data


def _require_str(obj: dict[str, Any], field: str, where: str) -> str:
    value = obj.get(field)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{where}: 缺少或无效的字段 '{field}'")
    return value


def validate(data: dict[str, Any]) -> None:
    """Validate the skill-tree data model; raise ValueError on any problem."""
    _require_str(data, "title", "根")
    _require_str(data, "tagline", "根")
    _require_str(data, "map_url", "根")
    domains = data.get("domains")
    if not isinstance(domains, list) or not domains:
        raise ValueError("根: 'domains' 必须是非空列表")

    seen_domains: set[str] = set()
    seen_topics: set[str] = set()
    seen_nodes: set[str] = set()
    for domain in domains:
        where = f"域 {domain.get('id', '?')}"
        domain_id = _require_str(domain, "id", where)
        _require_str(domain, "name", where)
        _require_str(domain, "summary", where)
        if domain_id in seen_domains:
            raise ValueError(f"域 id 重复: {domain_id}")
        seen_domains.add(domain_id)

        topics = domain.get("topics")
        if not isinstance(topics, list) or not topics:
            raise ValueError(f"{where}: 'topics' 必须是非空列表")
        for topic in topics:
            topic_where = f"主题 {topic.get('id', '?')}（{where}）"
            topic_id = _require_str(topic, "id", topic_where)
            _require_str(topic, "name", topic_where)
            if topic_id in seen_topics:
                raise ValueError(f"主题 id 重复: {topic_id}")
            seen_topics.add(topic_id)

            nodes = topic.get("nodes")
            if not isinstance(nodes, list) or not nodes:
                raise ValueError(f"{topic_where}: 'nodes' 必须是非空列表")
            for node in nodes:
                node_where = f"知识点 {node.get('id', '?')}（{topic_where}）"
                node_id = _require_str(node, "id", node_where)
                _require_str(node, "name", node_where)
                _require_str(node, "senior_bar", node_where)
                if node_id in seen_nodes:
                    raise ValueError(f"知识点 id 重复: {node_id}")
                seen_nodes.add(node_id)
                note = node.get("note")
                if note is None:
                    continue
                if not isinstance(note, str) or not note.strip():
                    raise ValueError(f"{node_where}: 'note' 必须是非空字符串或 null")
                if not (note.startswith(NOTE_DIR_PREFIX) or note.startswith("/")):
                    raise ValueError(f"{node_where}: 'note' 必须位于 {NOTE_DIR_PREFIX} 下")


def iter_nodes(data: dict[str, Any]) -> Iterator[tuple[dict[str, Any], dict[str, Any], dict[str, Any]]]:
    for domain in data["domains"]:
        for topic in domain["topics"]:
            for node in topic["nodes"]:
                yield domain, topic, node


def note_src_path(node: dict[str, Any]) -> str | None:
    note = node.get("note")
    if not note:
        return None
    return note.lstrip("/").rstrip("/") + ".md"


def _relative_url(target: str, start_dir: str) -> str:
    """Relative URL from directory ``start_dir`` to ``target`` (both site-root
    relative, without leading slash)."""
    target = target.strip("/")
    start = start_dir.strip("/") or "."
    rel = posixpath.relpath(target, start=start)
    return "../" if rel == "." else rel


def _dir_href(target_dir: str, start_dir: str) -> str:
    """Relative directory URL (with trailing slash) from ``start_dir``."""
    target = target_dir.strip("/")
    start = start_dir.strip("/") or "."
    rel = posixpath.relpath(target, start=start)
    if rel == ".":
        return "./"
    return rel + "/"


def _cell(text: str) -> str:
    return text.replace("|", "\\|").replace("\n", " ").strip()


def _domain_counts(domain: dict[str, Any]) -> tuple[int, int]:
    topics = domain["topics"]
    nodes = sum(len(topic["nodes"]) for topic in topics)
    return len(topics), nodes


def note_link(node: dict[str, Any], map_url: str) -> str | None:
    """Markdown link to a node's note as seen from the map page (uses the
    source ``.md`` path so MkDocs can validate it and rewrite the URL)."""
    src = note_src_path(node)
    if not src:
        return None
    return _relative_url(src, posixpath.dirname(MAP_PAGE_SRC))


def render_markdown(data: dict[str, Any]) -> str:
    """Render the full Markdown body of the map page."""
    validate(data)
    domains = data["domains"]
    map_url = data["map_url"]
    total_topics = 0
    total_nodes = 0
    lines: list[str] = [
        f"# {data['title']}地图",
        "",
        "> 长期能力体系地图：以「资深 Java 开发工程师」为根，向下展开为九个能力域、"
        "主题与知识点。每个知识点给出一条**资深达标线**，说明资深工程师在此处"
        "比普通开发多做到什么。地图不记录个人进度，也不绑定求职；"
        "点亮与否只是首页的技能树动效。",
        "",
        '<nav class="ak-mapnav" aria-label="能力域导航" data-ak-mapnav>',
    ]

    for index, domain in enumerate(domains, start=1):
        topic_count, node_count = _domain_counts(domain)
        total_topics += topic_count
        total_nodes += node_count
        lines.append(
            f'  <a class="ak-mapnav__chip" href="#domain-{domain["id"]}" data-domain="{domain["id"]}">'
            f'<span class="ak-mapnav__num">{index:02d}</span>'
            f'<span class="ak-mapnav__name">{html.escape(domain["name"])}</span>'
            f'<span class="ak-mapnav__count">{node_count}</span></a>'
        )
    lines.append("</nav>")
    lines.append("")
    lines.append("## 地图总览")
    lines.append("")
    lines.append("| # | 域 | 主题 | 知识点 |")
    lines.append("| --- | --- | --- | --- |")
    for index, domain in enumerate(domains, start=1):
        topic_count, node_count = _domain_counts(domain)
        lines.append(
            f"| {index} | [{_cell(domain['name'])}](#domain-{domain['id']}) "
            f"| {topic_count} | {node_count} |"
        )
    lines.append(f"| | **合计** | **{total_topics}** | **{total_nodes}** |")
    lines.append("")

    for index, domain in enumerate(domains, start=1):
        topic_count, node_count = _domain_counts(domain)
        lines.append(
            f'<p class="ak-chapter__kicker">Domain {index:02d} · {topic_count} 主题 · {node_count} 知识点</p>'
        )
        lines.append("")
        lines.append(f"## {domain['name']} {{#domain-{domain['id']}}}")
        lines.append("")
        lines.append(f'<p class="ak-chapter__desc">{html.escape(domain["summary"])}</p>')
        lines.append("")
        for topic in domain["topics"]:
            lines.append(f"### {topic['name']} {{#topic-{topic['id']}}}")
            lines.append("")
            lines.append("| 知识点 | 资深达标线 | 笔记 |")
            lines.append("| --- | --- | --- |")
            for node in topic["nodes"]:
                href = note_link(node, map_url)
                note_cell = f"[笔记]({href})" if href else "—"
                lines.append(
                    f"| <span id=\"{node['id']}\"></span>{_cell(node['name'])} "
                    f"| {_cell(node['senior_bar'])} | {note_cell} |"
                )
            lines.append("")

    return "\n".join(lines).rstrip() + "\n"


def note_chrome(data: dict[str, Any], domain: dict[str, Any], topic: dict[str, Any],
                node: dict[str, Any]) -> tuple[str, str, str]:
    """Return (breadcrumb, senior-bar, footer) HTML/Markdown for a note page."""
    note_src = note_src_path(node)
    assert note_src is not None
    note_src_dir = posixpath.dirname(note_src)
    # Rendered page URL has one extra directory level (use_directory_urls).
    note_url_dir = node["note"].strip("/")

    map_md_href = _relative_url(MAP_PAGE_SRC, note_src_dir)
    map_url_dir = data["map_url"].strip("/")
    map_url_href = _dir_href(map_url_dir, note_url_dir)
    backend_href = _dir_href("backend", note_url_dir)

    esc = html.escape
    breadcrumb = "\n".join(
        [
            '<nav class="ak-breadcrumb" aria-label="面包屑">',
            f'  <a href="{backend_href}">后端</a>',
            '  <span class="ak-breadcrumb__sep" aria-hidden="true">›</span>',
            f'  <a href="{map_url_href}#domain-{domain["id"]}">{esc(domain["name"])}</a>',
            '  <span class="ak-breadcrumb__sep" aria-hidden="true">›</span>',
            f'  <a href="{map_url_href}#topic-{topic["id"]}">{esc(topic["name"])}</a>',
            '  <span class="ak-breadcrumb__sep" aria-hidden="true">›</span>',
            f'  <span class="ak-breadcrumb__current" aria-current="page">{esc(node["name"])}</span>',
            "</nav>",
        ]
    )
    senior_bar = "\n".join(
        [
            '<div class="ak-senior-bar" role="note">',
            '  <span class="ak-senior-bar__label">✦ 资深达标线</span>',
            f'  <p class="ak-senior-bar__text">{esc(node["senior_bar"])}</p>',
            "</div>",
        ]
    )

    footer_lines = [
        "",
        "---",
        "",
        f"> 所属地图：[{data['title']}地图]({map_md_href}) · {domain['name']} › {topic['name']}"
        f" · [在地图中定位]({map_md_href}#{node['id']})",
    ]
    siblings = [n for n in topic["nodes"] if n["id"] != node["id"]]
    if siblings:
        links = " · ".join(f"[{n['name']}]({n['id']}.md)" for n in siblings)
        footer_lines.append(">")
        footer_lines.append(f"> 同主题：{links}")
    return breadcrumb, senior_bar, "\n".join(footer_lines) + "\n"


def _find_note(data: dict[str, Any], src_path: str):
    for domain, topic, node in iter_nodes(data):
        if note_src_path(node) == src_path:
            return domain, topic, node
    return None


def _note_injection(data: dict[str, Any], config: dict[str, Any], files: Any, nav: Any) -> None:
    """Inject 9 domain sections -> topic sections -> note pages into nav."""
    from mkdocs.structure.nav import Section, _add_parent_links, _add_previous_and_next_links
    from mkdocs.structure.pages import Page

    backend = None
    for item in nav.items:
        if getattr(item, "title", None) == "后端" and hasattr(item, "children"):
            backend = item
            break
    if backend is None:
        return

    new_pages: list[Any] = []
    domain_sections: list[Any] = []
    for domain in data["domains"]:
        topic_sections: list[Any] = []
        for topic in domain["topics"]:
            note_pages: list[Any] = []
            for node in topic["nodes"]:
                src = note_src_path(node)
                if not src:
                    continue
                file = files.get_file_from_path(src)
                if file is None:
                    continue
                page = file.page or Page(node["name"], file, config)
                note_pages.append(page)
                new_pages.append(page)
            if note_pages:
                topic_sections.append(Section(topic["name"], note_pages))
        if topic_sections:
            domain_sections.append(Section(domain["name"], topic_sections))

    backend.children.extend(domain_sections)
    nav.pages.extend(new_pages)
    _add_parent_links(nav)
    _add_previous_and_next_links(nav.pages)


def on_nav(nav: Any, config: dict[str, Any], files: Any) -> Any:
    if getattr(nav, "_ak_notes_injected", False):
        return nav
    repo_root = Path(config["config_file_path"]).resolve().parent
    try:
        data = load_data(data_path(repo_root))
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        from mkdocs.exceptions import PluginError

        raise PluginError(f"读取 Java 技能地图数据失败: {exc}") from exc
    _note_injection(data, config, files, nav)
    try:
        nav._ak_notes_injected = True
    except Exception:
        pass
    return nav


def on_page_markdown(markdown: str, page: Any, config: dict[str, Any], files: Any) -> str:
    src_path = str(getattr(page.file, "src_path", "")).replace("\\", "/")
    if src_path == MAP_PAGE_SRC:
        repo_root = Path(config["config_file_path"]).resolve().parent
        try:
            data = load_data(data_path(repo_root))
            return render_markdown(data)
        except (OSError, ValueError, json.JSONDecodeError) as exc:
            from mkdocs.exceptions import PluginError

            raise PluginError(f"生成 Java 技能地图失败: {exc}") from exc

    if src_path.startswith(NOTE_DIR_PREFIX) and src_path.endswith(".md"):
        repo_root = Path(config["config_file_path"]).resolve().parent
        try:
            data = load_data(data_path(repo_root))
        except (OSError, ValueError, json.JSONDecodeError) as exc:
            from mkdocs.exceptions import PluginError

            raise PluginError(f"读取 Java 技能地图数据失败: {exc}") from exc
        found = _find_note(data, src_path)
        if found is None:
            from mkdocs.exceptions import PluginError

            raise PluginError(f"笔记 {src_path} 在 java-skill-tree.json 中没有对应的知识点")
        breadcrumb, senior_bar, footer = note_chrome(data, *found)
        body = markdown.rstrip()
        if body.startswith("# "):
            first_newline = body.find("\n")
            if first_newline != -1:
                heading = body[: first_newline + 1]
                rest = body[first_newline + 1 :].lstrip("\n")
                body = breadcrumb + "\n\n" + heading + "\n" + senior_bar + "\n\n" + rest
            else:
                body = breadcrumb + "\n\n" + body + "\n\n" + senior_bar
        else:
            body = breadcrumb + "\n\n" + senior_bar + "\n\n" + body
        return body + "\n" + footer

    return markdown
