# xyyg.online 服务器部署手册

适用于 Ubuntu、Nginx、systemd 和单个 Node.js 进程。下文使用有 sudo 权限的 `ubuntu` 账号，域名为 `xyyg.online`。

| 当前情况 | 操作 |
| --- | --- |
| 新服务器 | [首次部署](#首次部署) → [发布步骤](#发布步骤) → [验收与排错](#验收与排错) |
| 已有站点或从旧版迁移 | [更新部署](#更新部署) → [发布步骤](#发布步骤) → [验收与排错](#验收与排错) |
| 只想改房间数、人数、端口等参数 | [联机配置](#联机配置) |
| 新版异常 | [回滚版本](#回滚版本) |

**切换版本、应用配置和回滚会重启联机服务，清空内存中的房间。** 请在玩家离线后操作。Nginx 直接提供首页，Node 暂停时仍可进行单人漫游。

## 首次部署

### 准备主机

1. 将 `xyyg.online` 解析到服务器公网 IP。允许公网 TCP 80 和 443，保留管理用的 SSH 访问。Node 仅监听回环地址，52150 无需对公网开放。
2. 准备域名对应的有效证书链和私钥。脚本使用固定域名、证书路径和 HTTPS 验收地址，换域名时需要同步调整 [xyyg.conf](xyyg.conf) 和 [release.sh](release.sh)。
3. 登录 Ubuntu，安装工具并创建发布目录。部署账号需要能访问 npm 仓库。

```bash
sudo apt-get update
sudo apt-get install -y nginx curl ca-certificates tar util-linux
sudo install -d -m 755 -o "$(id -un)" -g "$(id -gn)" /opt/xyyg
```

在部署账号下准备 Node.js（建议 22）和 npm。已有可用版本可直接检查。已安装 nvm 的新环境可先执行 `nvm install 22` 和 `nvm use 22`。未使用 nvm 且缺少 Node 时，可用 `sudo apt-get install -y nodejs npm` 安装发行版提供的版本。

```bash
command -v node
node -v
npm -v
command -v flock
```

### 准备 HTTPS

已有下列证书文件时跳过复制。新机器假定证书链和私钥已分别放在部署账号的 `~/fullchain.pem` 和 `~/privkey.pem`。私钥只保存在受控位置，不随项目上传。

```bash
sudo install -d -m 700 /etc/nginx/ssl/xyyg.online
sudo install -m 644 "$HOME/fullchain.pem" /etc/nginx/ssl/xyyg.online/fullchain.pem
sudo install -m 600 "$HOME/privkey.pem" /etc/nginx/ssl/xyyg.online/privkey.pem
```

确认 Nginx 的 `http` 块加载 `/etc/nginx/conf.d/*.conf`，并启动 Nginx。发布脚本会写入站点配置并执行 reload。

```bash
sudo nginx -t
sudo nginx -T 2>&1 | grep -F 'include /etc/nginx/conf.d/*.conf'
sudo systemctl enable --now nginx
```

确认检查通过后，直接执行下面的[发布步骤](#发布步骤)。脚本会创建服务、配置文件和版本目录。

## 更新部署

- **常规更新**　查看当前版本和在线人数，然后执行[发布步骤](#发布步骤)。每次上传完整压缩包。已有 `/etc/xyyg/xyyg.env` 会保留，站点配置和 systemd 单元会由新包中的模板重新安装。需要保留的自定义站点改动应先合入源码模板。
- **从旧版迁移**　如果 `/opt/xyyg` 下直接放着 `index.html` 和 `server.mjs`，请保留这些文件、原依赖和原服务。确认该目录由部署账号可写、证书已就位且 Nginx 正在运行，再执行[发布步骤](#发布步骤)。首次生成环境文件时，脚本只迁移原 systemd `Environment` 中的数字型 `PORT`、`MAX_CLIENTS` 和 `MAX_PEERS`。其他项目使用模板值。
- **仅修改参数**　跳到[联机配置](#联机配置)，无需构建或上传。

已使用版本目录的服务器可在发布前执行以下检查。旧版可能没有 `current` 和 `/health`。

```bash
readlink -f /opt/xyyg/current
sudo systemctl status xyyg --no-pager
curl -fsS http://127.0.0.1:52150/health
```

下文所有本机健康检查均使用默认端口。如已修改 `PORT`，把命令中的 `52150` 换成实际值。

## 发布步骤

### 1. 在开发机打包并上传

已有可信发布包可直接上传。自行打包时，在含源码的仓库根目录执行，需安装 Node.js、npm 和 tar。

```bash
npm ci
npm run release
```

命令依次构建、测试、打包，在终端打印 `output/xyyg-server.tar.gz` 的 SHA-256。发布包包含首页、Node 服务、依赖清单及锁文件、部署模板、安装脚本、本手册和 `SHA256SUMS`。服务器无需源码、构建工具或开发依赖。

将 `203.0.113.10` 换成服务器地址，也可通过文件传输工具将压缩包上传到 `ubuntu` 的家目录。若包名带有版本后缀，上传时统一命名为 `xyyg-server.tar.gz`。

```bash
scp output/xyyg-server.tar.gz ubuntu@203.0.113.10:xyyg-server.tar.gz
```

### 2. 在 Ubuntu 校验并安装

先比对下方输出与开发机或发布者提供的 SHA-256。摘要不一致时停止安装并重新上传。

```bash
sha256sum "$HOME/xyyg-server.tar.gz"
```

用部署账号在 Bash 中执行。脚本会在需要时调用 sudo。每次从新包的临时目录执行 `install`，避免把文件覆盖到运行中的版本。

```bash
(
  set -e
  stage=$(mktemp -d)
  tar -xzf "$HOME/xyyg-server.tar.gz" -C "$stage"
  bash "$stage/deploy/release.sh" install
)
```

脚本使用 `flock` 避免并发发布，校验包内文件，在独立目录执行 `npm ci --omit=dev` 并备份旧站点和服务。通过配置检查后切换 `current`、重启服务、重载 Nginx，随后检查首页内容、缓存、健康接口和 WSS 握手。

- `Active release: ...` 表示切换成功。继续[验收](#验收与排错)，尤其要从外网确认 DNS 和浏览器联机。
- `Already running ...` 表示版本内容和已应用的参数一致，且本机健康接口正常。脚本跳过切换和重启。
- `Switch failed...` 表示脚本正尝试恢复旧配置和版本。检查日志并确认原服务恢复后再重试。

## 联机配置

如果旧服务器还没有 `/etc/xyyg/xyyg.env`，或当前脚本不支持 `configure`，请先按[更新部署](#更新部署)安装含环境配置功能的发布包。

systemd 从 `/etc/xyyg/xyyg.env` 加载参数。第一次安装使用 [xyyg.env.example](xyyg.env.example) 初始化。后续只编辑服务器上的实际文件。手动执行 `npm start` 或 `npm run start:server` 时，需要在启动进程的环境里设置变量。

### 修改并应用

例如将房间上限调至 12，先打开文件，把原有的 `MAX_ROOMS=8` 改成 `MAX_ROOMS=12`，保存退出。每项独占一行，格式为 `名称=整数`，等号两侧不留空格。注释单独以 `#` 开头。重复键、未知键、带引号的值和行尾注释都会使校验失败。

```bash
sudoedit /etc/xyyg/xyyg.env
```

可先单独校验。成功时打印解析出的端口，不重启服务。若报错，修正文件并再次校验。

```bash
sudo cat /etc/xyyg/xyyg.env | /usr/local/lib/xyyg/node /opt/xyyg/current/serve.mjs --check-config
```

确认可以重启后应用，并在返回的 JSON 中检查 `maxRooms` 是否为 `12`。`configure` 会重新校验、同步 Nginx 上游端口、重启联机服务并验收。单独重启 systemd 服务无法同步 Nginx 端口。

```bash
bash /opt/xyyg/current/deploy/release.sh configure
```

如果校验失败，原进程仍按旧参数运行，但磁盘上的文件需要修正。若切换时检查失败，脚本会尝试恢复上次成功应用的配置。请检查文件和本机 `/health` 后再决定是否重试。

### 参数表

| 参数 | 模板默认值 | 允许范围 | 说明 |
| --- | ---: | --- | --- |
| `PORT` | 52150 | 1–65535 | Node 的本机端口。选择未被占用且服务账号可绑定的端口 |
| `MAX_CLIENTS` | 64 | 1–65535 | 同时连接的 WebSocket 数量上限。在线玩家加保留席位也不能超过此值 |
| `MAX_ROOMS` | 8 | 1–65535 | 包含等待重连的房间。达到上限后停止新建，已有房间仍可按容量加入或重连 |
| `MAX_PEERS` | 8 | 1–min(8, MAX_CLIENTS) | 单房席位上限，包含保留席位。下调总上限时一并检查此值 |
| `RESUME_MS` | 60000 | 0–3600000 | 异常断线后保留席位的毫秒数。0 关闭自动重连 |
| `HEARTBEAT_MS` | 15000 | 1000–30000 | 心跳间隔，毫秒 |
| `CHAT_INTERVAL_MS` | 650 | 0–60000 | 每人两次聊天的最小间隔，毫秒。0 取消此间隔 |
| `SYNC_HZ` | 15 | 1–60 | 每位玩家每秒最多同步的动作次数 |

可分配的席位上限为 `min(MAX_CLIENTS, MAX_ROOMS × MAX_PEERS)`。例如 12 个房间、每房 8 人、全服 64 人时，最多仍为 64 个席位。提高房间数适合让更多小组分开游玩。实际可用人数还受带宽、负载和保留席位影响。

## 验收与排错

在 Ubuntu 上确认服务状态、实际加载的参数和站点响应。

```bash
sudo nginx -t
sudo systemctl status nginx xyyg --no-pager
curl -fsS http://127.0.0.1:52150/health
curl -I https://xyyg.online/
curl -I https://xyyg.online/health
```

| 检查项 | 正常结果 |
| --- | --- |
| 本机 `/health` | HTTP 200，`status` 为 `ok`。`port`、`maxClients`、`maxRooms`、`maxPeers`、`resumeMs`、`heartbeatMs`、`chatIntervalMs`、`syncHz` 为实际值 |
| 运行状态 | `onlinePlayers` 为已入房在线玩家，`connections` 包含尚未入房的连接，`reservedSlots` 为断线保留席位，`rooms` 包含等待重连的房间。`uptime` 单位为秒，`memoryMB` 为进程常驻内存（MiB） |
| HTTPS 首页 | HTTP 200，含 `ETag`、`Last-Modified` 和 `Cache-Control: no-cache`。HTTP 首页跳转到 HTTPS |
| 公网 `/health` | HTTP 404，统计只允许本机直连 |
| 浏览器联机 | 两个窗口访问 [xyyg.online](https://xyyg.online/)，分别创建、加入同一房间。开发者工具中 `wss://xyyg.online/play` 握手返回 101，双方能看到移动和聊天 |

可用相同 ETag 再次请求首页，预期返回 304。

```bash
etag=$(curl -fsSI https://xyyg.online/ | awk 'tolower($1)=="etag:" {print $2}' | tr -d '\r')
curl -I -H "If-None-Match: $etag" https://xyyg.online/
```

出现异常时，先检查当前版本、实际加载的站点和日志。

```bash
readlink -f /opt/xyyg/current
sudo nginx -T 2>&1 | grep -nE 'xyyg\.online|root /opt/xyyg|location = /play|proxy_pass'
sudo journalctl -u xyyg -n 50 --no-pager
sudo tail -n 50 /var/log/nginx/error.log
```

| 现象 | 排查方向 |
| --- | --- |
| 首页 403 或仍是旧版 | 核对同域名的重复站点、`current/index.html` 和目录访问权限。站点根应为 `/opt/xyyg/current`，旧的 `/var/www/xyyg` 已停用 |
| 本机连接被拒绝 | 核对 `PORT`、`xyyg` 服务状态和日志，检查配置校验错误、端口冲突或缺失的 Node 运行文件 |
| 首页正常，但连不上联机服务 | 先检查本机 `/health`。若正常，核对 `/play` 上游端口和 `Host`、`Upgrade`、`Connection` 请求头。浏览器握手 403 时检查来源与主机，429 时检查握手频率，503 时检查连接上限 |
| 提示房间或人数已满 | 对照 `rooms`、`onlinePlayers`、`connections` 和 `reservedSlots`。异常掉线的玩家在保留期内仍占席位 |

## 回滚版本

有上一次服务备份时，在 Ubuntu 执行以下命令。全新安装的第一个版本没有可回滚目标。

```bash
bash /opt/xyyg/current/deploy/release.sh rollback
```

出现 `Restored the previous deployment.` 后重新[验收](#验收与排错)。脚本恢复上一个版本链接及备份的站点、服务单元。若目标版本也使用环境文件，回滚沿用当前 `/etc/xyyg/xyyg.env`。只想撤销配置改动时，改回旧值并再次执行 `configure`。

首次从旧版升级后回滚会恢复原来的平铺目录和首页代理。此时用 `curl -I http://127.0.0.1:52150/` 检查旧服务，端口按原配置调整。下一次升级仍从新压缩包执行 `install`。

## 服务器文件

| 路径 | 用途 |
| --- | --- |
| `/opt/xyyg/releases/` | 历史版本及各自的 `backup/`。脚本保留历史目录，清理前确认当前版本与回滚目标 |
| `/opt/xyyg/current` | 指向活动版本的符号链接。Nginx 提供其中的 `index.html`，systemd 启动其中的 `serve.mjs` |
| `/etc/xyyg/xyyg.env` | 跨版本保留的联机配置 |
| `/etc/nginx/conf.d/xyyg.online.conf` | 由 [xyyg.conf](xyyg.conf) 安装，首页启用 gzip 和缓存再验证，只有 `/play` 反向代理至 Node |
| `/etc/nginx/ssl/xyyg.online/` | 证书链 `fullchain.pem` 与私钥 `privkey.pem`，由运维人员维护 |
| `/etc/systemd/system/xyyg.service` | 由 [xyyg.service](xyyg.service) 安装，开机自启、异常退出后重启 |
| `/usr/local/lib/xyyg/node` | 缺少可执行文件时从部署账号的 `command -v node` 复制。切换 nvm 版本不会自动替换该文件 |
