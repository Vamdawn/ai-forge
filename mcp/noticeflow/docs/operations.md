# Operating Noticeflow

English | [简体中文](operations.zh-CN.md)

These examples assume the container, volumes and configuration from the [installation guide](../README.md#install). For an image upgrade or rollback, follow the [deployment guide](deployment.md).

## HTTPS and OAuth

Set `server.publicBaseUrl` to the public HTTPS origin, optionally with a path. Omit trailing slashes, query strings and fragments. Use nonempty path segments with letters, digits, dots, underscores, tildes or hyphens. Do not use encoded paths or dot segments. Changing the base URL requires clients to authorize again.

Keep port 3000 and the root `/healthz` endpoint private. The server trusts one proxy. Have the TLS endpoint replace the forwarded host, protocol and client address. Preserve paths, query strings and cookies through discovery, authorization, consent and the return to the client.

- **Dedicated domain** — With `https://notice.example.com`, connect to `/mcp`. Forward the service routes, including `/auth` and its subpaths, `/interaction/`, `/token`, `/token/revocation`, `/.well-known/oauth-protected-resource/mcp` and `/.well-known/oauth-authorization-server`.
- **Shared domain** — With `https://notice.example.com/noticeflow`, connect to `/noticeflow/mcp`. Add the following location inside the matching Nginx HTTPS server block. Replace both host values. Keep the rest of the site on its original backend.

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

Run `nginx -t` before reloading. For the shared-domain example, check that the resource and issuer returned by the two discovery endpoints match the public MCP URL and base URL respectively.

```sh
curl -fsS https://notice.example.com/.well-known/oauth-protected-resource/noticeflow/mcp
curl -fsS https://notice.example.com/.well-known/oauth-authorization-server/noticeflow
```

Allow only exact HTTPS client metadata (CIMD) URLs. The [sample](../config.example.yaml) includes Claude Code and ChatGPT. For Codex, copy the complete URL displayed during login. Check the application, callback and permission before approving. Retry a mistyped password on the same page. Restart expired requests from the client. Verify discovery and tool listing with your client before trying a real send.

Local tests cover the 2025 stateless MCP handshakes and the 2026-07-28 protocol. Codex CLI 0.155.1 has completed local HTTPS authorization and submission with delivery disabled. Live Claude Code and ChatGPT connections and real WeCom and Feishu sends require separate verification.

## Destinations and messages

Keep the YAML and data key readable only by the service account. Store a separate, protected copy of the key. The server rejects unknown fields, duplicate YAML keys, missing targets and invalid webhook URLs. Restart to apply changes. Queued messages retain their original content and destinations.

- **WeCom** — Use the official HTTPS group webhook with one nonempty `key` parameter. Markdown including the escaped title must fit 4,096 UTF-8 bytes. Images, HTML, mentions, task checkboxes, footnotes and strikethrough are unsupported.
- **Feishu** — Use `https://open.feishu.cn/open-apis/bot/v2/hook/<token>`. Set `secret` to the signing key or remove the field if signing is off. JSON 2.0 cards need client 7.20 or later. The body must fit 20 KB. Images, HTML, card tags, task checkboxes, footnotes and more than four tables are unsupported.

If any destination rejects the input during preparation, nothing is queued. Messages are never split or truncated. Once accepted, each delivery can succeed or fail independently. Test with controlled groups before enabling production notifications.

## Inspect and retry deliveries

Use the returned `notificationId` to find all deliveries with [tasks list](../README.md#usage). Use a delivery's own ID for `show` or `retry`. Maintenance commands print metadata only.

```sh
docker exec noticeflow node dist/main.js tasks list --status failed_final --config /run/noticeflow/config.yaml
docker exec noticeflow node dist/main.js tasks show DELIVERY_ID --config /run/noticeflow/config.yaml
docker exec noticeflow node dist/main.js backup create --config /run/noticeflow/config.yaml
docker exec noticeflow node dist/main.js backup list --config /run/noticeflow/config.yaml
```

For a time range, pass `--received-from` (inclusive) and `--received-before` (exclusive) to `tasks list` in UTC, for example `2026-10-31T00:00:00Z`. Both filters use notification reception time. After fixing a failure, replace `tasks show` with `tasks retry` only for a `failed_final` delivery. A retry can send another copy.

- The queue allows 1,000 unfinished deliveries and four simultaneous sends. Limits are 120 calls per client and 20 send starts per webhook per rolling minute. Feishu's five-per-second limit is enforced by Feishu. Rate-limit responses can pause the entire destination across restarts and manual retries.
- Transient failures allow four recorded attempts with waits of 1, 5 and 15 minutes. Interrupted attempts can repeat without consuming this budget. Terminal records are kept for 90 days. Unfinished work is kept until it reaches a terminal state.

## Backups and offline maintenance

Daily and manual online backups share a seven-file retention limit. Copy verified backups off the host and protect them as sensitive data. They contain encrypted messages and password hashes. A named volume alone cannot protect against host loss.

Both operations below require exclusive access and revoke existing authorizations. Use the exact image and mounts of the stopped container. Keep the container until maintenance is complete. Stop if either preparation command fails.

```sh
IMAGE=$(docker inspect --format '{{.Image}}' noticeflow)
docker stop noticeflow
```

**Reset the administrator password** by entering and confirming the new password at the hidden prompts.

```sh
docker run --rm -it --network none --volumes-from noticeflow "$IMAGE" \
  auth reset-password --config /run/noticeflow/config.yaml
```

**Restore a backup** only when recovering the database. Replace `BACKUP_FILE` with a filename from `backup list`. Changes made since that backup may be lost and pending messages may be sent again.

```sh
docker run --rm --network none --volumes-from noticeflow "$IMAGE" \
  backup restore BACKUP_FILE --config /run/noticeflow/config.yaml
```

Check for `restored`. Restore preserves the previous SQLite database, WAL and SHM files and pauses sends for 60 seconds. An interrupted restore blocks startup. Rerun the restore command to continue. Keep the preserved directory until recovery is verified and no restore marker references it.

After the chosen operation succeeds, run `docker start noticeflow`, check [health](../README.md#usage) and authorize the client again. See [architecture](architecture.md) for the delivery and recovery guarantees.
