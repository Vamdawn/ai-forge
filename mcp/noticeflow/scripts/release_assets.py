"""Shared identity checks for the GitHub Release and its two container images."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tarfile

ARCHES = ("amd64", "arm64")
VERSION = r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}"
DIGEST = r"sha256:[a-f0-9]{64}"


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def source(version, existing):
    require(re.fullmatch(VERSION, version), "INVALID_RELEASE_VERSION")
    revision = git("rev-parse", "HEAD")
    if existing:
        ref = f"refs/tags/noticeflow@{version}"
        require(git("cat-file", "-t", ref) == "tag", "ANNOTATED_TAG_REQUIRED")
        revision = git("rev-parse", ref + "^{commit}")
        git("merge-base", "--is-ancestor", revision, "HEAD")
    pkg = json.loads(git("show", f"{revision}:mcp/noticeflow/package.json"))
    require(pkg["version"] == version, "RELEASE_VERSION_MISMATCH")
    return revision


def paths(directory, version, arch):
    prefix = f"noticeflow-{version}"
    suffix = "" if arch == "amd64" else f"-linux-{arch}"
    return (directory / f"{prefix}-linux-{arch}.tar.gz", directory / f"{prefix}{suffix}-SHA256SUMS.txt")


def release_digests(release, version, names):
    require(release["tagName"] == f"noticeflow@{version}"
            and not release["isDraft"] and not release["isPrerelease"], "NOT_PUBLISHED")
    digests = {a["name"]: a["digest"] for a in release["assets"] if a["name"] in names}
    require(all(re.fullmatch(DIGEST, digests.get(name) or "") for name in names), "RELEASE_ASSET_MISSING")
    return digests


def download(directory, version, arch):
    """Reuse the published bytes on a registry-only retry, including the original amd64 bundle."""
    tag = f"noticeflow@{version}"
    files = paths(directory, version, arch)
    release = json.loads(subprocess.check_output([
        "gh", "release", "view", tag, "--json", "tagName,isDraft,isPrerelease,assets",
    ]))
    digests = release_digests(release, version, [p.name for p in files])
    directory.mkdir()
    subprocess.run(["gh", "release", "download", tag, "--dir", directory,
                    "--pattern", files[0].name, "--pattern", files[1].name], check=True)
    for file in files:
        require(f"sha256:{digest(file)}" == digests[file.name], "RELEASE_DOWNLOAD_MISMATCH")


def verify(directory, version, revision, arch):
    archive, sums = paths(directory, version, arch)
    require(archive.is_file() and sums.is_file(), "RELEASE_ASSET_MISSING")
    sha = digest(archive)
    require(sums.read_text() == f"{sha}  {archive.name}\n", "ARCHIVE_CHECKSUM")
    with tarfile.open(archive, "r:gz") as tar:
        member = tar.getmember("bundle.json")
        require(member.isfile() and member.size < 8192, "BUNDLE_IDENTITY")
        bundle = json.load(tar.extractfile(member))
    expected = dict(version=version, tag=f"noticeflow@{version}", revision=revision,
                    platform=f"linux/{arch}", image=f"noticeflow:{version}-{arch}")
    require(all(bundle.get(k) == v for k, v in expected.items()), "BUNDLE_IDENTITY")
    print(f"Verified {archive.name} at {revision} (SHA-256 {sha})", flush=True)
    return archive, sums


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version")
    parser.add_argument("--existing", action="store_true")
    args = parser.parse_args()
    version = args.version or json.loads(Path("mcp/noticeflow/package.json").read_text())["version"]
    revision = source(version, args.existing)
    print(f"version={version}\nrevision={revision}")
