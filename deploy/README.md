# 部署说明

站点：<https://akasha.ai-bong.cn/>，静态文件目录：`/var/www/akasha/current`。

## 前置条件

- 域名 `akasha.ai-bong.cn` 已解析到服务器（泛解析记录已覆盖）。
- 腾讯云安全组已放行 TCP 80/443 入站。

## 本地准备

```bash
python -m venv .venv
source .venv/Scripts/activate
python -m pip install -r requirements.txt
cp deploy/deploy.example.json deploy/deploy.local.json
```

在 `deploy/deploy.local.json` 填入真实连接信息。该文件已被 gitignore，**不要提交**。

`deploy.local.json` 中的 `remote_root` 必须保持为 `/var/www/akasha`，与 vhost 的 root 前缀一致。

## 日常发布

```bash
python deploy/deploy.py
```

脚本依次执行：`mkdocs build --strict` → 打包 `_site/` → SFTP 上传 → 解压到新 release → 切换 `current` → 删除旧 release（保留最近 3 个）→ 校验线上 200。

## 一次性开通

1. 备份：`sudo mkdir -p /etc/nginx/backups && sudo tar -czf /etc/nginx/backups/akasha-$(date +%Y%m%d-%H%M%S).tar.gz --exclude=nginx/backups -C /etc nginx`
2. 目录：`sudo mkdir -p /var/www/akasha/releases && sudo chown -R "$(id -un):$(id -gn)" /var/www/akasha`。必须在 `deploy.local.json` 配置的同一用户下执行，保证该用户对目录有写权限。
3. 上传 `akasha.ai-bong.cn.http.conf` 到 `/etc/nginx/sites-available/akasha-ai-bong`，软链到 `sites-enabled`，`sudo nginx -t && sudo systemctl reload nginx`
4. ACME webroot 目录：`sudo mkdir -p /var/www/letsencrypt`
5. 签证书：`sudo certbot certonly --webroot -w /var/www/letsencrypt -d akasha.ai-bong.cn --deploy-hook "systemctl reload nginx"`
6. 启用 HTTPS 前，确认 certbot 的 TLS 配置存在；缺失时安装 `python3-certbot-nginx` 并从 certbot 的 `tls_configs/` 补齐标准文件，然后重跑 `nginx -t`：

   ```bash
   if ! sudo test -f /etc/letsencrypt/options-ssl-nginx.conf || ! sudo test -f /etc/letsencrypt/ssl-dhparams.pem; then
       sudo apt-get install -y python3-certbot-nginx
       sudo cp /usr/lib/python3/dist-packages/certbot_nginx/_internal/tls_configs/options-ssl-nginx.conf /etc/letsencrypt/
       sudo test -f /etc/letsencrypt/ssl-dhparams.pem || sudo openssl dhparam -out /etc/letsencrypt/ssl-dhparams.pem 2048
   fi
   sudo nginx -t
   ```

7. 用 `akasha.ai-bong.cn.conf` 覆盖同一 vhost，`sudo nginx -t && sudo systemctl reload nginx`
8. 首次发布后验证 `curl -I https://akasha.ai-bong.cn/`

## 回滚

```bash
ls -1dt /var/www/akasha/releases/*/
sudo ln -sfn "$(ls -1dt /var/www/akasha/releases/*/ | sed -n '2p' | sed 's#/$##')" /var/www/akasha/current
```

## 红线

- 不修改其他站点的 vhost；nginx 改动前先备份，`nginx -t` 通过才 reload。
- SSH 连接失败不要连续重试（服务器启用 fail2ban）。
- 不把 `deploy.local.json`、私钥或服务器连接信息提交到仓库。
