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
        self.assertEqual(len(domains), 9)
        nodes = [node for domain in domains for topic in domain["topics"] for node in topic["nodes"]]
        self.assertEqual(len(nodes), 105)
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
        self.assertIn("| | **合计** | **30** | **105** |", self.markdown)
        for domain in self.data["domains"]:
            self.assertIn(f"{{#domain-{domain['id']}}}", self.markdown)
            for topic in domain["topics"]:
                self.assertIn(f"{{#topic-{topic['id']}}}", self.markdown)
                for node in topic["nodes"]:
                    self.assertIn(f'<span id="{node["id"]}"></span>', self.markdown)

    def test_map_page_has_sticky_chips_and_chapter_kickers(self):
        self.assertIn('<nav class="ak-mapnav"', self.markdown)
        self.assertEqual(self.markdown.count('class="ak-mapnav__chip"'), 9)
        self.assertEqual(self.markdown.count('class="ak-chapter__kicker"'), 9)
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
        self.assertEqual(len(nodes), 105)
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
        self.assertEqual(len(notes), 105)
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
