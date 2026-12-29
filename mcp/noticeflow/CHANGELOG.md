# Noticeflow Changelog

English | [简体中文](CHANGELOG.zh-CN.md)

## [Unreleased]

### Added

- Pull one version from GHCR on Linux/amd64 and Linux/arm64 without signing in, or continue deploying offline. New GitHub releases include a bundle and checksum for each platform, keeping the original amd64 filenames.
- The manual publication workflow tests each image on its native platform and defaults to a rehearsal. An existing release can be published to GHCR separately while preserving its Git tag and assets.

### Changed

- The container package now has a dedicated bilingual Noticeflow guide with a version-matched setup, a sample tool call and links to operations and recovery instructions.

## [0.1.0] - 2026-10-31

### Added

- An experimental Node.js 24 remote MCP notification server. Existing hosts connect over Streamable HTTP and submit prepared notifications through `submit_notification(topic, title, content)`.
- OAuth authorization with exact CIMD client allowlisting, PKCE, rotating refresh tokens, and revocation, keeping connection credentials under host control. A responsive connection panel separates administrator verification from permission consent, with password visibility, cancellation, and retry or expiry guidance.
- Topic-based routing to one or more Targets, with encrypted SQLite storage and atomic acceptance of the complete fanout. `accepted` means durably queued; repeated submissions create distinct notifications.
- Asynchronous WeCom `markdown_v2` delivery with content validation, persistent destination quotas and shared cooldowns, bounded retries, and recovery of interrupted work. Delivery can fail or be duplicated; successful reception does not guarantee arrival.
- Feishu custom robot delivery through `channel: feishu-webhook`, sending JSON 2.0 cards with optional signature verification. It shares the queue, quotas, cooldowns, and retries with WeCom, and rejects content Feishu cannot render safely instead of truncating it.
- Metadata-only task queries, manual retry of final failures, offline administrator password reset, and verified online backups with exclusive, resumable recovery and authorization revocation.
- A non-root Docker image and configurable HTTPS deployment subpaths, allowing Noticeflow to share a reverse-proxied site while keeping configuration and data keys outside the repository. A commit-based image packager produces platform-checked bundles and checksums; the deployment procedure covers backup, an image-only Compose configuration guard, scoped updates, verification, and rollback with private machine records outside Git.

See [Limitations](README.md#limitations) for the supported scope and [Operations](docs/operations.md) for deployment checks.
