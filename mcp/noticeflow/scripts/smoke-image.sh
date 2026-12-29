#!/usr/bin/env bash
# Run the actual archived image with temporary volumes and no external network.
set -euo pipefail
dir=$(mktemp -d)
container=''
cleanup() {
    if [[ -n "$container" ]]; then docker rm -fv "$container" >/dev/null; fi
    rm -rf -- "$dir"
}
trap cleanup EXIT
arch=${3:-amd64}
if [[ -n "${4:-}" ]]; then
    # A fresh runner, a public digest and a config from the matching Git tag.
    image=$1
    docker pull --platform "linux/$arch" "$image"
    cp "$4" "$dir/config.example.yaml"
    cd "$dir"
else
    tar -xzf "$1" -C "$dir"
    cd "$dir"
    sha256sum -c SHA256SUMS
    image=$(jq -er '.image' bundle.json)
    docker image load --input image.tar
fi
docker image inspect "$image" | jq -e --arg rev "$2" --arg arch "$arch" '
    .[0] | .Os == "linux" and .Architecture == $arch and .Config.User == "node"
    and .Config.Labels["org.opencontainers.image.revision"] == $rev' >/dev/null
mkdir -m 755 config
cp config.example.yaml config/config.yaml
openssl rand -base64 32 > config/data-key
chmod 644 config/*
container=$(docker run -d --pull never --network none --stop-timeout 30 \
    --mount "type=bind,src=$dir/config,dst=/run/noticeflow,readonly" \
    --mount type=volume,dst=/data --mount type=volume,dst=/backup "$image")
healthy() {
    for _ in {1..30}; do
        if docker exec "$container" node --input-type=module -e '
            const res = await fetch("http://127.0.0.1:3000/healthz");
            const s = await res.json();
            if (process.getuid() !== 1000 || !res.ok || s.process !== "ok" ||
                s.database !== "ok" || s.worker !== "running") process.exit(1);
        ' 2>/dev/null; then return 0; fi
        sleep 1
    done
    echo "Image did not become healthy" >&2
    docker logs --tail 20 "$container" >&2
    return 1
}
healthy
docker exec "$container" node dist/main.js backup create --config /run/noticeflow/config.yaml
sed -i '/initialAdminPassword:/d' config/config.yaml
docker restart "$container" >/dev/null
healthy
echo "Non-root startup, database backup and persistent restart passed"
