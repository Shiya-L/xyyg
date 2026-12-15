# 新野一高 · 校园漫游（xyyg）

用 Three.js 制作的校园漫游，支持步行、跳跃、飞行和多人联机。场景依据实拍与航拍近似建模，位置和尺寸仅供漫游参考。

| 想做什么 | 从这里开始 |
| --- | --- |
| 离线漫游 | 下载 [index.html](index.html)，用支持 WebGL 2 的 Chrome 或 Edge 打开 |
| 本机开发、局域网或内网穿透联机 | [本地运行](#本地运行) |
| 在 Ubuntu 上线 xyyg.online | [首次部署](deploy/README.md#首次部署) |
| 发布新版或恢复上一版 | [更新部署](deploy/README.md#更新部署) · [回滚版本](deploy/README.md#回滚版本) |
| 调整最大房间数、人数或端口 | [联机配置](deploy/README.md#联机配置) · [配置模板](deploy/xyyg.env.example) |
| 排查首页或联机异常 | [验收与排错](deploy/README.md#验收与排错) |

## 操作指南

| 操作 | 按键或方法 |
| --- | --- |
| 步行 | WASD 或方向键，按住 Shift 快走 |
| 转头 | 点击场景锁定鼠标，移动鼠标转头，Esc 释放 |
| 切换第一／第三人称 | F5 或 V |
| 跳跃 | 空格 |
| 飞行 | 室外双击空格起飞，WASD 移动，空格升高，Shift 下降，在空地上方双击空格降落 |
| 地图和教室 | M 打开地图，C 直达高三（19）班。在教室对准附近座位按 F 坐下，再按 F 起身 |

地图的 **09 田径场 → 步行** 可从操场东侧进入。触屏设备可用摇杆和屏幕按钮。

## 本地运行

安装 Node.js（建议 22）和 npm，在包含 [package.json](package.json) 的源码目录运行。首次使用或锁文件变化后执行 `npm ci`。

```bash
npm ci
npm start
```

打开 [本机首页](http://127.0.0.1:52150/)。`npm start` 与 `npm run start:local` 都会先构建，再启动服务。改完源码后按 Ctrl+C 停止并重新启动。

- **局域网**　在可信网络改用 `npm start -- --lan`，其他设备访问 `http://主机局域网IP:52150/`。
- **内网穿透**　在同一台电脑上把隧道指向 `http://127.0.0.1:52150`，保留外部域名的 `Host` 和 `/play` 路径，启用 WebSocket 转发。用外网地址打开页面后再复制邀请链接。
- **预览已有成品**　`npm run start:server` 直接读取现有的 `index.html`。手动启动读取当前进程环境变量，默认监听 `127.0.0.1:52150`。同一端口只能启动一个实例。
- **生产服务器**　按 [Ubuntu 部署手册](deploy/README.md) 使用 Nginx 和 systemd。服务器无需内网穿透，也无需手动运行 npm 启动命令。

## 联机玩法

联机需要通过 HTTP 或 HTTPS 打开页面。直接双击 HTML 可离线单人游玩。

1. 两人打开同一网址，本机测试可用两个浏览器窗口。
2. 一人点击「联机」，填写昵称并创建房间，将 6 位房间码或邀请链接发给另一人。
3. 另一人填写昵称和房间码，点击「加入房间」。同房玩家可在中心广场会合，互相看见移动、飞行和落座。
4. 按 T 或点击「聊天」，回车发送，Esc 取消。消息只在房间内实时转发。

默认最多 8 个房间，每房 8 人。短暂断网时请保留原页面，客户端会自动重连。服务检测到异常断线后默认保留席位 60 秒。房间存放在单个 Node 进程的内存中，服务重启后需重新建房。

## 开发与交付

| 命令 | 用途 |
| --- | --- |
| `npm test` | 检查场景通行、鼠标视角、飞行和多人联机 |
| `npm run build` | 构建根目录 `index.html` 和本地副本 `成品/新野一高·校园漫游.html` |
| `npm run release` | 构建、测试并打包到 `output/xyyg-server.tar.gz`，打印 SHA-256 摘要。需要 `tar` |

- [src/](src/) 中的场景、角色、交互和样式由 [build.mjs](build.mjs) 打包。修改场景后运行测试和构建，检查并提交根目录的 `index.html`。只改文档时无需重建。
- [serve.mjs](serve.mjs) 负责启动和校验配置，[server.mjs](server.mjs) 管理连接与房间，[src/multiplayer.js](src/multiplayer.js) 实现浏览器联机。
- [照片定位笔记](照片定位笔记.md) 记录建模依据和不确定项，[AGENTS.md](AGENTS.md) 说明建模协作流程。实拍原片、缩略图、地图切片和试验模型留在本地。Three.js 与项目技能参考文件各自保留上游许可证。
- [.gitignore](.gitignore) 排除本地依赖、构建副本、发布包、实际环境配置、证书和私钥。保留 `package-lock.json`、部署脚本及 `deploy/xyyg.env.example`。
