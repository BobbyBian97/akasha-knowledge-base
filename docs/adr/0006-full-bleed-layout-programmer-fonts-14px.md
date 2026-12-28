# 全宽贴边布局、程序员字体与 14px 阅读基线

站点使用面向程序员的固定字体栈与 14px 阅读基线，并把 Material 默认的居中有限宽度布局改为全宽贴边布局。

## 布局决定

- 取消 Material `.md-grid` 的 `61rem` 居中上限：header、tabs、主体与 footer 全部撑满视口，共用左右各 `1.25rem`（`--ak-shell-pad`）的外边距，使 logo、搜索框、页脚与两侧栏对齐。
- 左侧导航栏宽 `14rem`（`--ak-sidebar-left`）贴靠屏幕左边，右侧目录栏宽 `12.1rem`（`--ak-sidebar-right`）贴靠屏幕右边，两栏外侧各留 `1.25rem` 内边距。
- 中间列用 flex 填满两侧栏之间；正文在中间列内居中并保留可读上限：笔记 `760px`、地图 `1240px`、首页 `1320px`。地图页原先额外的 `.md-main__inner { max-width: 80rem }` 一并移除。
- 保留 Material 断点：≥ 76.25em（1220px）左栏常驻、60–76.25em 仅右侧目录、更窄两者收起为抽屉/单列。

## 字体决定

- 全站字体栈为 `"JetBrains Mono", "Noto Sans SC", …系统无衬线回退`：英文、数字、符号与代码使用 JetBrains Mono，中文由 Noto Sans SC 补齐；标题、正文、导航、表格、卡片、技能树与提示统一使用这一套，不再使用衬线字体或回退到宋体。
- 两款字体（OFL 1.1）以可变字体 `woff2` 形式自托管在 `content/assets/fonts/`，单族一个文件，覆盖 `wght` 400–700 的实际使用字重，不单独制作斜体；通过 `font-display: swap` 与模板 `overrides/main.html` 中的 preload 加载。
- 子集由 `scripts/subset_fonts.py` 生成：覆盖 GB2312 一级常用字 3755 字、ASCII、常用标点/符号区块及当前站内出现的全部字符（共约 5500 个码位）；不在子集中的罕见字回退系统无衬线字体。源字体与许可证下载到 `.cache/fonts/`（已 gitignore），按 SHA-256 校验；许可证文件随字体一同提交。
- 不引用 Google Fonts 等外部字体 CDN：中国大陆访问不稳定，且站点此前已约定不依赖第三方资源。

## 字号决定

- 全站字体大小使用固定 `px`，不再随 Material 根字号（125% / 137.5% / 150%）等比放大；在 `:root` 中定义 `--ak-fs-micro/small/ui/body/h3/h2/h1` 一组令牌。
- 正文、列表、引用 `14px`，行高 `1.8`；表格、代码、左侧导航与右侧目录 `13px`，表头 `12px`；标题 H1 `30–34px`、H2 `22px`、H3 `16px`、H4 `14px`。
- 首页技能树 SVG 内的字号随字体栈切换后单独微调（舞台最大宽度 `880px`），不机械等比缩小。

## Considered Options

- **保留 61rem 居中布局，只让主体贴边**：宽屏两侧留白仍然很大，且 header/tabs/footer 与贴边侧栏错位。放弃。
- **正文完全铺满中间列**：14px 下 1920px 屏幕一行约 80 个汉字，阅读负担过重。放弃，改为中间列展开 + 正文可读上限。
- **继续使用系统字体或外部字体 CDN**：系统字体在 Windows 上会把标题回退到宋体，各系统表现不一；外部 CDN 在目标网络不稳定。放弃，改为站内自托管子集。
- **全站等宽或仅修改代码字体**：全站等宽削弱长文阅读；只改代码字体满足不了「整个网站字体更适合程序员」的目标。放弃。

## Consequences

- 以后新增笔记若出现子集未覆盖的罕见字，这些字会回退到系统字体；需要时重新运行 `python scripts/subset_fonts.py` 并提交更新后的 `woff2`。调整本机字体源由 `.cache/fonts/` 缓存，不会污染仓库。
- 新增页面或组件应使用 `--ak-font-sans` / `--ak-font-mono` 与 `--ak-fs-*` 令牌；新增布局应使用 `--ak-shell-pad` 与侧栏宽度令牌，避免再次出现居中网格或 rem 字号回潮。
- `tests/test_skill_map.py` 中的 `TypographyAndLayoutTests` 会检查字体文件、许可证、无外链字体、全宽布局规则、14px 基线与 ADR 0006，防止回退。
