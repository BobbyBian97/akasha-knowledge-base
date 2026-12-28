import copy
import importlib.util
import unittest
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent.parent
HOOK_PATH = ROOT / "hooks" / "skill_map.py"


def load_hook():
    spec = importlib.util.spec_from_file_location("skill_map_hook", HOOK_PATH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


hook = load_hook()


class SkillMapDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = hook.load_data(hook.data_path(ROOT))

    def test_repo_data_is_valid_with_expected_shape(self):
        domains = self.data["domains"]
        self.assertEqual(len(domains), 10)
        nodes = [node for domain in domains for topic in domain["topics"] for node in topic["nodes"]]
        self.assertEqual(len(nodes), 106)
        self.assertEqual(len({node["id"] for node in nodes}), len(nodes))
        for node in nodes:
            self.assertTrue(node["senior_bar"].strip())

    def test_validate_rejects_missing_senior_bar(self):
        data = copy.deepcopy(self.data)
        del data["domains"][0]["topics"][0]["nodes"][0]["senior_bar"]
        with self.assertRaises(ValueError):
            hook.validate(data)

    def test_validate_rejects_duplicate_node_id(self):
        data = copy.deepcopy(self.data)
        first = data["domains"][0]["topics"][0]["nodes"][0]["id"]
        data["domains"][1]["topics"][0]["nodes"][0]["id"] = first
        with self.assertRaises(ValueError):
            hook.validate(data)

    def test_validate_rejects_empty_domains(self):
        data = copy.deepcopy(self.data)
        data["domains"] = []
        with self.assertRaises(ValueError):
            hook.validate(data)


class RenderMarkdownTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = hook.load_data(hook.data_path(ROOT))
        cls.markdown = hook.render_markdown(cls.data)

    def test_contains_totals_and_every_node_anchor(self):
        self.assertIn("# Java 开发工程师地图", self.markdown)
        self.assertIn("| | **合计** | **31** | **106** |", self.markdown)
        for domain in self.data["domains"]:
            self.assertIn(f"{{#domain-{domain['id']}}}", self.markdown)
            for topic in domain["topics"]:
                self.assertIn(f"{{#topic-{topic['id']}}}", self.markdown)
                for node in topic["nodes"]:
                    self.assertIn(f'<span id="{node["id"]}"></span>', self.markdown)

    def test_map_page_has_sticky_chips_and_chapter_kickers(self):
        self.assertIn('<nav class="ak-mapnav"', self.markdown)
        self.assertEqual(self.markdown.count('class="ak-mapnav__chip"'), 10)
        self.assertEqual(self.markdown.count('class="ak-chapter__kicker"'), 10)
        self.assertIn("## Java 集合 {#domain-java-collections}", self.markdown)
        self.assertNotIn("## 1. Java 集合", self.markdown)

    def test_note_column_renders_link_when_present(self):
        data = copy.deepcopy(self.data)
        data["domains"][0]["topics"][0]["nodes"][0]["note"] = "backend/java/java-collections/arraylist-resize/"
        markdown = hook.render_markdown(data)
        row = next(line for line in markdown.splitlines() if '<span id="arraylist-resize"></span>' in line)
        self.assertIn("[笔记](java/java-collections/arraylist-resize.md)", row)

    def test_validate_rejects_note_outside_note_dir(self):
        data = copy.deepcopy(self.data)
        data["domains"][0]["topics"][0]["nodes"][0]["note"] = "../elsewhere/page/"
        with self.assertRaises(ValueError):
            hook.validate(data)


class NoteDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = hook.load_data(hook.data_path(ROOT))

    def test_every_node_has_note_and_file(self):
        nodes = list(hook.iter_nodes(self.data))
        self.assertEqual(len(nodes), 106)
        for _domain, _topic, node in nodes:
            self.assertTrue(node.get("note"), node["id"])
            src = hook.note_src_path(node)
            self.assertTrue((ROOT / "content" / src).is_file(), src)

    def test_note_files_match_data(self):
        expected = {hook.note_src_path(node) for _d, _t, node in hook.iter_nodes(self.data)}
        actual = {
            path.relative_to(ROOT / "content").as_posix()
            for path in (ROOT / "content" / "backend" / "java").rglob("*.md")
        }
        self.assertEqual(actual, expected)

    def test_note_chrome_links_and_senior_bar(self):
        domain, topic, node = next(hook.iter_nodes(self.data))
        breadcrumb, senior_bar, footer = hook.note_chrome(self.data, domain, topic, node)
        self.assertIn('class="ak-breadcrumb"', breadcrumb)
        self.assertIn('href="../../../"', breadcrumb)
        self.assertIn('href="../../../java-senior-map/#domain-java-collections"', breadcrumb)
        self.assertIn('href="../../../java-senior-map/#topic-core-containers"', breadcrumb)
        self.assertIn("达标线", senior_bar)
        self.assertIn(node["senior_bar"], senior_bar)
        self.assertIn("ak-senior-bar", senior_bar)
        self.assertIn("(../../java-senior-map.md)", footer)
        self.assertIn("(../../java-senior-map.md#arraylist-resize)", footer)
        self.assertIn("(hashmap-principles.md)", footer)
        self.assertNotIn("(arraylist-resize.md)", footer)

    def test_on_page_markdown_injects_note_chrome(self):
        config = {"config_file_path": str(ROOT / "mkdocs.yml")}
        page = SimpleNamespace(file=SimpleNamespace(src_path="backend/java/java-collections/arraylist-resize.md"))
        result = hook.on_page_markdown("# ArrayList 扩容与 fail-fast\n\n**一句话**：正文", page, config, None)
        crumb_at = result.index('class="ak-breadcrumb"')
        h1_at = result.index("# ArrayList 扩容与 fail-fast")
        bar_at = result.index('class="ak-senior-bar"')
        self.assertLess(crumb_at, h1_at)
        self.assertLess(h1_at, bar_at)
        self.assertIn("**一句话**：正文", result)
        self.assertIn("所属地图", result)

    def test_find_note_returns_none_for_unknown_page(self):
        self.assertIsNone(hook._find_note(self.data, "backend/java/java-collections/unknown.md"))


class SiteWordingTests(unittest.TestCase):
    """站内文案不出现「资深」；本地 docs/、GLOSSARY.md 与代码内部标识不受影响。"""

    @classmethod
    def setUpClass(cls):
        cls.data = hook.load_data(hook.data_path(ROOT))

    def test_site_sources_contain_no_senior_word(self):
        sources = list((ROOT / "content").rglob("*.md"))
        sources.append(ROOT / "content" / "assets" / "data" / "java-skill-tree.json")
        sources.append(ROOT / "mkdocs.yml")
        sources.append(HOOK_PATH)
        offenders = [
            path.relative_to(ROOT).as_posix()
            for path in sources
            if "资深" in path.read_text(encoding="utf-8")
        ]
        self.assertEqual(offenders, [])

    def test_rendered_map_uses_neutral_wording(self):
        markdown = hook.render_markdown(self.data)
        self.assertNotIn("资深", markdown)
        self.assertIn("# Java 开发工程师地图", markdown)
        self.assertIn("以「Java 开发工程师」为根", markdown)
        self.assertIn("| 知识点 | 达标线 | 笔记 |", markdown)
        self.assertEqual(self.data["title"], "Java 开发工程师")

    def test_notes_use_advanced_perspective_heading(self):
        notes = list((ROOT / "content" / "backend" / "java").rglob("*.md"))
        self.assertEqual(len(notes), 106)
        for path in notes:
            text = path.read_text(encoding="utf-8")
            self.assertIn("## 进阶视角", text, path.as_posix())
            self.assertNotIn("资深", text, path.as_posix())


class DecorativeAssetsTests(unittest.TestCase):
    """吉祥物与流星资源存在且已在 mkdocs.yml 注册。"""

    def test_assets_exist_and_are_registered(self):
        config = (ROOT / "mkdocs.yml").read_text(encoding="utf-8")
        for rel in (
            "assets/stylesheets/akasha-mascot.css",
            "assets/stylesheets/akasha-meteor.css",
            "assets/javascripts/akasha-mascot.js",
            "assets/javascripts/akasha-meteor.js",
        ):
            self.assertTrue((ROOT / "content" / rel).is_file(), rel)
            self.assertIn(rel, config)

    def test_decorations_are_decoupled_from_state_and_pointer(self):
        mascot_js = (ROOT / "content" / "assets" / "javascripts" / "akasha-mascot.js").read_text(
            encoding="utf-8"
        )
        meteor_js = (ROOT / "content" / "assets" / "javascripts" / "akasha-meteor.js").read_text(
            encoding="utf-8"
        )
        mascot_css = (ROOT / "content" / "assets" / "stylesheets" / "akasha-mascot.css").read_text(
            encoding="utf-8"
        )
        meteor_css = (ROOT / "content" / "assets" / "stylesheets" / "akasha-meteor.css").read_text(
            encoding="utf-8"
        )
        self.assertNotIn("localStorage", mascot_js)
        self.assertNotIn("localStorage", meteor_js)
        self.assertIn('setAttribute("aria-hidden", "true")', mascot_js)
        self.assertIn('setAttribute("aria-hidden", "true")', meteor_js)
        self.assertIn("prefers-reduced-motion: reduce", mascot_css)
        self.assertIn("prefers-reduced-motion: reduce", meteor_css)
        self.assertIn("pointer-events: none", mascot_css)
        self.assertIn("pointer-events: none", meteor_css)

    def test_decoration_enhancements_and_budgets(self):
        mascot_js = (ROOT / "content" / "assets" / "javascripts" / "akasha-mascot.js").read_text(
            encoding="utf-8"
        )
        meteor_js = (ROOT / "content" / "assets" / "javascripts" / "akasha-meteor.js").read_text(
            encoding="utf-8"
        )
        mascot_css = (ROOT / "content" / "assets" / "stylesheets" / "akasha-mascot.css").read_text(
            encoding="utf-8"
        )
        adr = (ROOT / "docs" / "adr" / "0005-mascot-and-meteor-are-decorative-motion.md").read_text(
            encoding="utf-8"
        )
        for token in ("is-celebrate", "is-blown", "is-happy", "COMBO_CLICKS", "WIND_SPEED"):
            self.assertIn(token, mascot_js)
        self.assertIn("width: 128px", mascot_css)
        self.assertIn("--ak-tassel", mascot_css)
        for token in ("MAX_TRAILS = 36", "MAX_EMBERS = 240", "BIG_CHANCE", "SPLIT_SPEED", "burst"):
            self.assertIn(token, meteor_js)
        self.assertIn("visibilitychange", meteor_js)
        self.assertIn("36", adr)
        self.assertIn("240", adr)


class TypographyAndLayoutTests(unittest.TestCase):
    """自托管程序员字体、14px 字号基线与全宽贴边布局（ADR 0006）。"""

    @classmethod
    def setUpClass(cls):
        cls.css = {
            path.name: path.read_text(encoding="utf-8")
            for path in (ROOT / "content" / "assets" / "stylesheets").glob("*.css")
        }
        cls.akasha_css = cls.css["akasha.css"]
        cls.ui_css = cls.css["akasha-ui.css"]

    def test_font_subsets_and_licenses_exist(self):
        fonts = ROOT / "content" / "assets" / "fonts"
        for name in ("JetBrainsMono-subset.woff2", "NotoSansSC-subset.woff2"):
            path = fonts / name
            self.assertTrue(path.is_file(), name)
            data = path.read_bytes()
            self.assertEqual(data[:4], b"wOF2", name)
            self.assertLess(len(data), 2 * 1024 * 1024, name)
        for name in ("OFL-JetBrainsMono.txt", "OFL-NotoSansSC.txt"):
            path = fonts / name
            self.assertTrue(path.is_file(), name)
            self.assertIn("SIL Open Font License", path.read_text(encoding="utf-8"))

    def test_fonts_are_self_hosted_and_used_sitewide(self):
        self.assertIn('font-family: "JetBrains Mono"', self.akasha_css)
        self.assertIn('font-family: "Noto Sans SC"', self.akasha_css)
        self.assertIn('url("../fonts/JetBrainsMono-subset.woff2")', self.akasha_css)
        self.assertIn('url("../fonts/NotoSansSC-subset.woff2")', self.akasha_css)
        self.assertIn('--ak-font-sans: "JetBrains Mono", "Noto Sans SC"', self.akasha_css)
        for forbidden in (
            "fonts.googleapis.com",
            "fonts.gstatic.com",
            "--ak-font-serif",
            "SimSun",
            "Georgia",
        ):
            for name, text in self.css.items():
                self.assertNotIn(forbidden, text, name)

        config = (ROOT / "mkdocs.yml").read_text(encoding="utf-8")
        self.assertIn("custom_dir: overrides", config)
        override = (ROOT / "overrides" / "main.html").read_text(encoding="utf-8")
        self.assertIn("rel=\"preload\"", override)
        self.assertIn("JetBrainsMono-subset.woff2", override)
        self.assertIn("NotoSansSC-subset.woff2", override)

        script = ROOT / "scripts" / "subset_fonts.py"
        self.assertTrue(script.is_file())
        script_text = script.read_text(encoding="utf-8")
        self.assertIn("gb2312", script_text.lower())
        self.assertIn("sha256", script_text.lower())

    def test_full_bleed_layout_and_type_scale(self):
        for token in (
            "--ak-shell-pad: 1.25rem",
            "--ak-sidebar-left: 14rem",
            "--ak-sidebar-right: 12.1rem",
            "--ak-fs-body: 14px",
            "--ak-fs-ui: 13px",
            "max-width: none",
        ):
            self.assertIn(token, self.akasha_css)
        self.assertIn("max-width: 760px", self.akasha_css)
        self.assertIn(":has(.ak-home) {\n  max-width: 1320px;", self.akasha_css)
        self.assertIn(":has(.ak-mapnav) {\n  max-width: 1240px;", self.ui_css)
        self.assertNotIn("max-width: 80rem", self.ui_css)
        self.assertNotIn("max-width: 1040px", self.ui_css)
        self.assertNotIn("max-width: 1080px", self.css["akasha.css"])

    def test_adr_records_layout_fonts_and_14px_baseline(self):
        adr = (
            ROOT / "docs" / "adr" / "0006-full-bleed-layout-programmer-fonts-14px.md"
        ).read_text(encoding="utf-8")
        for token in (
            "760px",
            "1240px",
            "1320px",
            "14rem",
            "12.1rem",
            "1.25rem",
            "14px",
            "JetBrains Mono",
            "Noto Sans SC",
            "subset_fonts.py",
        ):
            self.assertIn(token, adr)


class CoreContainerGuideAndDiagramTests(unittest.TestCase):
    """核心容器四篇笔记的导学与知识图（见 docs/superpowers/specs/2026-12-28-note-guide-and-knowledge-diagram-spec.md）。"""

    NOTES = (
        "arraylist-resize",
        "hashmap-principles",
        "hashmap-thread-safety",
        "linkedhashmap-lru-treemap",
    )
    NOTE_DIR = ROOT / "content" / "backend" / "java" / "java-collections"

    def test_notes_have_four_part_guide_between_summary_and_core_points(self):
        for node_id in self.NOTES:
            text = (self.NOTE_DIR / f"{node_id}.md").read_text(encoding="utf-8")
            with self.subTest(node=node_id):
                self.assertIn("## 导学", text)
                summary_at = text.index("**一句话**")
                guide_at = text.index("## 导学")
                core_at = text.index("## 核心要点")
                self.assertLess(summary_at, guide_at)
                self.assertLess(guide_at, core_at)
                for token in (
                    "**它从哪来**",
                    "**先建立一个心智模型**",
                    "类比的边界",
                    "**阅读路线**",
                    "**读完自测**",
                    '??? question "',
                ):
                    self.assertIn(token, text, node_id)
                for heading in ("## 核心要点", "## 进阶视角", "## 常见追问"):
                    self.assertIn(heading, text, node_id)

    def test_every_guide_embeds_its_knowledge_diagram(self):
        for node_id in self.NOTES:
            text = (self.NOTE_DIR / f"{node_id}.md").read_text(encoding="utf-8")
            svg_rel = f"assets/{node_id}-map.svg"
            ex_rel = f"assets/{node_id}-map.excalidraw"
            with self.subTest(node=node_id):
                self.assertIn(f"]({svg_rel}){{ loading=lazy width=1280 height=800 }}", text)
                self.assertIn(f"]({svg_rel}){{ target=\"_blank\" rel=\"noopener\" }}", text)
                self.assertIn(f"]({ex_rel})", text)
                self.assertIn("读图：", text)
                self.assertIn("图 `1280×800`", text)

    def test_diagram_assets_follow_canvas_font_and_source_rules(self):
        import json
        import re

        assets = self.NOTE_DIR / "assets"
        for node_id in self.NOTES:
            svg = (assets / f"{node_id}-map.svg").read_text(encoding="utf-8")
            with self.subTest(node=node_id):
                self.assertIn('width="1280" height="800" viewBox="0 0 1280 800"', svg)
                self.assertIn('role="img"', svg)
                self.assertIn("<title", svg)
                self.assertIn("<desc", svg)
                self.assertIn("#f8f2e4", svg)
                self.assertIn("JetBrains Mono", svg)
                self.assertIn("Noto Sans SC", svg)
                sizes = [float(x) for x in re.findall(r'font-size="([0-9.]+)"', svg)]
                self.assertTrue(sizes)
                self.assertGreaterEqual(min(sizes), 18)
                ex = json.loads(
                    (assets / f"{node_id}-map.excalidraw").read_text(encoding="utf-8")
                )
                self.assertEqual(ex["type"], "excalidraw")
                self.assertGreaterEqual(len(ex["elements"]), 50)

    def test_guide_and_diagram_spec_is_recorded(self):
        spec = (
            ROOT / "docs" / "superpowers" / "specs"
            / "2026-12-28-note-guide-and-knowledge-diagram-spec.md"
        ).read_text(encoding="utf-8")
        for token in ("## 导学", "1280×800", "18px", "excalidraw", "四段", "读图", "核心容器"):
            self.assertIn(token, spec)


class HandsOnAlgorithmGuideTests(unittest.TestCase):
    """核心容器四篇笔记的手撕算法引导（见 docs/superpowers/specs/2026-12-28-core-container-hands-on-guide-spec.md）。"""

    NOTES = (
        "arraylist-resize",
        "hashmap-principles",
        "hashmap-thread-safety",
        "linkedhashmap-lru-treemap",
    )
    NOTE_DIR = ROOT / "content" / "backend" / "java" / "java-collections"
    SPEC = (
        ROOT / "docs" / "superpowers" / "specs"
        / "2026-12-28-core-container-hands-on-guide-spec.md"
    )

    def test_notes_have_hands_on_guide_in_expected_position(self):
        for node_id in self.NOTES:
            text = (self.NOTE_DIR / f"{node_id}.md").read_text(encoding="utf-8")
            with self.subTest(node=node_id):
                self.assertIn("## 手撕算法引导", text)
                guide_at = text.index("## 手撕算法引导")
                self.assertLess(text.index("## 核心要点"), guide_at)
                self.assertLess(guide_at, text.index("## 进阶视角"))
                for token in (
                    "**题目**",
                    "**先讲思路（开口 30 秒）**",
                    "**第 1 步",
                    "**易错点**",
                    "**写完自查**",
                    "- [ ]",
                    '??? example "完整参考实现（可直接编译）"',
                    "完整参考实现",
                ):
                    self.assertIn(token, text, node_id)
                self.assertIn("读「手撕算法引导」", text, node_id)

    def test_hashmap_hands_on_guide_follows_put_animation(self):
        text = (self.NOTE_DIR / "hashmap-principles.md").read_text(encoding="utf-8")
        self.assertLess(text.index("## 存放过程动画"), text.index("## 手撕算法引导"))

    def test_guides_cover_expected_algorithms(self):
        expected = {
            "arraylist-resize": (
                "MyArrayList",
                "implements Iterable<E>",
                "Arrays.copyOf",
                "oldCapacity + (oldCapacity >> 1)",
                "System.arraycopy",
                "modCount",
                "expectedModCount",
                "ConcurrentModificationException",
                "IllegalStateException",
            ),
            "hashmap-principles": (
                "MyHashMap",
                "h ^ (h >>> 16)",
                "(table.length - 1) & h",
                "(e.hash & oldCap) == 0",
                "DEFAULT_CAPACITY = 16",
                "LOAD_FACTOR = 0.75f",
                "loTail.next = null",
                "hiTail.next = null",
                "Objects.equals",
                "树化",
            ),
            "hashmap-thread-safety": (
                "SegmentedMap",
                "SEGMENT_COUNT = 16",
                "ReentrantLock",
                "ReentrantReadWriteLock",
                "segmentOf",
                "finally",
                "unlock()",
                "弱一致",
                "ConcurrentHashMap",
            ),
            "linkedhashmap-lru-treemap": (
                "LRUCache",
                "HashMap",
                "moveToHead",
                "tail.prev",
                "map.remove(oldest.key)",
                "LinkedHashMap",
                "removeEldestEntry",
                "accessOrder",
                "TreeMap",
            ),
        }
        for node_id, tokens in expected.items():
            text = (self.NOTE_DIR / f"{node_id}.md").read_text(encoding="utf-8")
            for token in tokens:
                with self.subTest(node=node_id, token=token):
                    self.assertIn(token, text)

    def test_guides_include_java_blocks_and_runnable_reference(self):
        import re

        expected_classes = {
            "arraylist-resize": "MyArrayList",
            "hashmap-principles": "MyHashMap",
            "hashmap-thread-safety": "SegmentedMap",
            "linkedhashmap-lru-treemap": "LRUCache",
        }
        for node_id, class_name in expected_classes.items():
            text = (self.NOTE_DIR / f"{node_id}.md").read_text(encoding="utf-8")
            with self.subTest(node=node_id):
                java_fences = re.findall(r"(?m)^\s*```java\s*$", text)
                self.assertGreaterEqual(len(java_fences), 4)
                self.assertEqual(text.count("```") % 2, 0)
                self.assertIn(f"public class {class_name}", text)
                self.assertIn("public static void main(String[] args)", text)
                self.assertIn(f'System.out.println("{class_name} OK', text)

    def test_hands_on_guide_spec_is_recorded(self):
        spec = self.SPEC.read_text(encoding="utf-8")
        for token in (
            "## 手撕算法引导",
            "MyArrayList",
            "MyHashMap",
            "SegmentedMap",
            "LRUCache",
            "完整参考实现",
            "javac",
            "核心容器",
            "弱一致",
        ):
            self.assertIn(token, spec, token)


class StructuredExpressionNodeTests(unittest.TestCase):
    """独立技能树节点「结构化表达」（见 docs/superpowers/specs/2026-12-28-structured-expression-skill-node-spec.md）。"""

    DOMAIN_ID = "general-skills"
    TOPIC_ID = "communication"
    NODE_ID = "structured-expression"
    NOTE_DIR = ROOT / "content" / "backend" / "java" / "general-skills"
    NOTE_PATH = NOTE_DIR / "structured-expression.md"
    SPEC = (
        ROOT / "docs" / "superpowers" / "specs"
        / "2026-12-28-structured-expression-skill-node-spec.md"
    )

    @classmethod
    def setUpClass(cls):
        cls.data = hook.load_data(hook.data_path(ROOT))
        cls.note = cls.NOTE_PATH.read_text(encoding="utf-8")
        cls.svg = (cls.NOTE_DIR / "assets" / "structured-expression-map.svg").read_text(
            encoding="utf-8"
        )

    def test_new_domain_is_last_and_well_formed(self):
        domains = self.data["domains"]
        self.assertEqual(len(domains), 10)
        self.assertEqual(domains[-1]["id"], self.DOMAIN_ID)
        self.assertEqual(domains[-1]["name"], "通用能力")
        domain = domains[-1]
        self.assertTrue(domain["summary"].strip())
        self.assertEqual(len(domain["topics"]), 1)
        topic = domain["topics"][0]
        self.assertEqual((topic["id"], topic["name"]), (self.TOPIC_ID, "表达与沟通"))
        self.assertEqual(len(topic["nodes"]), 1)
        node = topic["nodes"][0]
        self.assertEqual((node["id"], node["name"]), (self.NODE_ID, "结构化表达"))
        self.assertEqual(node["note"], "backend/java/general-skills/structured-expression/")
        for token in ("结论先行", "逻辑分组", "以上统下", "听众"):
            self.assertIn(token, node["senior_bar"])
        self.assertTrue(self.data["tagline"].startswith("十个能力域"))

    def test_note_has_guide_and_standard_sections(self):
        text = self.note
        self.assertIn("title: 结构化表达", text)
        self.assertTrue(text.startswith("---"))
        self.assertIn("**一句话**", text)
        self.assertIn("## 导学", text)
        self.assertIn("## 核心要点", text)
        self.assertIn("## 进阶视角", text)
        self.assertIn("## 常见追问", text)
        self.assertLess(text.index("**一句话**"), text.index("## 导学"))
        self.assertLess(text.index("## 导学"), text.index("## 核心要点"))
        for token in (
            "**它从哪来**",
            "**先建立一个心智模型**",
            "类比的边界",
            "**阅读路线**",
            "**读完自测**",
            '??? question "',
        ):
            self.assertIn(token, text)
        for token in (
            "结论先行",
            "以上统下",
            "归类分组",
            "逻辑递进",
            "MECE",
            "SCQA",
            "STAR",
            "PREP",
            "故障复盘",
            "技术方案",
            "工作汇报",
        ):
            self.assertIn(token, text)
        self.assertNotIn("资深", text)
        self.assertNotIn("## 手撕算法引导", text)

    def test_note_embeds_knowledge_diagram_and_source(self):
        for token in (
            "](assets/structured-expression-map.svg){ loading=lazy width=1280 height=800 }",
            '](assets/structured-expression-map.svg){ target="_blank" rel="noopener" }',
            "](assets/structured-expression-map.excalidraw)",
            "读图：",
            "图 `1280×800`",
        ):
            self.assertIn(token, self.note)

    def test_diagram_assets_follow_canvas_font_and_source_rules(self):
        import json
        import re

        svg = self.svg
        self.assertIn('width="1280" height="800" viewBox="0 0 1280 800"', svg)
        self.assertIn('role="img"', svg)
        self.assertIn("<title", svg)
        self.assertIn("<desc", svg)
        self.assertIn("#f8f2e4", svg)
        self.assertIn("JetBrains Mono", svg)
        self.assertIn("Noto Sans SC", svg)
        for token in (
            "结论先行",
            "以上统下",
            "归类分组",
            "逻辑递进",
            "MECE",
            "SCQA",
            "STAR",
            "PREP",
            "技术方案",
            "工作汇报",
            "故障复盘",
            "易错对照",
        ):
            self.assertIn(token, svg)
        sizes = [float(x) for x in re.findall(r'font-size="([0-9.]+)"', svg)]
        self.assertTrue(sizes)
        self.assertGreaterEqual(min(sizes), 18)
        ex = json.loads(
            (self.NOTE_DIR / "assets" / "structured-expression-map.excalidraw").read_text(
                encoding="utf-8"
            )
        )
        self.assertEqual(ex["type"], "excalidraw")
        self.assertGreaterEqual(len(ex["elements"]), 50)

    def test_map_and_nav_render_new_domain(self):
        markdown = hook.render_markdown(self.data)
        self.assertIn("## 通用能力 {#domain-general-skills}", markdown)
        self.assertIn("### 表达与沟通 {#topic-communication}", markdown)
        self.assertIn('<span id="structured-expression"></span>结构化表达', markdown)
        self.assertIn("| | **合计** | **31** | **106** |", markdown)
        self.assertEqual(markdown.count('class="ak-mapnav__chip"'), 10)
        self.assertEqual(markdown.count('class="ak-chapter__kicker"'), 10)
        self.assertNotIn("资深", markdown)

    def test_count_copy_is_synced(self):
        index_page = (ROOT / "content" / "index.md").read_text(encoding="utf-8")
        backend_page = (ROOT / "content" / "backend" / "index.md").read_text(encoding="utf-8")
        map_page = (ROOT / "content" / "backend" / "java-senior-map.md").read_text(
            encoding="utf-8"
        )
        self.assertIn("Java 开发工程师 · 十个能力域", index_page)
        self.assertIn("十个能力域、106 个知识点", index_page)
        self.assertIn("已有内容 · 107 篇", index_page)
        self.assertIn("网络与 IO、通用能力，十个能力域共 106 个知识点", backend_page)
        self.assertIn("十域能力地图：106 个知识点", map_page)
        for path in (
            ROOT / "content" / "index.md",
            ROOT / "content" / "backend" / "index.md",
            ROOT / "content" / "backend" / "java-senior-map.md",
            HOOK_PATH,
        ):
            text = path.read_text(encoding="utf-8")
            for stale in ("九个能力域", "九域能力地图", "105 个知识点"):
                self.assertNotIn(stale, text, path.as_posix())

    def test_skill_tree_layout_reserves_room_for_single_leaf_domain(self):
        js = (
            ROOT / "content" / "assets" / "javascripts" / "akasha-skilltree.js"
        ).read_text(encoding="utf-8")
        self.assertIn("MIN_DOMAIN_WEIGHT", js)
        self.assertIn("Math.max(leafCount(domain), MIN_DOMAIN_WEIGHT)", js)
        self.assertIn("domainWeights[domainIndex]", js)

    def test_spec_is_recorded(self):
        spec = self.SPEC.read_text(encoding="utf-8")
        for token in (
            "结构化表达",
            "general-skills",
            "通用能力",
            "表达与沟通",
            "structured-expression",
            "## 导学",
            "1280×800",
            "MIN_DOMAIN_WEIGHT",
            "106",
            "107",
        ):
            self.assertIn(token, spec, token)


class HashSpreadExplanationTests(unittest.TestCase):
    """HashMap 笔记的「哈希扰动详解」小节。"""

    NOTE = (
        ROOT / "content" / "backend" / "java" / "java-collections" / "hashmap-principles.md"
    )

    @classmethod
    def setUpClass(cls):
        cls.text = cls.NOTE.read_text(encoding="utf-8")
        cls.section = cls.text[
            cls.text.index("## 哈希扰动详解"):cls.text.index("## 存放过程动画")
        ]

    def test_section_sits_between_core_points_and_put_animation(self):
        self.assertLess(self.text.index("## 核心要点"), self.text.index("## 哈希扰动详解"))
        self.assertLess(self.text.index("## 哈希扰动详解"), self.text.index("## 存放过程动画"))
        self.assertLess(self.text.index("## 存放过程动画"), self.text.index("## 手撕算法引导"))

    def test_section_covers_spread_mechanics_and_examples(self):
        for token in (
            "h ^ (h >>> 16)",
            "static final int hash(Object key)",
            ">>>",
            "为什么是无符号右移",
            "为什么是异或",
            "0x12345678",
            "0x1234444C",
            "0x00010001",
            "0x00010000",
            "0x00020002",
            "Node.hash",
            "e.hash & oldCap",
            "JDK7",
            "JDK8",
            "h >>> 20",
            "面试 30 秒答法",
            "扰动不是万能的",
        ):
            self.assertIn(token, self.section, token)

    def test_reading_route_self_test_and_faq_mention_spread(self):
        route = self.text[self.text.index("**阅读路线**"):self.text.index("## 核心要点")]
        self.assertIn("哈希扰动详解", route)
        self.assertNotIn("资深", self.text)
        self.assertGreaterEqual(self.text.count('??? question "'), 3)
        self.assertIn("为什么 `HashMap` 不直接用 `hashCode()` 算下标", self.text)
        self.assertIn("扰动为什么用 `>>>` 而不是 `>>`", self.text)
        self.assertIn("扰动能保证不冲突吗", self.text)
        self.assertIn("JDK7 和 JDK8 的扰动有什么不同", self.text)


class ImageViewerTests(unittest.TestCase):
    """内容图片预览查看器（Element UI ImageViewer 风格，见 ADR 0007）。"""

    @classmethod
    def setUpClass(cls):
        cls.js = (ROOT / "content" / "assets" / "javascripts" / "akasha-image-viewer.js").read_text(
            encoding="utf-8"
        )
        cls.css = (ROOT / "content" / "assets" / "stylesheets" / "akasha-image-viewer.css").read_text(
            encoding="utf-8"
        )
        cls.config = (ROOT / "mkdocs.yml").read_text(encoding="utf-8")

    def test_assets_are_registered(self):
        self.assertIn("assets/stylesheets/akasha-image-viewer.css", self.config)
        self.assertIn("assets/javascripts/akasha-image-viewer.js", self.config)

    def test_viewer_is_self_contained_without_third_party_dependencies(self):
        for forbidden in ("http://", "https://", "cdn.", "require(", "import ", "vue", "element-ui"):
            self.assertNotIn(forbidden, self.js, forbidden)
            self.assertNotIn(forbidden, self.css, forbidden)

    def test_viewer_covers_elementui_features(self):
        for token in (
            'role", "dialog"',
            "aria-modal",
            "Escape",
            "ArrowLeft",
            "ArrowRight",
            "wheel",
            "pointerdown",
            "setPointerCapture",
            "zoom-in",
            "zoom-out",
            "rotate-left",
            "rotate-right",
            "toggle-mode",
            "1:1",
            "prefers-reduced-motion",
            'CONTENT_SELECTOR = ".md-content__inner"',
            "preventDefault",
        ):
            self.assertIn(token, self.js, token)

    def test_viewer_style_is_modal_overlay_above_motion_layers(self):
        for token in (
            ".ak-viewer",
            "position: fixed",
            "z-index: 10000",
            "touch-action: none",
            "cursor: zoom-in",
            "prefers-reduced-motion",
            "pointer: coarse",
            "ak-viewer-open",
        ):
            self.assertIn(token, self.css, token)

    def test_adr_records_image_preview_decision(self):
        adr = (ROOT / "docs" / "adr" / "0007-image-preview-viewer.md").read_text(encoding="utf-8")
        for token in ("Element UI", "1:1", "Esc", "akasha-image-viewer.js", "第三方", "无 JavaScript"):
            self.assertIn(token, adr)


class HashmapDemoTests(unittest.TestCase):
    """HashMap 笔记内嵌的「存放过程动画」（桶与链表，见 ADR 0008）。"""

    @classmethod
    def setUpClass(cls):
        cls.js = (ROOT / "content" / "assets" / "javascripts" / "akasha-hashmap-demo.js").read_text(
            encoding="utf-8"
        )
        cls.css = (ROOT / "content" / "assets" / "stylesheets" / "akasha-hashmap-demo.css").read_text(
            encoding="utf-8"
        )
        cls.note = (
            ROOT / "content" / "backend" / "java" / "java-collections" / "hashmap-principles.md"
        ).read_text(encoding="utf-8")
        cls.config = (ROOT / "mkdocs.yml").read_text(encoding="utf-8")

    def test_demo_assets_are_registered(self):
        self.assertIn("assets/stylesheets/akasha-hashmap-demo.css", self.config)
        self.assertIn("assets/javascripts/akasha-hashmap-demo.js", self.config)

    def test_demo_is_self_contained_without_third_party_dependencies(self):
        for forbidden in ("http://", "https://", "cdn.", "require(", "import "):
            self.assertNotIn(forbidden, self.js, forbidden)
            self.assertNotIn(forbidden, self.css, forbidden)

    def test_demo_shows_buckets_and_linked_lists(self):
        for token in (
            "data-ak-hashmap-demo",
            "CAPACITY = 8",
            'key: "apple"',
            'key: "mocha"',
            "javaHash",
            "Math.imul",
            ">>> 16",
            "尾插",
            "覆盖",
            "沿链表",
            "is-enter",
            "is-probe",
            "is-update",
            "setTimeout",
        ):
            self.assertIn(token, self.js, token)

    def test_demo_controls_and_accessibility_markers(self):
        for token in ("播放", "下一步", "重置", "aria-live", "prefers-reduced-motion", "role", "aria-label"):
            self.assertIn(token, self.js, token)
        for token in (
            ".ak-hm-demo",
            "@keyframes ak-hm-node-in",
            "@keyframes ak-hm-arrow-in",
            "@keyframes ak-hm-node-update",
            "prefers-reduced-motion",
            "grid-template-columns: 1fr 1fr",
        ):
            self.assertIn(token, self.css, token)

    def test_note_embeds_animation_between_core_points_and_advanced(self):
        self.assertIn("## 存放过程动画", self.note)
        self.assertLess(self.note.index("## 核心要点"), self.note.index("## 存放过程动画"))
        self.assertLess(self.note.index("## 存放过程动画"), self.note.index("## 进阶视角"))
        self.assertIn("data-ak-hashmap-demo", self.note)
        self.assertIn("ak-hm-demo__fallback", self.note)

    def test_adr_records_hashmap_animation_decision(self):
        adr = (ROOT / "docs" / "adr" / "0008-hashmap-put-animation.md").read_text(encoding="utf-8")
        for token in ("8 个桶", "尾插", "覆盖", "prefers-reduced-motion", "[data-ak-hashmap-demo]", "akasha-hashmap-demo.js"):
            self.assertIn(token, adr)


class OnPageMarkdownTests(unittest.TestCase):
    def setUp(self):
        self.config = {"config_file_path": str(ROOT / "mkdocs.yml")}

    def _page(self, src_path):
        return SimpleNamespace(file=SimpleNamespace(src_path=src_path))

    def test_renders_map_page(self):
        result = hook.on_page_markdown("placeholder", self._page("backend/java-senior-map.md"), self.config, None)
        self.assertIn("## 地图总览", result)
        self.assertNotIn("placeholder", result)

    def test_accepts_windows_src_path(self):
        result = hook.on_page_markdown(
            "placeholder", self._page("backend\\java-senior-map.md"), self.config, None
        )
        self.assertIn("## 地图总览", result)

    def test_leaves_other_pages_untouched(self):
        other = "---\ntitle: x\n---\n\nhello"
        self.assertEqual(
            hook.on_page_markdown(other, self._page("backend/index.md"), self.config, None),
            other,
        )


if __name__ == "__main__":
    unittest.main()
