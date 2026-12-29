#!/usr/bin/env python3
"""Verify CI output, then optionally publish the exact tested archives."""
import argparse
from pathlib import Path
import re
import subprocess
import tempfile

from release_assets import ARCHES, digest, download, git, require, source, verify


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
    parser.add_argument("--arch", choices=ARCHES)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--publish", action="store_true")
    mode.add_argument("--download", action="store_true")
    mode.add_argument("--existing", action="store_true")
    args = parser.parse_args()
    version, revision = args.version, args.revision
    require(not (args.publish and args.arch), "BOTH_PLATFORMS_REQUIRED")
    require(revision == source(version, args.download or args.existing), "COMMIT_MISMATCH")
    if args.download:
        require(args.arch, "PLATFORM_REQUIRED")
        download(args.directory, version, args.arch)
    tag = f"noticeflow@{version}"
    files = []
    for arch in ([args.arch] if args.arch else ARCHES):
        files.extend(verify(args.directory, version, revision, arch))
    if not args.publish:
        return

    expected = {file.name: digest(file) for file in files}
    notes = notes_for(version, tag)
    require(git("ls-remote", "origin", "refs/heads/main").split()[:1] == [revision],
            "MAIN_HAS_MOVED")
    push_tag(tag, revision)
    # Do not update an existing release or overwrite an asset. A failed upload
    # stays in draft for inspection before an operator chooses how to retry.
    subprocess.run(["gh", "release", "create", tag, *files,
                    "--verify-tag", "--draft", "--title", tag, "--notes-file", "-"],
                   input=notes, text=True, check=True)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["gh", "release", "download", tag, "--dir", tmp], check=True)
        require({p.name: digest(p) for p in Path(tmp).iterdir()} ==
                expected, "RELEASE_DOWNLOAD_MISMATCH")
    subprocess.run(["gh", "release", "edit", tag, "--draft=false", "--verify-tag",
                    "--latest=false"], check=True)


if __name__ == "__main__":
    main()
