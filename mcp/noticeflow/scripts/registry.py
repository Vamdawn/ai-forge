#!/usr/bin/env python3
"""Assemble the two smoke-tested Docker archives as one OCI index, or promote it unchanged."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import tarfile
import tempfile

from release_assets import ARCHES, DIGEST, VERSION, digest, require, source, verify

IMAGE = "ghcr.io/vamdawn/noticeflow"
REF = "org.opencontainers.image.ref.name"
INDEX = "application/vnd.oci.image.index.v1+json"
MANIFEST = "application/vnd.oci.image.manifest.v1+json"


def sha(data):
    return "sha256:" + hashlib.sha256(data).hexdigest()


def read_blob(root, desc):
    require(re.fullmatch(DIGEST, desc["digest"]), "INVALID_DIGEST")
    path = root / "blobs" / "sha256" / desc["digest"][7:]
    require(path.stat().st_size == desc["size"] <= 4 * 1024 * 1024, "BLOB_SIZE")
    data = path.read_bytes()
    require(sha(data) == desc["digest"], "BLOB_DIGEST")
    return json.loads(data)


def assemble(root, version, revision):
    # Skopeo stores the two imports as named references in the same OCI layout.
    entries = json.loads((root / "index.json").read_bytes())["manifests"]
    images = {entry["annotations"][REF]: entry for entry in entries}
    require(len(entries) == len(ARCHES) and set(images) == set(ARCHES), "PLATFORM_SET")
    manifests = []
    for arch in ARCHES:
        desc = images[arch]
        require(desc["mediaType"] == MANIFEST, "NOT_SINGLE_PLATFORM")
        manifest = read_blob(root, desc)
        config = read_blob(root, manifest["config"])
        platform = {"os": "linux", "architecture": arch}
        require(all(config.get(k) == v for k, v in platform.items())
                and config["config"]["User"] == "node"
                and config["config"]["Labels"]["org.opencontainers.image.revision"] == revision,
                "IMAGE_IDENTITY")
        manifests.append(dict(mediaType=MANIFEST, size=desc["size"], digest=desc["digest"], platform=platform))
    index = {
        "schemaVersion": 2, "mediaType": INDEX, "manifests": manifests,
        "annotations": {
            "org.opencontainers.image.source": "https://github.com/Vamdawn/ai-forge",
            "org.opencontainers.image.description": "Noticeflow remote MCP notification server",
            "org.opencontainers.image.licenses": "MIT",
            "org.opencontainers.image.revision": revision,
            "org.opencontainers.image.version": version,
        },
    }
    data = json.dumps(index, sort_keys=True, separators=(",", ":")).encode()
    key = sha(data)
    (root / "blobs" / "sha256" / key[7:]).write_bytes(data)
    named = dict(mediaType=INDEX, size=len(data), digest=key, annotations={REF: version})
    (root / "index.json").write_text(json.dumps({"schemaVersion": 2, "manifests": [named]}))
    return key


def prepare(root, version, revision, directory):
    require(re.fullmatch("[a-f0-9]{40}", revision), "COMMIT_MISMATCH")
    with tempfile.TemporaryDirectory() as tmp:
        image = Path(tmp) / "image.tar"
        for arch in ARCHES:
            archive, _ = verify(directory, version, revision, arch)
            with tarfile.open(archive, "r:gz") as tar:
                member = tar.getmember("image.tar")
                require(member.isfile(), "INVALID_IMAGE")
                with image.open("wb") as stream:
                    shutil.copyfileobj(tar.extractfile(member), stream)
                require(digest(image) == json.load(tar.extractfile("bundle.json"))["sha256"], "IMAGE_CHECKSUM")
            subprocess.run(["skopeo", "copy", f"docker-archive:{image}", f"oci:{root}:{arch}"], check=True)
        key = assemble(root, version, revision)
        # Exercise the same all-platform, digest-preserving copy in a local sandbox.
        subprocess.run(["skopeo", "copy", "--all", "--preserve-digests",
                        f"oci:{root}:{version}", f"oci:{tmp}/check:{version}"], check=True)
        raw = subprocess.check_output(["skopeo", "inspect", "--raw", f"oci:{tmp}/check:{version}"])
        require(sha(raw) == key, "INDEX_DIGEST_MISMATCH")
        return key


def remote_digest(ref):
    result = subprocess.run(["skopeo", "inspect", "--raw", ref], capture_output=True)
    if result.returncode == 0:
        return sha(result.stdout)
    # Never treat permission, transport or other registry errors as a missing tag.
    if re.search(rb"\b(?:manifest|name) unknown\b", result.stderr.lower()):
        return None
    raise SystemExit(result.stderr.decode(errors="replace"))


def publish(root, version, key):
    ref = f"docker://{IMAGE}:{version}"
    current = remote_digest(ref)
    if current is not None:
        require(current == key, "TAG_CONFLICT")
        return
    subprocess.run(["skopeo", "copy", "--all", "--preserve-digests",
                    f"oci:{root}:{version}", ref], check=True)
    require(remote_digest(ref) == key, "INDEX_DIGEST_MISMATCH")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version")
    parser.add_argument("layout", type=Path)
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument("--prepare", nargs=2, metavar=("COMMIT", "BUNDLES"))
    action.add_argument("--publish", metavar="DIGEST")
    args = parser.parse_args()
    require(re.fullmatch(VERSION, args.version), "INVALID_RELEASE_VERSION")
    if args.prepare:
        revision, directory = args.prepare
        key = prepare(args.layout, args.version, revision, Path(directory))
    else:
        key = args.publish
        require(re.fullmatch(DIGEST, key), "INVALID_DIGEST")
        raw = subprocess.check_output(["skopeo", "inspect", "--raw", f"oci:{args.layout}:{args.version}"])
        require(sha(raw) == key, "INDEX_DIGEST_MISMATCH")
        annotations = json.loads(raw)["annotations"]
        require(annotations["org.opencontainers.image.version"] == args.version and
                annotations["org.opencontainers.image.revision"] == source(args.version, True), "TAG_CONFLICT")
        publish(args.layout, args.version, key)
    print(f"{IMAGE}@{key}")


if __name__ == "__main__":
    main()
