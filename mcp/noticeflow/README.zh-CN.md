# Noticeflow

[English](README.md) | 简体中文

Noticeflow 是一个可自托管的实验性 [MCP（模型上下文协议）](https://modelcontextprotocol.io/) 通知服务，能把消息发送到企业微信和飞书群。服务基于 Node.js 24，通过 Streamable HTTP 和 OAuth 提供一个工具 `submit_notification`。

例如，构建失败时，客户端只需向 `build-failure` 主题提交一次通知，服务就会分别为两个群安排投递。Webhook 凭据由服务端保管。Noticeflow 会为每个目的地建立独立的 SQLite 投递任务，遇到临时故障时自动重试。

[源代码](https://github.com/Vamdawn/ai-forge/tree/main/mcp/noticeflow) · [容器镜像](https://github.com/Vamdawn/noticeflow/pkgs/container/noticeflow) · [发行版本](https://github.com/Vamdawn/ai-forge/releases?q=noticeflow) · [反馈问题](https://github.com/Vamdawn/ai-forge/issues)

## 安装

准备一台安装了 Docker 的 Linux 主机（`amd64` 或 `arm64`）、一个 HTTPS 反向代理和一个测试群机器人。Docker 会自动选择对应架构，公开镜像已包含 Node.js。

```sh
IMAGE=ghcr.io/vamdawn/noticeflow:0.1.0
docker pull "$IMAGE"
```

已有实例请参考[升级和回滚指南](docs/deployment.md)。离线主机可[校验并加载发行包](docs/deployment.md#use-a-published-bundle)，再将 `IMAGE` 设为包中的本地镜像名。`0.1.0` 的离线包仅支持 amd64。

**以下命令仅供首次安装。** 请在同一终端中操作。容器以 UID 1000 运行，请使用相同 UID 的主机账号，或单独为该 UID 授予读取配置和密钥的权限。切勿覆盖已有数据库使用的密钥。

```sh
CONF="$HOME/noticeflow-config"
(
  set -eC
  umask 077
  mkdir "$CONF"
  curl -fsSL https://raw.githubusercontent.com/Vamdawn/ai-forge/refs/tags/noticeflow@0.1.0/mcp/noticeflow/config.example.yaml > "$CONF/config.yaml"
  openssl rand -base64 32 > "$CONF/data-key"
)
```

启动前编辑 `$CONF/config.yaml`。填写公网 HTTPS 地址，设置初始管理员密码，只允许实际使用的客户端。替换示例 Webhook 地址，删去不用的目标时，同时更新 `targets` 和 `topics.build-failure.targets`。各字段见[配置](#配置)。

## 使用

启动单个实例，分别挂载持久化数据卷和备份卷。端口只绑定主机回环地址。

```sh
docker run -d --name noticeflow --stop-timeout 30 --restart unless-stopped \
  -p 127.0.0.1:3000:3000 \
  --mount type=volume,src=noticeflow-data,dst=/data \
  --mount type=volume,src=noticeflow-backup,dst=/backup \
  --mount "type=bind,src=$CONF,dst=/run/noticeflow,readonly" \
  "$IMAGE"
curl -fsS --retry 10 --retry-connrefused --retry-delay 1 http://127.0.0.1:3000/healthz
```

确认返回 `{"process":"ok","database":"ok","worker":"running"}`。初始化后，从配置中删除 `auth.initialAdminPassword` 并执行 `docker restart noticeflow`。请将数据密钥与备份分开保管。密钥丢失后，已存的消息和授权将无法恢复。

[配置 HTTPS 和 OAuth 发现](docs/operations.zh-CN.md#https-与-oauth)后，将 `https://notice.example.com/mcp` 中的域名换成自己的域名，在客户端添加该地址。登录并确认授权。要在不发消息的情况下验证连接，可以查看工具列表中是否出现 `submit_notification`。

**调用工具会发送真实通知。** 请先在测试群使用以下示例参数。

```json
{
  "topic": "build-failure",
  "title": "Build 42 failed",
  "content": "The **API** tests failed. Check the CI log before retrying."
}
```

返回 `accepted` 表示所有投递任务都已入队，实际送达还需等待。每次调用都会创建新通知。重复提交前，请用返回的 `notificationId` 查询投递状态。

```sh
docker exec noticeflow node dist/main.js tasks list \
  --notification YOUR_NOTIFICATION_ID --config /run/noticeflow/config.yaml
```

## 配置

以 [config.example.yaml](config.example.yaml) 为模板。修改后重启服务，已入队的任务仍使用原目的地。

| 配置项 | 填写说明 |
| --- | --- |
| `server.publicBaseUrl` | 公网 HTTPS 地址，可带 `/noticeflow` 等路径，末尾不要加斜杠。客户端连接地址需要在其后追加 `/mcp`。 |
| `auth.allowedClientIds` | 客户端元数据文档（CIMD）的完整 HTTPS 地址。使用 Codex 时，请填写登录时显示的完整地址，包括回调 ID。 |
| `targets` | 每个群配置一个具名的 `wecom-webhook` 或 `feishu-webhook`。飞书启用签名校验时填写 `secret`，否则删除该字段。 |
| `topics` | 每个主题关联一个或多个目标名。示例把 `build-failure` 发给两个群机器人。 |
| `storage` | 容器内的绝对路径。使用上述挂载方式时保留示例配置即可。 |

## 使用限制

- 仅支持单管理员、单实例和本地 SQLite。客户端须支持 OAuth 和 Streamable HTTP。
- 服务异步投递。中断后重试可能导致重复发送。格式不支持或超出大小限制时，整条消息都会被拒绝。
- 企业微信 Markdown 含标题最多 4,096 个 UTF-8 字节，飞书卡片最多 20 KB。

自动化测试使用模拟客户端和机器人。接入正式告警前，请在测试群验证客户端连接和实际投递。消息格式限制、队列容量、重试、备份和恢复详见[操作指南](docs/operations.zh-CN.md)。

## 开发

在 [ai-forge](https://github.com/Vamdawn/ai-forge) 仓库根目录执行以下命令。需要 Node.js 24、npm、Python 3 和原生模块编译工具链。

```sh
cd mcp/noticeflow
npm ci --ignore-scripts
npm run typecheck
npm test
npm run build
```

`src/` 包含服务端和命令行工具，`test/` 使用临时数据库和模拟 Webhook。如需本地构建镜像，在当前目录执行 `docker build -t noticeflow:local .`。

[@Vamdawn](https://github.com/Vamdawn) 在 [ai-forge](https://github.com/Vamdawn/ai-forge/tree/main/mcp/noticeflow) 维护 Noticeflow。请在该仓库反馈问题或提交 PR，行为变更需附测试，提交前请移除真实凭据和私密消息内容。

## 相关链接

[架构说明](docs/architecture.md) · [术语表](GLOSSARY.md) · [变更记录](CHANGELOG.zh-CN.md) · [发布约定](../../docs/versioning-and-release.md) · [MIT 许可证](../../LICENSE)
