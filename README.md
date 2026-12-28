# akasha-knowledge-base

<p align="center">
  <img src="docs/poster/akasha-poster.png" alt="Akasha 知识图谱海报，八个知识门类环绕阿卡夏星图" width="720">
</p>

Akasha 个人知识库工程。以领域、主题、知识点组织内容，用知识图谱连接知识点。

## 站点

线上地址：<https://akasha.ai-bong.cn/>。站点由 MkDocs Material 构建，`content/` 是唯一内容源。

## 本地预览

```bash
python -m venv .venv
source .venv/Scripts/activate  # Windows Git Bash
# Linux/macOS: source .venv/bin/activate
python -m pip install -r requirements.txt
python -m mkdocs serve
```

## 字体子集

站点自托管 `JetBrains Mono`（拉丁、数字与代码）与 `Noto Sans SC`（中文）两款可变字体子集，源文件、许可证与生成结果在 `content/assets/fonts/`，不引用 Google Fonts 等外部 CDN。调整子集覆盖范围或同步新增字符后，运行：

```bash
python -m pip install fonttools brotli
python scripts/subset_fonts.py
```

脚本会把源字体缓存到 `.cache/fonts/`（已 gitignore）并按 SHA-256 校验，生成新的 `woff2` 与许可证副本。布局、字体与 14px 字号决策见 `docs/adr/0006-full-bleed-layout-programmer-fonts-14px.md`。

## 发布

```bash
cp deploy/deploy.example.json deploy/deploy.local.json
```

先在 `deploy/deploy.local.json` 填写服务器连接信息（该文件不提交），然后运行：

```bash
python deploy/deploy.py
```

脚本会执行严格构建、上传并原子切换 `/var/www/akasha/current`，最后校验线上返回 200。

## 领域

前端、后端、数据库、业务、运维、架构、算法、人工智能。

## 海报源文件

海报的矢量文件在 `docs/poster/akasha-poster.svg`。生成脚本在 `docs/poster/make_poster.py`，在仓库根目录运行 `python docs/poster/make_poster.py` 可重新生成 SVG。

## 目录结构

```text
.
├── content/             # 知识内容，按大门类分目录
│   ├── index.md         # 站点导引页
│   ├── frontend/        # 前端
│   ├── backend/         # 后端
│   ├── database/        # 数据库
│   ├── business/        # 业务
│   ├── ops/             # 运维
│   ├── architecture/    # 架构
│   ├── algorithm/       # 算法
│   └── ai/              # 人工智能
├── deploy/              # 构建与部署脚本、nginx 模板
├── docs/
│   ├── poster/          # 海报源文件与生成脚本
│   └── superpowers/     # 设计与实施文档
├── hooks/               # MkDocs 构建钩子
├── overrides/           # 模板覆盖（自托管字体 preload）
├── scripts/             # 字体子集生成脚本
├── tests/               # 单元测试
├── mkdocs.yml           # 站点配置
├── requirements.txt     # Python 依赖
└── README.md
```
