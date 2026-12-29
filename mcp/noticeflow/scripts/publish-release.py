#!/usr/bin/env python3
"""Verify CI output, then optionally publish the exact tested archive."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tarfile
import tempfile


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def notes_for(version, tag):
    sections = []
    for name in ("CHANGELOG.md", "CHANGELOG.zh-CN.md"):
        body = Path("mcp/noticeflow", name).read_text()
        headings = re.split(r"^## ", body, flags=re.M)
        require(len(headings) >= 3 and headings[1].strip() == "[Unreleased]",
                "RELEASE_NOT_PREPARED")
        title, _, entries = headings[2].partition("\n")
        require(re.fullmatch(r"\[" + re.escape(version) + r"\] - \d{4}-\d{2}-\d{2}", title)
                and entries.strip() and f"`{tag}`" in Path(name).read_text(),
                "RELEASE_NOT_PREPARED")
        # Resolve changelog-relative links from the release page.
        entries = re.sub(r"\]\((README(?:\.zh-CN)?\.md[^)]*)\)",
                         rf"](https://github.com/Vamdawn/ai-forge/blob/{tag}/mcp/noticeflow/\1)",
                         entries)
        sections.append(entries.strip())
    return "\n\n---\n\n".join(sections) + "\n"


def push_tag(tag, revision):
    ref = f"refs/tags/{tag}"
    if not git("ls-remote", "--refs", "origin", ref):
        git("-c", "user.name=github-actions[bot]", "-c",
            "user.email=41898282+github-actions[bot]@users.noreply.github.com",
            "tag", "-a", tag, revision, "-m", f"Release {tag}")
        git("push", "origin", f"{ref}:{ref}")
    # Lightweight tags have no peeled ref. Never retarget or replace any tag.
    require(git("ls-remote", "origin", ref + "^{}").split()[:1] == [revision],
            "TAG_CONFLICT")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version")
    parser.add_argument("revision")
    parser.add_argument("directory", type=Path)
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args()
    version, revision = args.version, args.revision
    require(re.fullmatch(r"(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}", version)
            and json.loads(Path("mcp/noticeflow/package.json").read_text())["version"] == version,
            "RELEASE_VERSION_MISMATCH")
    require(re.fullmatch("[a-f0-9]{40}", revision) and git("rev-parse", "HEAD") == revision,
            "COMMIT_MISMATCH")
    tag = f"noticeflow@{version}"
    archive = args.directory / f"noticeflow-{version}-linux-amd64.tar.gz"
    checksums = args.directory / f"noticeflow-{version}-SHA256SUMS.txt"
    sha = digest(archive)
    require(checksums.read_text() == f"{sha}  {archive.name}\n", "ARCHIVE_CHECKSUM")
    with tarfile.open(archive, "r:gz") as tar:
        member = tar.getmember("bundle.json")
        require(member.isfile() and member.size < 8192, "BUNDLE_IDENTITY")
        bundle = json.load(tar.extractfile(member))
    expected = dict(version=version, tag=tag, revision=revision, platform="linux/amd64",
                    image=f"noticeflow:{version}-amd64")
    require(all(bundle.get(k) == v for k, v in expected.items()), "BUNDLE_IDENTITY")
    print(f"Verified {archive.name} at {revision} (SHA-256 {sha})", flush=True)
    if not args.publish:
        return

    notes = notes_for(version, tag)
    require(git("ls-remote", "origin", "refs/heads/main").split()[:1] == [revision],
            "MAIN_HAS_MOVED")
    push_tag(tag, revision)
    # Do not update an existing release or overwrite an asset. A failed upload
    # stays in draft for inspection before an operator chooses how to retry.
    subprocess.run(["gh", "release", "create", tag, str(archive), str(checksums),
                    "--verify-tag", "--draft", "--title", tag, "--notes-file", "-"],
                   input=notes, text=True, check=True)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["gh", "release", "download", tag, "--dir", tmp], check=True)
        require({p.name: digest(p) for p in Path(tmp).iterdir()} ==
                {archive.name: sha, checksums.name: digest(checksums)}, "RELEASE_DOWNLOAD_MISMATCH")
    subprocess.run(["gh", "release", "edit", tag, "--draft=false", "--verify-tag",
                    "--latest=false"], check=True)


if __name__ == "__main__":
    main()
