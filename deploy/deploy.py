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
        raise SystemExit(f"SSH 部署失败（请确认主机密钥已记录在 known_hosts）: {exc}") from exc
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
