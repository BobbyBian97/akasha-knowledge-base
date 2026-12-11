# akasha-knowledge-base

<p align="center">
  <img src="docs/poster/akasha-poster.png" alt="Akasha 知识图谱海报，八个知识门类环绕阿卡夏星图" width="720">
</p>

Akasha 个人知识库工程。以领域、主题、知识点组织内容，用知识图谱连接知识点。

## 领域

前端、后端、数据库、业务、运维、架构、算法、人工智能。

## 海报源文件

海报的矢量文件在 `docs/poster/akasha-poster.svg`。生成脚本在 `docs/poster/make_poster.py`，在仓库根目录运行 `python docs/poster/make_poster.py` 可重新生成 SVG。

## 目录结构

```text
.
├── content/             # 知识内容，按大门类分目录
│   ├── frontend/        # 前端
│   ├── backend/         # 后端
│   ├── database/        # 数据库
│   ├── business/        # 业务
│   ├── ops/             # 运维
│   ├── architecture/    # 架构
│   ├── algorithm/       # 算法
│   └── ai/              # 人工智能
├── docs/
│   └── poster/          # 海报源文件与生成脚本
├── vector-database/     # 向量数据库笔记
└── README.md
```
