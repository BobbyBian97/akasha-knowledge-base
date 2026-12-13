# Akasha 知识库自建站点实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 `content/` 构建为 MkDocs Material 静态站，发布到 `https://akasha.ai-bong.cn`。

**Architecture:** 本地用 MkDocs 构建，`deploy/deploy.py` 通过 paramiko 将产物打包上传到现有腾讯云服务器，解压到 `/var/www/akasha/releases/<时间戳>/` 并原子切换 `current` 软链；nginx 直接托管静态文件，certbot 单独签发子域名证书。

**Tech Stack:** MkDocs 1.6.1、MkDocs Material 9.8.2、paramiko 5.0.0、nginx、certbot。

**Spec:** `docs/superpowers/specs/2026-12-13-akasha-self-hosted-site-design.md`

## Global Constraints

- 站点地址固定为 `https://akasha.ai-bong.cn/`；`docs_dir: content`，`site_dir: _site`，`use_directory_urls: true`。
- 版本锁定：`mkdocs==1.6.1`、`mkdocs-material==9.8.2`、`paramiko==5.0.0`。
- 构建必须通过 `python -m mkdocs build --strict`，有警告即失败。
- 公开仓库不得出现服务器地址、SSH 端口、用户名、密钥路径；真实连接信息只写入 `deploy/deploy.local.json`，该文件必须在 `.gitignore` 中。
- 不修改 `ai-bong.cn` 的 DNS 记录（`*.ai-bong.cn` 泛解析已指向服务器），不申请通配符证书。
- 只新增 `akasha.ai-bong.cn` 的 vhost，不修改 `dl / share / rk / mobile` 等现有站点。
- nginx 改动前必须备份；`nginx -t` 通过后才允许 reload。
- 部署脚本连接失败只报错退出，不自动重试（服务器启用 fail2ban）。
- 线上保留最近 3 个 release（含当前），切换 `current` 前不得删除旧版本。
- 所有提交直接落在 `main` 分支（个人仓库，当前工作流如此）。

---

## 文件结构

```text
content/
├── index.md                              # 导引页
├── ai/claude-code-context-and-rules.md   # 已有内容
└── database/vector-database.md           # 由根目录迁入

mkdocs.yml                                # 站点配置
requirements.txt                          # 依赖锁定
.gitignore                                # 忽略 _site/.venv/deploy.local.json

deploy/
├── deploy.py                             # 构建 + 上传 + 切换
├── deploy.example.json                   # 连接配置模板（占位符）
├── nginx/akasha.ai-bong.cn.http.conf     # 开通期 HTTP-only vhost
├── nginx/akasha.ai-bong.cn.conf          # 完整 HTTPS vhost
└── README.md                             # 一次性开通与发布说明

tests/
└── test_deploy.py                        # 部署脚本单元测试
```

---

### Task 1: 内容迁移与导引页

**Files:**
- Move: `vector-database/vector-database.md` → `content/database/vector-database.md`
- Create: `content/index.md`
- Modify: `content/ai/claude-code-context-and-rules.md`（上一轮嵌套列表调整，随本任务提交）
- Modify: `README.md:19-34`（目录结构）

**Interfaces:**
- Produces: `content/index.md`、`content/database/vector-database.md`，供 Task 2 的 `nav` 引用。

- [ ] **Step 1: 确认当前工作区状态**

Run: `git status --short`
Expected: 显示 `M content/ai/claude-code-context-and-rules.md` 和 `?? vector-database/`。

- [ ] **Step 2: 迁移向量数据库笔记**

```bash
mkdir -p content/database
mv vector-database/vector-database.md content/database/vector-database.md
rmdir vector-database
```

- [ ] **Step 3: 创建导引页**

Create `content/index.md`:

```markdown
# Akasha 知识库

按领域组织的个人技术知识库。内容以 Markdown 维护，构建后发布在
[akasha.ai-bong.cn](https://akasha.ai-bong.cn/)。

## 开始阅读

- [Claude Code 上下文装配与规则系统](ai/claude-code-context-and-rules.md)
- [向量数据库](database/vector-database.md)

## 领域状态

| 领域 | 状态 | 当前内容 |
|---|---|---|
| 人工智能 | 已有内容 | Claude Code 上下文装配与规则系统 |
| 数据库 | 已有内容 | 向量数据库 |
| 前端 | 待建设 | — |
| 后端 | 待建设 | — |
| 业务 | 待建设 | — |
| 运维 | 待建设 | — |
| 架构 | 待建设 | — |
| 算法 | 待建设 | — |
```

- [ ] **Step 4: 更新 README 目录结构**

将 `README.md` 第 19-34 行的目录树替换为：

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
├── docs/
│   └── poster/          # 海报源文件与生成脚本
└── README.md
```

- [ ] **Step 5: 校验内容结构**

Run:

```bash
python -I - <<'EOF'
from pathlib import Path

root = Path(".")
assert (root / "content/index.md").is_file()
assert (root / "content/database/vector-database.md").is_file()
assert not (root / "vector-database").exists()
for rel in [
    "content/ai/claude-code-context-and-rules.md",
    "content/ai/assets/claude-code-four-concepts.png",
]:
    assert (root / rel).is_file(), rel
print("content structure OK")
EOF
```

Expected: 输出 `content structure OK`。

- [ ] **Step 6: 提交**

```bash
git add content README.md
git commit -m "docs: move vector database note and add site index"
```

Expected: 提交包含新增 `content/index.md`、迁移后的 `content/database/vector-database.md`，以及 `README.md` 和 AI 笔记的修改。

---

### Task 2: MkDocs 配置与本地构建

**Files:**
- Create: `requirements.txt`
- Create: `mkdocs.yml`
- Modify: `.gitignore`
- Test: `_site/`（构建产物，不提交）

**Interfaces:**
- Consumes: Task 1 的 `content/index.md` 与两篇笔记。
- Produces: `_site/` 静态产物，供 Task 3 的部署脚本打包。

- [ ] **Step 1: 写依赖文件**

Create `requirements.txt`:

```text
mkdocs==1.6.1
mkdocs-material==9.8.2
paramiko==5.0.0
```

- [ ] **Step 2: 写 MkDocs 配置**

Create `mkdocs.yml`:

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
  palette:
    - media: "(prefers-color-scheme: light)"
      scheme: default
      primary: indigo
      accent: indigo
      toggle:
        icon: material/brightness-7
        name: 切换到深色模式
    - media: "(prefers-color-scheme: dark)"
      scheme: slate
      primary: indigo
      accent: indigo
      toggle:
        icon: material/brightness-4
        name: 切换到浅色模式

plugins:
  - search:
      lang: zh

markdown_extensions:
  - admonition
  - attr_list
  - def_list
  - tables
  - toc:
      permalink: true
  - pymdownx.highlight:
      anchor_linenums: true
  - pymdownx.superfences
  - pymdownx.details

nav:
  - 首页: index.md
  - 人工智能:
      - Claude Code 上下文装配与规则系统: ai/claude-code-context-and-rules.md
  - 数据库:
      - 向量数据库: database/vector-database.md
```

- [ ] **Step 3: 更新 .gitignore**

在 `.gitignore` 末尾追加：

```gitignore
# MkDocs
_site/
.venv/

# 本地部署配置
deploy/deploy.local.json
```

- [ ] **Step 4: 创建虚拟环境并安装依赖**

Run:

```bash
python -m venv .venv
source .venv/Scripts/activate
python -m pip install -r requirements.txt
```

Expected: 安装成功；`python -m mkdocs --version` 显示 `mkdocs, version 1.6.1`。

- [ ] **Step 5: 严格构建**

Run: `python -m mkdocs build --strict`
Expected: 退出码 0，无 WARNING/ERROR。

- [ ] **Step 6: 校验构建产物与中文搜索索引**

Run:

```bash
python -I - <<'EOF'
import json
from pathlib import Path

site = Path("_site")
expected = [
    "index.html",
    "ai/claude-code-context-and-rules/index.html",
    "database/vector-database/index.html",
    "ai/assets/claude-code-four-concepts.png",
    "404.html",
    "search/search_index.json",
]
for rel in expected:
    path = site / rel
    assert path.is_file(), rel

index = json.loads((site / "search/search_index.json").read_text(encoding="utf-8"))
searchable = json.dumps(index, ensure_ascii=False)
assert "向量" in searchable
assert "渐进" in searchable
print("site artifacts OK")
EOF
```

Expected: 输出 `site artifacts OK`。若搜索索引不含中文关键词，记录实际内容并在本任务内调整 `plugins.search.lang`，不要留到部署后再修。

- [ ] **Step 7: 提交**

```bash
git add requirements.txt mkdocs.yml .gitignore
git commit -m "build: add MkDocs Material site config"
```

---

### Task 3: 部署脚本与单元测试

**Files:**
- Create: `tests/test_deploy.py`
- Create: `deploy/deploy.py`
- Create: `deploy/deploy.example.json`

**Interfaces:**
- Consumes: `_site/`（Task 2）。
- Produces:
  - `deploy.load_config(path: Path) -> dict`
  - `deploy.build_site(root: Path) -> None`
  - `deploy.make_archive(site_dir: Path, archive_path: Path) -> None`
  - `deploy.remote_deploy_command(config: dict, timestamp: str) -> str`
  - `deploy.deploy_archive(config: dict, archive_path: Path, timestamp: str) -> None`
  - `deploy.smoke_check(url: str) -> None`
  - `deploy.KEEP_RELEASES = 3`

- [ ] **Step 1: 写失败的测试**

Create `tests/test_deploy.py`:

```python
import json
import tarfile
import tempfile
import unittest
from pathlib import Path

from deploy import deploy


class LoadConfigTests(unittest.TestCase):
    def _write_config(self, path: Path, **overrides) -> None:
        data = {
            "host": "example.com",
            "port": 22,
            "user": "deploy",
            "key": str(path.parent / "id_test"),
            "remote_root": "/var/www/akasha",
            "site_url": "https://akasha.example.com/",
        }
        data.update(overrides)
        path.write_text(json.dumps(data), encoding="utf-8")

    def test_rejects_missing_fields(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            config_path = Path(tmp) / "deploy.local.json"
            config_path.write_text(json.dumps({"host": "example.com"}), encoding="utf-8")
            with self.assertRaises(SystemExit):
                deploy.load_config(config_path)

    def test_rejects_missing_key_file(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            config_path = Path(tmp) / "deploy.local.json"
            self._write_config(config_path)
            with self.assertRaises(SystemExit):
                deploy.load_config(config_path)

    def test_accepts_valid_config(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            config_path = Path(tmp) / "deploy.local.json"
            self._write_config(config_path)
            (Path(tmp) / "id_test").write_text("dummy", encoding="utf-8")
            config = deploy.load_config(config_path)
            self.assertEqual(config["host"], "example.com")
            self.assertTrue(Path(config["key"]).is_absolute())


class MakeArchiveTests(unittest.TestCase):
    def test_archive_contains_site_files_with_posix_paths(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            site = Path(tmp) / "_site"
            (site / "assets").mkdir(parents=True)
            (site / "index.html").write_text("<h1>ok</h1>", encoding="utf-8")
            (site / "assets" / "x.txt").write_text("x", encoding="utf-8")
            archive = Path(tmp) / "site.tar.gz"
            deploy.make_archive(site, archive)
            with tarfile.open(archive, "r:gz") as tar:
                names = set(tar.getnames())
            self.assertEqual(names, {"index.html", "assets/x.txt"})

    def test_requires_index_html(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            site = Path(tmp) / "_site"
            site.mkdir()
            with self.assertRaises(SystemExit):
                deploy.make_archive(site, Path(tmp) / "site.tar.gz")


class RemoteCommandTests(unittest.TestCase):
    def test_switches_symlink_and_keeps_three_releases(self) -> None:
        config = {"remote_root": "/var/www/akasha"}
        command = deploy.remote_deploy_command(config, "20261213-160000")
        self.assertIn("/var/www/akasha/releases/20261213-160000", command)
        self.assertIn(
            "ln -sfn /var/www/akasha/releases/20261213-160000 /var/www/akasha/current",
            command,
        )
        self.assertIn("tail -n +4", command)
```

- [ ] **Step 2: 运行测试确认失败**

Run: `python -m unittest discover -s tests -v`
Expected: FAIL，报 `ModuleNotFoundError: No module named 'deploy'` 或缺少 `load_config`。

- [ ] **Step 3: 实现部署脚本**

Create `deploy/deploy.py`:

```python
#!/usr/bin/env python3
"""Build the Akasha site and deploy it to the Tencent server."""
from __future__ import annotations

import argparse
import json
import shlex
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.request
from pathlib import Path

import paramiko

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CONFIG = Path(__file__).resolve().parent / "deploy.local.json"
REQUIRED_FIELDS = ("host", "port", "user", "key", "remote_root", "site_url")
KEEP_RELEASES = 3


def load_config(path: Path) -> dict:
    if not path.is_file():
        raise SystemExit(f"配置文件不存在: {path}")
    data = json.loads(path.read_text(encoding="utf-8"))
    missing = [field for field in REQUIRED_FIELDS if not data.get(field)]
    if missing:
        raise SystemExit(f"配置缺少字段: {', '.join(missing)}")
    key = Path(data["key"]).expanduser()
    if not key.is_file():
        raise SystemExit(f"SSH 私钥不存在: {key}")
    data["key"] = str(key)
    data["port"] = int(data["port"])
    return data


def build_site(root: Path) -> None:
    command = [sys.executable, "-m", "mkdocs", "build", "--strict"]
    try:
        subprocess.run(command, cwd=root, check=True)
    except subprocess.CalledProcessError as exc:
        raise SystemExit(f"构建失败 (exit {exc.returncode})") from exc


def make_archive(site_dir: Path, archive_path: Path) -> None:
    if not (site_dir / "index.html").is_file():
        raise SystemExit(f"构建产物缺少 index.html: {site_dir}")
    with tarfile.open(archive_path, "w:gz") as tar:
        for item in sorted(site_dir.rglob("*")):
            if item.is_file():
                tar.add(item, arcname=item.relative_to(site_dir).as_posix())


def remote_deploy_command(config: dict, timestamp: str) -> str:
    root = config["remote_root"].rstrip("/")
    release = f"{root}/releases/{timestamp}"
    remote_archive = f"/tmp/akasha-{timestamp}.tar.gz"
    return "\n".join(
        [
            "set -e",
            f"mkdir -p {shlex.quote(release)}",
            f"tar -xzf {shlex.quote(remote_archive)} -C {shlex.quote(release)}",
            f"ln -sfn {shlex.quote(release)} {shlex.quote(root + '/current')}",
            f"rm -f {shlex.quote(remote_archive)}",
            f"cd {shlex.quote(root + '/releases')}",
            f"ls -1dt */ | tail -n +{KEEP_RELEASES + 1} | xargs -r rm -rf",
        ]
    )


def deploy_archive(config: dict, archive_path: Path, timestamp: str) -> None:
    key = paramiko.RSAKey.from_private_key_file(config["key"])
    client = paramiko.SSHClient()
    client.load_system_host_keys()
    client.set_missing_host_key_policy(paramiko.RejectPolicy())
    try:
        client.connect(
            config["host"],
            port=config["port"],
            username=config["user"],
            pkey=key,
            timeout=15,
        )
        sftp = client.open_sftp()
        try:
            sftp.put(str(archive_path), f"/tmp/akasha-{timestamp}.tar.gz")
        finally:
            sftp.close()
        _, stdout, stderr = client.exec_command(
            remote_deploy_command(config, timestamp), timeout=120
        )
        output = stdout.read().decode("utf-8", "replace")
        error = stderr.read().decode("utf-8", "replace")
        code = stdout.channel.recv_exit_status()
        if code != 0:
            raise SystemExit(f"远端部署失败 (exit {code}): {error.strip() or output.strip()}")
    except (paramiko.SSHException, OSError) as exc:
        raise SystemExit(f"SSH 部署失败: {exc}") from exc
    finally:
        client.close()


def smoke_check(url: str) -> None:
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "akasha-deploy/1.0", "Cache-Control": "no-cache"},
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            if response.status != 200:
                raise SystemExit(f"站点校验失败: HTTP {response.status}")
    except OSError as exc:
        raise SystemExit(f"站点校验失败: {exc}") from exc


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG)
    parser.add_argument("--skip-build", action="store_true", help="复用已有 _site/")
    args = parser.parse_args()

    config = load_config(args.config)
    if not args.skip_build:
        build_site(ROOT)

    timestamp = time.strftime("%Y%m%d-%H%M%S")
    with tempfile.TemporaryDirectory() as tmp:
        archive = Path(tmp) / f"akasha-{timestamp}.tar.gz"
        make_archive(ROOT / "_site", archive)
        deploy_archive(config, archive, timestamp)

    smoke_check(config["site_url"])
    print(f"已发布: {config['site_url']}")


if __name__ == "__main__":
    main()
```

- [ ] **Step 4: 写连接配置模板**

Create `deploy/deploy.example.json`:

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

- [ ] **Step 5: 运行测试确认通过**

Run: `python -m unittest discover -s tests -v`
Expected: 6 个测试全部 PASS。

- [ ] **Step 6: 校验命令行入口**

Run: `python deploy/deploy.py --help`
Expected: 显示 `--config` 与 `--skip-build` 参数，退出码 0。

- [ ] **Step 7: 提交**

```bash
git add tests/test_deploy.py deploy/deploy.py deploy/deploy.example.json
git commit -m "feat: add build and deploy script"
```

---

### Task 4: nginx 模板与部署说明

**Files:**
- Create: `deploy/nginx/akasha.ai-bong.cn.http.conf`
- Create: `deploy/nginx/akasha.ai-bong.cn.conf`
- Create: `deploy/README.md`

**Interfaces:**
- Consumes: 无。
- Produces: 两个 vhost 模板，Task 5 上传到服务器。

- [ ] **Step 1: 写开通期 HTTP-only 模板**

Create `deploy/nginx/akasha.ai-bong.cn.http.conf`:

```nginx
# akasha.ai-bong.cn - bootstrap config, used only before the certificate exists.
server {
    listen 80;
    listen [::]:80;
    server_name akasha.ai-bong.cn;
    server_tokens off;
    charset utf-8;

    location ^~ /.well-known/acme-challenge/ {
        root /var/www/letsencrypt;
        default_type text/plain;
        try_files $uri =404;
    }

    location / { return 301 https://akasha.ai-bong.cn$request_uri; }
}
```

- [ ] **Step 2: 写完整 HTTPS 模板**

Create `deploy/nginx/akasha.ai-bong.cn.conf`:

```nginx
# akasha.ai-bong.cn - static knowledge base served from /var/www/akasha/current.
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

    location ~* \.(?:css|js|svg|png|jpg|jpeg|gif|webp|woff2?)$ {
        expires 30d;
        try_files $uri =404;
    }

    location / {
        try_files $uri $uri/ $uri.html =404;
    }

    error_page 404 /404.html;
}
```

- [ ] **Step 3: 写部署说明**

Create `deploy/README.md`:

````markdown
# 部署说明

站点：<https://akasha.ai-bong.cn/>，静态文件目录：`/var/www/akasha/current`。

## 本地准备

```bash
python -m venv .venv
source .venv/Scripts/activate
python -m pip install -r requirements.txt
cp deploy/deploy.example.json deploy/deploy.local.json
```

在 `deploy/deploy.local.json` 填入真实连接信息。该文件已被 gitignore，**不要提交**。

## 日常发布

```bash
python deploy/deploy.py
```

脚本依次执行：`mkdocs build --strict` → 打包 `_site/` → SFTP 上传 → 解压到新 release → 切换 `current` → 删除旧 release（保留最近 3 个）→ 校验线上 200。

## 一次性开通

1. 备份：`sudo mkdir -p /etc/nginx/backups && sudo tar -czf /etc/nginx/backups/akasha-$(date +%Y%m%d-%H%M%S).tar.gz --exclude=nginx/backups -C /etc nginx`
2. 目录：`sudo mkdir -p /var/www/akasha/releases && sudo chown -R "$(id -un):$(id -gn)" /var/www/akasha`
3. 上传 `akasha.ai-bong.cn.http.conf` 到 `/etc/nginx/sites-available/akasha-ai-bong`，软链到 `sites-enabled`，`sudo nginx -t && sudo systemctl reload nginx`
4. ACME webroot 目录：`sudo mkdir -p /var/www/letsencrypt`
5. 签证书：`sudo certbot certonly --webroot -w /var/www/letsencrypt -d akasha.ai-bong.cn --deploy-hook "systemctl reload nginx"`
6. 用 `akasha.ai-bong.cn.conf` 覆盖同一 vhost，`sudo nginx -t && sudo systemctl reload nginx`
7. 首次发布后验证 `curl -I https://akasha.ai-bong.cn/`

## 回滚

```bash
ls -1dt /var/www/akasha/releases/*/
sudo ln -sfn "$(ls -1dt /var/www/akasha/releases/*/ | sed -n '2p' | sed 's#/$##')" /var/www/akasha/current
```

## 红线

- 不修改其他站点的 vhost；nginx 改动前先备份，`nginx -t` 通过才 reload。
- SSH 连接失败不要连续重试（服务器启用 fail2ban）。
- 不把 `deploy.local.json`、私钥或服务器连接信息提交到仓库。
````

- [ ] **Step 4: 校验模板关键内容**

Run:

```bash
python -I - <<'EOF'
from pathlib import Path

full = Path("deploy/nginx/akasha.ai-bong.cn.conf").read_text(encoding="utf-8")
for needle in [
    "server_name akasha.ai-bong.cn;",
    "root /var/www/akasha/current;",
    "ssl_certificate /etc/letsencrypt/live/akasha.ai-bong.cn/fullchain.pem;",
    "try_files $uri $uri/ $uri.html =404;",
    "error_page 404 /404.html;",
]:
    assert needle in full, needle

http = Path("deploy/nginx/akasha.ai-bong.cn.http.conf").read_text(encoding="utf-8")
assert "acme-challenge" in http
assert "return 301 https://akasha.ai-bong.cn$request_uri;" in http
print("nginx templates OK")
EOF
```

Expected: 输出 `nginx templates OK`。

- [ ] **Step 5: 提交**

```bash
git add deploy/nginx deploy/README.md
git commit -m "docs: add nginx vhost templates and deploy runbook"
```

---

### Task 5: 服务器一次性开通

**Files:**
- 使用：`deploy/deploy.local.json`（本地创建，gitignored）
- 使用：`deploy/nginx/akasha.ai-bong.cn.http.conf`
- 使用：`deploy/nginx/akasha.ai-bong.cn.conf`
- 修改：服务器 `/etc/nginx/sites-available/akasha-ai-bong`、`/etc/nginx/sites-enabled/akasha-ai-bong`
- 修改：服务器 `/var/www/akasha/`、Let's Encrypt 证书

**Interfaces:**
- Consumes: Task 4 的两个模板、Task 3 的配置格式。
- Produces: 可用的 HTTPS vhost 与证书，供 Task 6 发布。

- [ ] **Step 1: 创建本地连接配置**

Run:

```bash
cp deploy/deploy.example.json deploy/deploy.local.json
```

编辑 `deploy/deploy.local.json`，填入服务器连接信息：`host` / `port` / `key` 取自 AI-Server 项目 `deploy/ssh_run.py` 的 `HOST` / `PORT` / `KEY_PATH`，`user` 使用部署账户（与 `deploy.local.json` 一致）。确认 `git status --short` 不显示该文件。

- [ ] **Step 2: 备份 nginx 并创建发布目录**

Run（一次性 Python 脚本，读取本地配置）：

```bash
python - <<'EOF'
import json
import time
from pathlib import Path

import paramiko

config = json.loads(Path("deploy/deploy.local.json").read_text(encoding="utf-8"))
timestamp = time.strftime("%Y%m%d-%H%M%S")
key = paramiko.RSAKey.from_private_key_file(config["key"])
client = paramiko.SSHClient()
client.load_system_host_keys()
client.set_missing_host_key_policy(paramiko.RejectPolicy())
client.connect(
    config["host"],
    port=int(config["port"]),
    username=config["user"],
    pkey=key,
    timeout=15,
)

def run(command: str, timeout: int = 120) -> str:
    _, stdout, stderr = client.exec_command(command, timeout=timeout)
    output = stdout.read().decode("utf-8", "replace")
    error = stderr.read().decode("utf-8", "replace")
    code = stdout.channel.recv_exit_status()
    if code != 0:
        raise SystemExit(f"FAILED ({code}): {command}\n{error}")
    return output

print(run(
    f"sudo mkdir -p /etc/nginx/backups && "
    f"sudo tar -czf /etc/nginx/backups/akasha-{timestamp}.tar.gz -C /etc nginx && "
    "echo backup-ok"
))
print(run(
    "sudo mkdir -p /var/www/akasha/releases && "
    "sudo chown -R \"$(id -un):$(id -gn)\" /var/www/akasha && "
    "ls -ld /var/www/akasha /var/www/akasha/releases"
))
client.close()
EOF
```

Expected: 输出 `backup-ok`，并显示 `/var/www/akasha` 属主为部署账户。

- [ ] **Step 3: 启用 HTTP-only vhost**

Run:

```bash
python - <<'EOF'
import json
from pathlib import Path

import paramiko

config = json.loads(Path("deploy/deploy.local.json").read_text(encoding="utf-8"))
key = paramiko.RSAKey.from_private_key_file(config["key"])
client = paramiko.SSHClient()
client.load_system_host_keys()
client.set_missing_host_key_policy(paramiko.RejectPolicy())
client.connect(
    config["host"],
    port=int(config["port"]),
    username=config["user"],
    pkey=key,
    timeout=15,
)
sftp = client.open_sftp()
sftp.put("deploy/nginx/akasha.ai-bong.cn.http.conf", "/tmp/akasha-http.conf")
sftp.close()

def run(command: str) -> str:
    _, stdout, stderr = client.exec_command(command, timeout=120)
    output = stdout.read().decode("utf-8", "replace")
    error = stderr.read().decode("utf-8", "replace")
    code = stdout.channel.recv_exit_status()
    if code != 0:
        raise SystemExit(f"FAILED ({code}): {command}\n{error}")
    return output

print(run(
    "sudo mv /tmp/akasha-http.conf /etc/nginx/sites-available/akasha-ai-bong && "
    "sudo ln -sfn ../sites-available/akasha-ai-bong /etc/nginx/sites-enabled/akasha-ai-bong && "
    "sudo nginx -t && sudo systemctl reload nginx && echo http-vhost-ok"
))
client.close()
EOF
```

Expected: `nginx: configuration file ... test is successful`，最后输出 `http-vhost-ok`。

- [ ] **Step 4: 签发证书**

Run:

```bash
python - <<'EOF'
import json
from pathlib import Path

import paramiko

config = json.loads(Path("deploy/deploy.local.json").read_text(encoding="utf-8"))
key = paramiko.RSAKey.from_private_key_file(config["key"])
client = paramiko.SSHClient()
client.load_system_host_keys()
client.set_missing_host_key_policy(paramiko.RejectPolicy())
client.connect(
    config["host"],
    port=int(config["port"]),
    username=config["user"],
    pkey=key,
    timeout=15,
)
command = (
    "sudo certbot certonly --webroot -w /var/www/letsencrypt "
    "-d akasha.ai-bong.cn --non-interactive --agree-tos "
    "--cert-name akasha.ai-bong.cn"
)
_, stdout, stderr = client.exec_command(command, timeout=180)
output = stdout.read().decode("utf-8", "replace")
error = stderr.read().decode("utf-8", "replace")
code = stdout.channel.recv_exit_status()
client.close()
print(output)
if code != 0:
    raise SystemExit(f"certbot FAILED ({code}):\n{error}")
EOF
```

Expected: 输出 `Successfully received certificate`，证书路径为 `/etc/letsencrypt/live/akasha.ai-bong.cn/`。

- [ ] **Step 5: 启用完整 HTTPS vhost**

Run:

```bash
python - <<'EOF'
import json
from pathlib import Path

import paramiko

config = json.loads(Path("deploy/deploy.local.json").read_text(encoding="utf-8"))
key = paramiko.RSAKey.from_private_key_file(config["key"])
client = paramiko.SSHClient()
client.load_system_host_keys()
client.set_missing_host_key_policy(paramiko.RejectPolicy())
client.connect(
    config["host"],
    port=int(config["port"]),
    username=config["user"],
    pkey=key,
    timeout=15,
)
sftp = client.open_sftp()
sftp.put("deploy/nginx/akasha.ai-bong.cn.conf", "/tmp/akasha-full.conf")
sftp.close()

def run(command: str) -> str:
    _, stdout, stderr = client.exec_command(command, timeout=120)
    output = stdout.read().decode("utf-8", "replace")
    error = stderr.read().decode("utf-8", "replace")
    code = stdout.channel.recv_exit_status()
    if code != 0:
        raise SystemExit(f"FAILED ({code}): {command}\n{error}")
    return output

print(run(
    "sudo mv /tmp/akasha-full.conf /etc/nginx/sites-available/akasha-ai-bong && "
    "sudo nginx -t && sudo systemctl reload nginx && echo https-vhost-ok"
))
client.close()
EOF
```

Expected: `nginx: configuration file ... test is successful`，最后输出 `https-vhost-ok`。

- [ ] **Step 6: 验证证书、跳转与现有站点**

Run:

```bash
curl -sI http://akasha.ai-bong.cn/ | head -1
curl -sI https://akasha.ai-bong.cn/ | head -1
curl -sI https://dl.ai-bong.cn/ | head -1
echo | openssl s_client -servername akasha.ai-bong.cn -connect akasha.ai-bong.cn:443 2>/dev/null | openssl x509 -noout -subject -dates
```

Expected:
- HTTP 返回 `301`。
- HTTPS 在首次发布前返回 `404`（vhost 已生效，但还没有 `current` 内容），TLS 握手成功。
- `dl.ai-bong.cn` 仍返回 `200`。
- 证书 subject 为 `CN=akasha.ai-bong.cn`，日期有效。

若 HTTPS 握手失败，停止并回滚 vhost（`sudo rm /etc/nginx/sites-enabled/akasha-ai-bong && sudo nginx -t && sudo systemctl reload nginx`），不要继续发布。

---

### Task 6: 首次发布与端到端验证

**Files:**
- Modify: `README.md`
- Test: 线上 `https://akasha.ai-bong.cn/`

**Interfaces:**
- Consumes: Task 2 的构建、Task 3 的脚本、Task 5 的服务器。
- Produces: 上线站点与更新后的 README。

- [ ] **Step 1: 首次发布**

Run:

```bash
source .venv/Scripts/activate
python deploy/deploy.py
```

Expected: 构建通过，脚本输出 `已发布: https://akasha.ai-bong.cn/`，退出码 0。

- [ ] **Step 2: 验证页面与资源**

Run:

```bash
for path in "/" "/ai/claude-code-context-and-rules/" "/database/vector-database/" "/ai/assets/claude-code-four-concepts.png" "/nonexistent"; do
  code=$(curl -s -o /dev/null -w "%{http_code}" "https://akasha.ai-bong.cn${path}")
  echo "${code} ${path}"
done
```

Expected:

```text
200 /
200 /ai/claude-code-context-and-rules/
200 /database/vector-database/
200 /ai/assets/claude-code-four-concepts.png
404 /nonexistent
```

- [ ] **Step 3: 验证线上搜索索引与 HTTP 跳转**

Run:

```bash
curl -s https://akasha.ai-bong.cn/search/search_index.json | python -c "import sys; data=sys.stdin.read(); assert '向量' in data; assert '渐进' in data; print('search index OK')"
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://akasha.ai-bong.cn/
```

Expected: 输出 `search index OK`；HTTP 请求返回 `301` 并跳到 `https://akasha.ai-bong.cn/`。

- [ ] **Step 4: 验证重复发布与回滚**

Run:

```bash
python deploy/deploy.py
```

Expected: 再次成功；服务器上 `ls -1dt /var/www/akasha/releases/*/ | wc -l` 不超过 3。

回滚验证（在服务器上执行，使用上一版本目录）：

```bash
python - <<'EOF'
import json
from pathlib import Path

import paramiko

config = json.loads(Path("deploy/deploy.local.json").read_text(encoding="utf-8"))
key = paramiko.RSAKey.from_private_key_file(config["key"])
client = paramiko.SSHClient()
client.load_system_host_keys()
client.set_missing_host_key_policy(paramiko.RejectPolicy())
client.connect(config["host"], port=int(config["port"]), username=config["user"], pkey=key, timeout=15)

def run(command: str) -> str:
    _, stdout, stderr = client.exec_command(command, timeout=60)
    output = stdout.read().decode("utf-8", "replace")
    error = stderr.read().decode("utf-8", "replace")
    code = stdout.channel.recv_exit_status()
    if code != 0:
        raise SystemExit(f"FAILED ({code}): {command}\n{error}")
    return output

releases = run("ls -1dt /var/www/akasha/releases/*/ | sed 's#/$##'").splitlines()
assert len(releases) >= 2, releases
print(run(f"sudo ln -sfn {releases[1]} /var/www/akasha/current && readlink -f /var/www/akasha/current"))
print(run(f"sudo ln -sfn {releases[0]} /var/www/akasha/current && readlink -f /var/www/akasha/current"))
client.close()
EOF
```

Expected: 两次输出分别指向上一个版本和最新版本；回滚后立即恢复最新版本。

- [ ] **Step 5: 更新 README**

在 `README.md` 的简介后增加站点与使用说明，并把目录树更新为包含 `mkdocs.yml`、`requirements.txt`、`deploy/`、`docs/superpowers/` 的完整版本：

````markdown
## 站点

线上地址：<https://akasha.ai-bong.cn/>。站点由 MkDocs Material 构建，`content/` 是唯一内容源。

## 本地预览

```bash
python -m venv .venv
source .venv/Scripts/activate
python -m pip install -r requirements.txt
python -m mkdocs serve
```

## 发布

先在 `deploy/deploy.local.json` 填写服务器连接信息（该文件不提交），然后运行：

```bash
python deploy/deploy.py
```

脚本会执行严格构建、上传并原子切换 `/var/www/akasha/current`，最后校验线上返回 200。
````

目录树：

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
├── mkdocs.yml           # 站点配置
├── requirements.txt     # Python 依赖
└── README.md
```

- [ ] **Step 6: 提交 README**

```bash
git add README.md
git commit -m "docs: document site build and deploy workflow"
```

- [ ] **Step 7: 最终检查**

Run:

```bash
git status --short
git log --oneline -6
```

Expected: 工作区无未提交改动；最近提交包含内容迁移、站点配置、部署脚本、nginx 模板、README。

---

## 验收清单

- [ ] `python -m mkdocs build --strict` 本地通过。
- [ ] `https://akasha.ai-bong.cn/` 返回 200，证书有效。
- [ ] `http://akasha.ai-bong.cn/` 301 到 HTTPS。
- [ ] 首页、两篇笔记、图片均 200；不存在的路径返回 404。
- [ ] 线上搜索能命中「向量」「渐进式披露」。
- [ ] `dl.ai-bong.cn`、`share.ai-bong.cn` 等现有站点未受影响。
- [ ] 连续部署两次成功，release 数量不超过 3。
- [ ] `deploy/deploy.local.json` 未被提交。
