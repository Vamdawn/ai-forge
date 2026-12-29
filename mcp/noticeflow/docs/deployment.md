# Noticeflow Deployment

Use this procedure to update an existing single-instance Docker Compose deployment. Choose a verified release or build a specific Git commit, then replace only the application image. First installation and database recovery are separate procedures. See the [README](../README.md) and [architecture](architecture.md).

## Use GHCR

Docker automatically selects `linux/amd64` or `linux/arm64` for the public image. Use a full version such as `ghcr.io/vamdawn/noticeflow:0.1.0`. For production, compare the index digest with the reviewed **Publish Noticeflow** run, record it alongside the annotated tag's commit, and set `INDEX_DIGEST` to that `sha256:…` value. No registry login is needed.

```sh
image=ghcr.io/vamdawn/noticeflow
docker buildx imagetools inspect "$image:0.1.0"
IMAGE_REFERENCE="$image@${INDEX_DIGEST:?set the reviewed OCI index digest}"
docker pull "$IMAGE_REFERENCE"
docker image inspect --format \
  '{{index .Config.Labels "org.opencontainers.image.revision"}} {{.Os}}/{{.Architecture}} {{.Id}}' \
  "$IMAGE_REFERENCE"
```

Require the expected revision and platform. For upgrades, complete the preflight below, preserve the old image for rollback, then continue at [Back up and prepare](#back-up-and-prepare) with this digest reference. Use `mcp/noticeflow/scripts/check-compose-update.py` from the reviewed checkout.

## Use a published bundle

Select the exact `noticeflow@X.Y.Z` [GitHub release](https://github.com/Vamdawn/ai-forge/releases?q=noticeflow). Each archive contains a Docker image, a manifest, an example configuration, the Compose checker and inner checksums. The first release (`0.1.0`) has only an amd64 archive. Subsequent releases include a separate arm64 pair. Pin the expected commit and archive SHA-256 from the reviewed release. In an empty directory on Linux, set `ARCHIVE_SHA256` to the expected hex digest, then run the following with the target version and architecture.

```sh
version=0.1.0
arch=amd64
archive="noticeflow-$version-linux-$arch.tar.gz"
sums="noticeflow-$version-SHA256SUMS.txt"
if [ "$arch" = arm64 ]; then sums="noticeflow-$version-linux-arm64-SHA256SUMS.txt"; fi
gh release download "noticeflow@$version" --repo Vamdawn/ai-forge \
  --pattern "$archive" --pattern "$sums"
printf '%s  %s\n' "${ARCHIVE_SHA256:?set the reviewed hash}" "$archive" | sha256sum -c - &&
  sha256sum -c "$sums" && tar -xzf "$archive" && sha256sum -c SHA256SUMS && cat bundle.json
```

Confirm the manifest version, tag, commit and platform. For a new installation, load `image.tar` with `docker image load --input image.tar` and set `IMAGE` to the manifest's image name in the [run instructions](../README.md#usage). For upgrades, follow the preflight below, skip the local build and resume at server-side verification. Keep real configuration and deployment credentials outside public workflows.

## Publish images and bundles

[Noticeflow CI](../../../.github/workflows/noticeflow-ci.yml) runs on affected pull requests and pushes to `main`. Native amd64 and arm64 runners test the source, then load each archived image and check non-root startup, database backup and persistent restart without outbound networking. Skopeo imports the two tested archives into an OCI layout and verifies an offline copy of the complete index. No second build is needed for the registry.

Dispatch [Publish Noticeflow](../../../.github/workflows/publish-noticeflow.yml) from `main` with the exact `version`. Leave `publish` off to rehearse either path without writing Git tags, releases or packages. Neither path deploys a container.

- **New release** — First commit the prepared version, lockfile, both filed changelogs and root index entries following the [release rules](../../../docs/versioning-and-release.md). Enable `publish` and leave `registry_only` off. The workflow checks the current main tip, pushes an annotated tag, attaches both tested bundles and checksums to a draft, downloads and verifies all four files, then publishes the release and its GHCR index.
- **GHCR only** — Enable `registry_only` for an existing published version. This checks the annotated tag, recovers the matching release assets by digest and skips the GitHub Release writer. Only the missing `0.1.0` arm64 image is built from the tagged source. Enable `publish` to upload the index under the exact version. A different existing digest fails the run.

If interrupted, inspect the tag and draft before retrying. A matching annotated tag can be reused. Preserve published assets. For a failed registry step, re-run the failed job with its original OCI artifact. For the first publication, the owner must make the [GHCR package public](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility) once. To verify anonymous pulls, run **Noticeflow CI** with `registry_version` and the published index `digest`. Both native runners check the version mapping and run the pinned image.

## Maintain the package page

The [GHCR package](https://github.com/Vamdawn/noticeflow/pkgs/container/noticeflow) displays the root README of its linked [documentation repository](https://github.com/Vamdawn/noticeflow). Edit the [English](../README.md) and [Chinese](../README.zh-CN.md) guides in `ai-forge`. After merging a documentation change, run [Sync Noticeflow README](https://github.com/Vamdawn/noticeflow/actions/workflows/sync-readme.yml) on `main` in the documentation repository. It copies both guides and the license, resolving local support links back to the source repository.

Keep source code, issues, releases, the OCI source label and the publishing workflow in `Vamdawn/ai-forge`. If the package association changes, check **Manage Actions access** for at least **Write** on `Vamdawn/ai-forge`. Run [Verify Noticeflow GHCR access](../../../.github/workflows/verify-noticeflow-access.yml) from its `main` branch to open and cancel an empty upload using the workflow token. This check writes no image or tag. Verify public reads separately with the anonymous CI run described above.

## Deployment record

Keep a private record in the ignored `tmp/noticeflow/` directory or outside the repository. Record the SSH alias, server platform, Compose project/service and every Compose file, container name, configuration path, mounts, networks, proxy-variable presence, port bindings, healthcheck, and stop timeout. Keep passwords and token values in their existing credential stores. Local records require separate secure retention when moving or cleaning the checkout.

Refresh this record from running containers before each update. Image tags and cached server source directories are insufficient evidence of the deployed revision. Record both the current image reference and ID; inspect `org.opencontainers.image.revision` when present. Keep personal addresses, server profiles, inspection output, bundles, and operation history outside tracked files.

## Select and verify the source

1. Commit the intended change and resolve the target to a full Git commit SHA. In a clean checkout of that commit, run the asset's `npm ci --ignore-scripts`, `npm run typecheck`, `npm test`, and `npm run build`, plus the repository documentation checks.
2. Review changes since the deployed revision, especially configuration validation, database migrations, encryption, authorization storage, and the Dockerfile. Establish database rollback compatibility before switching; an unknown deployed revision requires image/source evidence rather than assuming the server's cached checkout is current.
3. Confirm the deployment platform and available disk space. Keep one application instance and retain the current database, data key, issuer URL, routing configuration, proxy settings, networks, mounts, port bindings, healthcheck, and restart policy. Allow sufficient time for graceful shutdown; the normal HTTP drain deadline is 12 seconds, so 30 seconds is a suitable starting stop timeout.

## Build and transfer

Run from the repository root with `TARGET_COMMIT`, `PLATFORM`, and a new `BUNDLE_DIRECTORY` set from the private deployment record:

```sh
node mcp/noticeflow/scripts/build-image.ts \
  "$TARGET_COMMIT" "$PLATFORM" "$BUNDLE_DIRECTORY"
```

The script requires Node.js 24, Git, tar, Docker and Buildx. It accepts `linux/amd64` or `linux/arm64`, archives only runtime build inputs from the specified commit, and builds with a revision label and platform-specific commit tag. It verifies the built platform and revision before exporting `image.tar`, `bundle.json`, and `SHA256SUMS`. Prototypes, deployment files and working-tree edits are excluded. Existing output directories are refused; output inside the checkout must be under `tmp/`. Failed builds have no completion marker (`SHA256SUMS`); use a fresh directory for a retry.

Transfer the complete bundle and [configuration checker](../scripts/check-compose-update.py) over the existing SSH connection. Keep the checked bundle for rollback/audit; a source commit pins application inputs, while mutable upstream image tags or package repositories can still change rebuild results. The archive checksum identifies the exact transported artifact.

On the server, verify the bundle before loading it:

```sh
cd "$REMOTE_BUNDLE_DIRECTORY"
sha256sum -c SHA256SUMS
docker image load --input image.tar
docker image inspect --format \
  '{{index .Config.Labels "org.opencontainers.image.revision"}} {{.Os}}/{{.Architecture}} {{.Id}}' \
  "$IMAGE_REFERENCE"
```

Require the image reference, revision and platform to match `bundle.json` and the chosen target. Record the loaded image ID on the deployment host and later compare the running container with that ID. Build-host and deployment-host IDs can differ across image-store/export formats. Preserve the old image ID under a rollback tag before changing configuration.

## Back up and prepare

Create a protected operation directory on the server. Preserve all active Compose files, required interpolation inputs and the effective Compose JSON. Effective configuration can contain credentials: use a directory accessible only to its owner and a restrictive umask, and keep it on the server. Use the same project name, project directory, ordered Compose files and interpolation environment for every command, including configuration checks and rollback. Retain the original data key separately from database backups.

```sh
docker exec "$APP_CONTAINER" node dist/main.js backup create --config "$CONFIG_PATH"
```

Require a successful, verified backup and record its metadata. Edit only the selected service's image reference in the existing Compose configuration. Capture the effective configuration before and after the edit, then run the checker with those protected JSON files:

```sh
python3 check-compose-update.py \
  "$BEFORE_JSON" "$AFTER_JSON" "$SERVICE" "$IMAGE_REFERENCE"
```

The checker permits only `services.<service>.image` to change; every other effective setting and service must be identical. It prints only a pass/fail marker. A rejection stops the image-only update and requires a separate review of the configuration change. When dependencies or configuration must change, plan that migration explicitly rather than bypassing this check.

## Switch and verify

After reviewing the backup, preserved configuration, loaded image and rollback path, update the selected service. The following example has one Compose file; supply every recorded `-f` argument in its original order when more than one is active:

```sh
docker compose --project-directory "$COMPOSE_DIRECTORY" \
  -p "$PROJECT" -f "$COMPOSE_FILE" \
  up -d --no-deps --no-build --pull never --wait --wait-timeout 120 "$SERVICE"
```

Compose recreates the service for its new image while preserving mounted data. A failure or timeout does not automatically roll back; inspect state and use the prepared rollback path. Require the configured healthcheck to report `healthy`; Compose's wait option alone only establishes `running` for a service without a healthcheck.

Verify the running image ID and revision, unchanged mounts/ports/networks/proxy-variable presence, internal `/healthz`, public OAuth discovery, and an existing host connection. Verify any changed OAuth interaction through one authorization attempt. A real notification is a separate external side effect and requires explicit authorization.

After acceptance, update the private deployment record with the target revision, image reference/ID, archive checksum, backup metadata and verification results. Keep the previous image and protected operation directory until the rollback retention period has passed. This is deployment of a commit, independent of an asset semver release.

## Roll back

For a compatible image-only update, restore the preserved Compose configuration, selecting the pinned old image ID/tag, and run the same scoped Compose command. Verify health, image identity, configuration and the existing connection again. Keep the current database and original key in place.

A schema-changing update needs its own recovery plan: the older binary may reject the newer schema. Database restore is a stopped-service maintenance operation; it revokes authorization and pauses delivery, so it is not the ordinary image rollback mechanism. Follow the documented recovery procedure and record any necessary host reauthorization.

## References

- [Compose production updates](https://docs.docker.com/compose/how-tos/production/)
- [Compose up and health waiting](https://docs.docker.com/reference/cli/docker/compose/up/)
- [Docker exporters](https://docs.docker.com/build/exporters/)
- [Image save](https://docs.docker.com/reference/cli/docker/image/save/)
