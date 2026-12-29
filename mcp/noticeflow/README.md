# Noticeflow

English | [简体中文](README.zh-CN.md)

Noticeflow is an experimental, self-hosted [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server that sends notifications to WeCom and Feishu group chats. The server runs on Node.js 24 and exposes one tool, `submit_notification`, over Streamable HTTP with OAuth.

For example, route a CI failure to both your WeCom and Feishu groups with one call to the `build-failure` topic. Noticeflow keeps webhook credentials on the server, queues one delivery per destination in SQLite and retries transient failures.

[Source code](https://github.com/Vamdawn/ai-forge/tree/main/mcp/noticeflow) · [Container image](https://github.com/Vamdawn/noticeflow/pkgs/container/noticeflow) · [Releases](https://github.com/Vamdawn/ai-forge/releases?q=noticeflow) · [Issues](https://github.com/Vamdawn/ai-forge/issues)

## Install

Use Docker on Linux (`amd64` or `arm64`), an HTTPS reverse proxy and a group robot for a test chat. Docker selects the native platform. The public image includes Node.js.

```sh
IMAGE=ghcr.io/vamdawn/noticeflow:0.1.0
docker pull "$IMAGE"
```

For an existing installation, follow the [upgrade and rollback guide](docs/deployment.md). For offline hosts, [verify and load the release archive](docs/deployment.md#use-a-published-bundle) and set `IMAGE` to its local image name. The `0.1.0` archive supports amd64 only.

**First installation only.** Run these commands in one shell. The image runs as UID 1000. Use a host account with UID 1000 or arrange equivalent private read access for that UID. Never replace a key used by an existing database.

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

Edit `$CONF/config.yaml` before starting. Set your public HTTPS URL, choose an initial administrator password and allow only the clients you use. Replace the sample webhook URLs. Remove unused targets from both `targets` and `topics.build-failure.targets`. See [Configuration](#configuration).

## Usage

Start one instance with persistent data and backup volumes. The published port listens only on the host's loopback interface.

```sh
docker run -d --name noticeflow --stop-timeout 30 --restart unless-stopped \
  -p 127.0.0.1:3000:3000 \
  --mount type=volume,src=noticeflow-data,dst=/data \
  --mount type=volume,src=noticeflow-backup,dst=/backup \
  --mount "type=bind,src=$CONF,dst=/run/noticeflow,readonly" \
  "$IMAGE"
curl -fsS --retry 10 --retry-connrefused --retry-delay 1 http://127.0.0.1:3000/healthz
```

Check for `{"process":"ok","database":"ok","worker":"running"}`. Remove `auth.initialAdminPassword` from the file after initialization and run `docker restart noticeflow`. Keep the data key separate from backups. Losing it makes stored messages and authorizations unrecoverable.

[Configure HTTPS and OAuth discovery](docs/operations.md#https-and-oauth), then add `https://notice.example.com/mcp` to your client using your own domain. Sign in and approve the requesting client. To check the connection without sending anything, list tools and look for `submit_notification`.

**Calling the tool sends a real notification.** Use a test chat for these example arguments.

```json
{
  "topic": "build-failure",
  "title": "Build 42 failed",
  "content": "The **API** tests failed. Check the CI log before retrying."
}
```

An `accepted` response means all deliveries have been queued. Each call creates a new notification, so check the returned `notificationId` before resubmitting.

```sh
docker exec noticeflow node dist/main.js tasks list \
  --notification YOUR_NOTIFICATION_ID --config /run/noticeflow/config.yaml
```

## Configuration

Use [config.example.yaml](config.example.yaml) as a template. Restart after editing. Queued deliveries keep their original destinations.

| Setting | What to supply |
| --- | --- |
| `server.publicBaseUrl` | Public HTTPS URL, optionally with a path such as `/noticeflow`. Omit the trailing slash. Append `/mcp` when configuring the client. |
| `auth.allowedClientIds` | Exact HTTPS client metadata URLs (CIMD). For Codex, use the complete URL shown during login, including its callback ID. |
| `targets` | A named `wecom-webhook` or `feishu-webhook` for each group. Set the Feishu signing `secret` or remove the field if signing is off. |
| `topics` | Each topic maps to one or more target names. The sample routes `build-failure` to both robots. |
| `storage` | Absolute paths inside the container. Keep the sample paths when using the mounts above. |

## Limitations

- One administrator, one running instance and local SQLite storage. Clients must support OAuth and Streamable HTTP.
- Delivery is asynchronous. A retry after interruption can send a duplicate. Unsupported or oversized messages are rejected in full.
- WeCom Markdown is limited to 4,096 UTF-8 bytes including the title. Feishu cards are limited to 20 KB.

Automated tests simulate clients and robots. Verify your client and real delivery in a test group before routing production alerts. See [Operations](docs/operations.md) for message restrictions, queue limits, retries, backups and recovery.

## Development

From the [ai-forge](https://github.com/Vamdawn/ai-forge) repository root, use Node.js 24, npm, Python 3 and a native build toolchain.

```sh
cd mcp/noticeflow
npm ci --ignore-scripts
npm run typecheck
npm test
npm run build
```

The server and CLI live in `src/`. Tests in `test/` use temporary databases and simulated webhooks. To build a local image, run `docker build -t noticeflow:local .` from this directory.

[@Vamdawn](https://github.com/Vamdawn) maintains Noticeflow in [ai-forge](https://github.com/Vamdawn/ai-forge/tree/main/mcp/noticeflow). Open issues and pull requests there. Include tests for behavior changes and remove credentials and private message contents from reports.

## Links

[Architecture](docs/architecture.md) · [Glossary](GLOSSARY.md) · [Changelog](CHANGELOG.md) · [Release conventions](../../docs/versioning-and-release.md) · [MIT license](../../LICENSE)
