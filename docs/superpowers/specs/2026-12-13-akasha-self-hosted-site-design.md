# Akasha 知识库自建站点设计

- 日期：2026-12-13
- 状态：已与用户确认设计，待实现
- 范围：把 `content/` 构建为静态文档站，部署到 `https://akasha.ai-bong.cn`

## 1. 背景与目标

`akasha-knowledge-base` 目前只有 Markdown 内容，没有可访问的站点。本次不再使用 GitHub Pages，改为自建：用 MkDocs Material 在本地构建静态站，通过部署脚本推送到现有腾讯云服务器，由 nginx 托管。

**目标**

1. `https://akasha.ai-bong.cn` 可访问，HTTPS，纯静态。
2. 首页作为导引页：站点简介、内容入口、领域建设状态。
3. 仓库内 Markdown 内容全部上站，新增内容只需补文件与导航。
4. 一条命令完成构建、上传、切换、校验。
5. 发布可回滚，不携带任何凭据或服务器连接信息进公开仓库。

**非目标（本期不做）**

- 旧设计稿中的 Cytoscape 知识图谱、Fuse 搜索、自定义前端。
- `ai-bong.cn` 主域总导引页（主域目前无 A 记录，见第 9 节）。
- GitHub Actions 自动部署、评论、登录、访问统计。
- 内容的大规模生产与审校。

## 2. 总体架构

```text
本地仓库                              腾讯云服务器（现有）
┌─────────────────────────┐          ┌──────────────────────────────┐
│ content/**.md           │          │ nginx                         │
│ mkdocs.yml              │  build   │  akasha.ai-bong.cn :443       │
│ requirements.txt        │ ───────► │   root /var/www/akasha/current│
│ deploy/deploy.py        │  SFTP    │                               │
│ deploy/deploy.local.json│  tar.gz  │ /var/www/akasha/              │
│   （gitignored）         │          │   releases/<timestamp>/       │
└─────────────────────────┘          │   current -> releases/<latest>│
                                     │   （保留最近 3 个版本）        │
                                     └──────────────────────────────┘
```

- 构建与部署在本地完成，服务器只接收静态文件。
- 子域名解析已由 `*.ai-bong.cn` 泛解析指向服务器，无需新增 DNS 记录。
- 证书由服务器上的 certbot 单独签发，沿用现有子域名的 webroot 模式。

## 3. 仓库结构变更

```text
akasha-knowledge-base/
├── content/
│   ├── index.md                         # 新增：导引页
│   ├── ai/claude-code-context-and-rules.md
│   └── database/vector-database.md      # 由根目录 vector-database/ 迁入
├── mkdocs.yml                           # 新增
├── requirements.txt                     # 新增
├── deploy/
│   ├── deploy.py                        # 新增：构建 + 上传 + 切换
│   ├── deploy.example.json              # 新增：连接配置模板
│   ├── deploy.local.json                # 本地填写，gitignore
│   ├── nginx/akasha.ai-bong.cn.http.conf # 新增：开通期仅 80 端口模板
│   ├── nginx/akasha.ai-bong.cn.conf     # 新增：完整 vhost 模板
│   └── README.md                        # 新增：一次性开通与发布说明
├── docs/superpowers/specs/              # 设计文档
├── _site/                               # 构建产物，gitignore
└── README.md                            # 更新站点地址与使用说明
```

迁移后删除空的 `vector-database/` 目录；`content/` 下其他领域目录保留 `.gitkeep`，暂不进导航。

## 4. 站点与内容

### 4.1 `mkdocs.yml`

核心配置：

```yaml
site_name: Akasha 知识库
site_description: 按领域组织的个人技术知识库
site_url: https://akasha.ai-bong.cn/
docs_dir: content
site_dir: _site
use_directory_urls: true

theme:
  name: material
  language: zh
  features:
    - navigation.sections
    - navigation.top
    - search.suggest
    - search.highlight
    - content.code.copy

plugins:
  - search:
      lang: zh

nav:
  - 首页: index.md
  - 人工智能:
      - Claude Code 上下文装配与规则系统: ai/claude-code-context-and-rules.md
  - 数据库:
      - 向量数据库: database/vector-database.md
```

- 启用明暗双主题切换，跟随系统偏好。
- Markdown 扩展：`admonition`、`attr_list`、`def_list`、`tables`、`toc.permalink`、`pymdownx.highlight`、`pymdownx.superfences`、`pymdownx.details`。
- 中文搜索依赖 Material 的 `search.lang: zh`；实现时用「渐进式披露」「向量」等关键词验证，若分词不可用再补分词插件。

### 4.2 导引页 `content/index.md`

- 一句话定位与站点说明。
- 「开始阅读」：链接到人工智能、数据库两篇现有笔记。
- 领域状态表：前端、后端、数据库、业务、运维、架构、算法、人工智能，标注「已有内容 / 待建设」。
- 编写原则：只写真实存在的内容，不虚构条目。

### 4.3 依赖

`requirements.txt` 锁定：

```text
mkdocs==1.6.1
mkdocs-material==9.8.2
paramiko==5.0.0
```

本地建议用 `.venv` 安装；`deploy.py` 使用运行它的 Python 解释器调用 `python -m mkdocs build`，并通过 paramiko 完成 SFTP 上传与远端命令。`paramiko` 只服务于部署，站点构建本身不需要它。

## 5. 服务器与 nginx

### 5.1 目录布局

```text
/var/www/akasha/
├── releases/
│   ├── 20261213-153000/
│   └── 20261213-160000/
└── current -> releases/20261213-160000
```

- `/var/www/akasha` 及子目录归部署用户所有，nginx 只读。
- nginx root 指向 `/var/www/akasha/current`。
- 切换软链放在新版本完整解压之后，失败不会影响线上。

### 5.2 vhost

模板 `deploy/nginx/akasha.ai-bong.cn.conf`，沿用现有站点风格：

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name akasha.ai-bong.cn;

    location ^~ /.well-known/acme-challenge/ {
        root /var/www/letsencrypt;
        default_type text/plain;
        try_files $uri =404;
    }

    location / { return 301 https://akasha.ai-bong.cn$request_uri; }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name akasha.ai-bong.cn;

    ssl_certificate /etc/letsencrypt/live/akasha.ai-bong.cn/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/akasha.ai-bong.cn/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    root /var/www/akasha/current;
    index index.html;
    charset utf-8;
    server_tokens off;

    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Strict-Transport-Security "max-age=31536000" always;

    location / {
        try_files $uri $uri/ $uri.html =404;
    }

    error_page 404 /404.html;
}
```

- 静态资源缓存：按 MkDocs 实际产物路径配置，CSS/JS/图片可设长缓存，HTML 保持 `no-cache`。
- 不添加严格 CSP，避免 Material 的内联主题脚本被拦截；保留基础安全头。
- 不修改现有其他 vhost。

### 5.3 一次性开通步骤

1. SSH 登录服务器（连接信息从本地 AI-Server 部署配置获取，不写入本仓库）。
2. 备份 `/etc/nginx` 到 `/etc/nginx/backups/akasha-<时间戳>/`。
3. 创建 `/var/www/akasha/releases`，属主为部署用户。
4. 写入仅 80 端口的 vhost（`deploy/nginx/akasha.ai-bong.cn.http.conf`），`nginx -t` 通过后 reload。
5. `sudo certbot certonly --webroot -w /var/www/letsencrypt -d akasha.ai-bong.cn` 签发证书。
6. 写入完整 443 vhost，`nginx -t` 通过后 reload。
7. `curl -I https://akasha.ai-bong.cn/` 验证 200。

## 6. 部署脚本

### 6.1 连接配置

`deploy/deploy.local.json`（gitignored）：

```json
{
  "host": "<server-host>",
  "port": 22,
  "user": "<deploy-user>",
  "key": "<path-to-private-key>",
  "remote_root": "/var/www/akasha",
  "site_url": "https://akasha.ai-bong.cn/"
}
```

仓库只提交 `deploy.example.json`，字段值全部为占位符。真实主机、端口、用户名、密钥路径不进公开仓库。

### 6.2 执行流程

`python deploy/deploy.py`：

1. 读取并校验本地配置；密钥文件不存在则直接失败。
2. 在仓库根目录执行 `python -m mkdocs build --strict`。
3. 将 `_site/` 打包为 tar.gz。
4. 单次 SSH 连接，SFTP 上传到服务器临时目录。
5. 远端解压到 `/var/www/akasha/releases/<时间戳>/`，切换 `current` 软链，只保留最近 3 个版本（含当前）。
6. 删除临时包，本地请求 `site_url` 校验返回 200。
7. 任一步失败即非零退出；`current` 保持原版本，不自动重试连接（避免触发 fail2ban）。

支持 `--skip-build` 复用已有 `_site/`，便于排查上传问题；默认总是重新构建。

## 7. 安全

- 公开仓库只含占位配置，不含服务器地址、SSH 端口、用户名、密钥路径。
- 私钥仅存于本机 `~/.ssh`，通过本地配置引用。
- 站点只读、无用户数据；HTTPS + HSTS。
- 部署脚本连接失败不重试；nginx 改动前备份、`nginx -t` 通过才 reload。
- 服务器上保留最近 3 个 release，回滚只需把 `current` 指回旧目录。

## 8. 验证与验收

**本地**

1. `python -m mkdocs build --strict` 通过，无警告。
2. `_site/index.html`、两篇笔记页面、`404.html`、搜索索引均生成。
3. 搜索索引包含中文关键词，站内搜索可命中「渐进式披露」「向量」。
4. 页面内图片 `assets/claude-code-four-concepts.png` 正常引用。

**线上**

1. `https://akasha.ai-bong.cn/` 返回 200，证书有效。
2. `http://akasha.ai-bong.cn/` 301 到 HTTPS。
3. 首页导引链接、两篇笔记、图片、搜索均可用。
4. 不存在的路径返回 404 页面。
5. `dl.ai-bong.cn`、`share.ai-bong.cn` 等现有站点在 nginx reload 后仍正常。
6. 连续执行两次部署均成功；`releases/` 保留数量符合预期。

## 9. 风险与回滚

| 风险 | 对策 |
|---|---|
| 中文搜索分词不可用 | 先用 `search.lang: zh` 验证；不可用则加中文分词插件或改为按字索引 |
| 证书签发失败 | 先确认 80 端口 ACME 路径可访问；证书未签成前不写 443 vhost |
| nginx 改动影响现有站点 | 改动前备份，`nginx -t` 通过才 reload；reload 后回归现有子域名 |
| 部署中断留下半成品 | 新版本解压完成前不切 `current`；旧 release 保留 |
| 公开仓库泄露运维信息 | 连接配置 gitignored，示例文件只放占位符 |
| fail2ban 封禁 | 部署脚本单次连接、失败即停，不循环重试 |

**回滚**：SSH 执行 `ln -sfn /var/www/akasha/releases/<上一个版本> /var/www/akasha/current`，无需重新构建。

## 10. 后续演进

- 主域 `ai-bong.cn` 补 A 记录后，可做主域总导引页，链接 `akasha` 与其他子站。
- 内容规模增长后，再评估旧设计稿中的知识图谱与自定义搜索。
- 若需要 push 即发布，再单独设计 GitHub Actions + 部署密钥方案。
