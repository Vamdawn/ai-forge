# Noticeflow 操作指南

[English](operations.md) | 简体中文

以下示例沿用[安装指南](../README.zh-CN.md#安装)中的容器、卷和配置。升级或回滚镜像请参阅[部署指南](deployment.md)。

## HTTPS 与 OAuth

将 `server.publicBaseUrl` 设为公网 HTTPS 地址，可附加子路径。地址不能含末尾斜杠、查询参数或片段。各段路径不能为空，只能使用英文字母、数字、点、下划线、波浪号或连字符。不要使用编码路径或单独的 `.`、`..` 路径段。变更地址后，客户端需要重新授权。

端口 3000 和根路径下的 `/healthz` 仅限内部访问。服务信任一层代理。请在 TLS 终止处重写转发的主机名、协议和来源 IP，并在服务发现、登录、授权和返回客户端的过程中保留请求路径、查询参数和 Cookie。

- **独立域名**　如果使用 `https://notice.example.com`，客户端连接 `/mcp`。还需转发 `/auth` 及其子路径、`/interaction/` 下的路径、`/token`、`/token/revocation`、`/.well-known/oauth-protected-resource/mcp` 和 `/.well-known/oauth-authorization-server`。
- **共享域名**　如果使用 `https://notice.example.com/noticeflow`，客户端连接 `/noticeflow/mcp`。在对应的 Nginx HTTPS 站点中添加下面的配置，替换两处主机名。其余站点路径仍交给原来的服务处理。

```nginx
location ~ ^/(?:noticeflow/.*|\.well-known/oauth-protected-resource/noticeflow/mcp|\.well-known/oauth-authorization-server/noticeflow)$ {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host notice.example.com;
    proxy_set_header X-Forwarded-Host notice.example.com;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_buffering off;
}
```

重新加载前先运行 `nginx -t`。共享域名示例中，检查两个发现端点返回的资源地址和签发者地址，分别应与公网 MCP 地址和服务基址一致。

```sh
curl -fsS https://notice.example.com/.well-known/oauth-protected-resource/noticeflow/mcp
curl -fsS https://notice.example.com/.well-known/oauth-authorization-server/noticeflow
```

客户端白名单只接受完整的 HTTPS 元数据文档（CIMD）地址。[示例配置](../config.example.yaml)包含 Claude Code 和 ChatGPT。使用 Codex 时，请复制登录时展示的完整地址。授权前核对应用、回调地址和申请的权限。密码输错可在原页面重试，请求过期后请从客户端重新发起。发送真实通知前，先用客户端验证服务发现和工具列表。

本地测试覆盖 2025 年的无状态 MCP 握手和 2026-07-28 协议。Codex CLI 0.155.1 已在禁用投递的本地环境完成 HTTPS 授权和提交。Claude Code 和 ChatGPT 的实际连接以及企业微信、飞书的真实发送需要另行验证。

## 投递目标与消息格式

配置和数据密钥只允许服务账号读取，另行安全保存一份密钥。启动时会拒绝未知字段、重复的 YAML 键、缺失的目标和无效的 Webhook 地址。修改后重启服务，已入队消息仍保留原内容和目的地。

- **企业微信**　使用官方 HTTPS 群机器人地址，只允许一个非空的 `key` 参数。Markdown 连同转义后的标题不得超过 4,096 个 UTF-8 字节。不支持图片、HTML、提及、任务复选框、脚注和删除线。
- **飞书**　使用 `https://open.feishu.cn/open-apis/bot/v2/hook/<token>`。签名校验开启时，将 `secret` 填为签名密钥，关闭时删除该字段。JSON 2.0 卡片要求客户端版本不低于 7.20。请求体不能超过 20 KB。不支持图片、HTML、卡片标签、任务复选框、脚注或超过四个表格。

准备阶段只要有一个目标不支持输入，整条通知就不会入队。消息不会被拆分或截断。入队后，每个目标分别投递，结果可能不同。接入正式通知前请在可控的测试群验证。

## 查询和重试投递

用返回的 `notificationId` 通过 [tasks list](../README.zh-CN.md#使用) 查找全部投递任务。`show` 和 `retry` 需要使用单个投递任务的 ID。运维命令只输出元数据。

```sh
docker exec noticeflow node dist/main.js tasks list --status failed_final --config /run/noticeflow/config.yaml
docker exec noticeflow node dist/main.js tasks show DELIVERY_ID --config /run/noticeflow/config.yaml
docker exec noticeflow node dist/main.js backup create --config /run/noticeflow/config.yaml
docker exec noticeflow node dist/main.js backup list --config /run/noticeflow/config.yaml
```

按时间筛选时，给 `tasks list` 传入 UTC 时间，例如 `2026-10-31T00:00:00Z`。`--received-from` 包含起点，`--received-before` 不含终点，均按通知接收时间计算。排除故障后，仅对 `failed_final` 状态的投递将 `tasks show` 换成 `tasks retry`。重试可能导致重复发送。

- 队列最多容纳 1,000 个未完成的任务，最多同时发送四条。每个滚动分钟内，每个客户端最多调用 120 次，每个 Webhook 最多发起 20 次发送。飞书自行执行每秒五次的限制。限流响应可能让同一目的地暂停发送，重启和手动重试也受影响。
- 临时故障最多记录四次尝试，重试前分别等待 1、5、15 分钟。中断的尝试可能重新执行且不占用次数。已结束任务保留 90 天，未完成任务保留至结束。

## 备份与停服维护

每日自动备份和手动在线备份合计保留七份。请将验证过的备份复制到主机外，并按敏感数据保管。备份包含加密消息和密码哈希。只使用本机数据卷无法防范主机丢失。

下面两项操作都需要独占访问数据库，且会撤销已有授权。请使用已停止容器的原镜像和挂载，维护完成前保留该容器。以下任一准备命令失败时请停止操作。

```sh
IMAGE=$(docker inspect --format '{{.Image}}' noticeflow)
docker stop noticeflow
```

**重置管理员密码**时，在不回显的提示下输入新密码并确认。

```sh
docker run --rm -it --network none --volumes-from noticeflow "$IMAGE" \
  auth reset-password --config /run/noticeflow/config.yaml
```

**恢复备份**仅用于数据库恢复。将 `BACKUP_FILE` 替换为 `backup list` 返回的文件名。备份之后的变更可能丢失，备份中尚未完成的消息可能再次发送。

```sh
docker run --rm --network none --volumes-from noticeflow "$IMAGE" \
  backup restore BACKUP_FILE --config /run/noticeflow/config.yaml
```

确认返回 `restored`。恢复时会保留原 SQLite 数据库、WAL 和 SHM 文件，并暂停发送 60 秒。恢复中断会阻止服务启动，此时请重新执行恢复命令继续操作。在确认恢复成功且没有恢复标记引用保留目录之前，请保留该目录。

所选操作成功后，执行 `docker start noticeflow`，检查[健康状态](../README.zh-CN.md#使用)并重新授权客户端。投递和恢复机制详见[架构说明](architecture.md)。
