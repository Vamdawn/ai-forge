import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/publish-release.py", import.meta.url));

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "noticeflow-publish-"));
  const repo = join(root, "repo");
  const asset = join(repo, "mcp/noticeflow");
  const files = join(root, "artifacts");
  const bundle = join(root, "bundle");
  for (const dir of [asset, files, bundle]) mkdirSync(dir, { recursive: true });
  const git = (...args: string[]) => execFileSync("git", args, { cwd: repo, encoding: "utf8", stdio: "pipe" }).trim();
  git("init", "--quiet", "-b", "main");
  git("init", "--quiet", "--bare", join(root, "remote"));
  git("remote", "add", "origin", join(root, "remote"));
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.invalid");
  git("config", "commit.gpgsign", "false");
  git("config", "tag.gpgsign", "false");
  git("config", "core.hooksPath", "/dev/null");
  for (const name of ["CHANGELOG.md", "CHANGELOG.zh-CN.md"]) {
    writeFileSync(join(asset, name), "# Product\n\n## [Unreleased]\n\n## [1.2.3] - 2026-11-01\n\n### Added\n\n- Release entry\n");
    writeFileSync(join(repo, name), "- `noticeflow@1.2.3` (2026-11-01) — summary\n");
  }
  writeFileSync(join(asset, "package.json"), JSON.stringify({ version: "1.2.3" }));
  git("add", ".");
  git("commit", "-qm", "chore(noticeflow): release 1.2.3");
  git("push", "origin", "main");
  const revision = git("rev-parse", "HEAD");
  const digest = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
  const name = "noticeflow-1.2.3-linux-amd64.tar.gz";
  const archive = join(files, name);
  function pack(sha: string, arch = "amd64", reported = arch) {
    const file = "noticeflow-1.2.3-linux-" + arch + ".tar.gz";
    const sum = "noticeflow-1.2.3" + (arch === "amd64" ? "" : "-linux-" + arch) + "-SHA256SUMS.txt";
    writeFileSync(join(bundle, "bundle.json"), JSON.stringify({
      version: "1.2.3", tag: "noticeflow@1.2.3", revision: sha, image: "noticeflow:1.2.3-" + reported, platform: "linux/" + reported,
    }));
    execFileSync("tar", ["-czf", join(files, file), "-C", bundle, "bundle.json"]);
    writeFileSync(join(files, sum), digest(join(files, file)) + "  " + file + "\n");
  }
  pack(revision);
  pack(revision, "arm64");
  writeFileSync(join(root, "gh"), `#!/bin/sh
set -eu
echo "$1 $2" >> "$LOG"
case "$1 $2" in
  "release create")
    test -n "$(git ls-remote origin 'refs/tags/noticeflow@1.2.3^{}')"
    for file in "$ARTIFACTS/"*; do
      case " $* " in *" $file "*) ;; *) exit 96 ;; esac
    done ;;
  "release download")
    while [ "$1" != "--dir" ]; do shift; done
    cp "$ARTIFACTS/"* "$2/"
    if test -n "\${CORRUPT:-}"; then echo bad >> "$2/$ARCHIVE"; fi ;;
  "release edit") ;;
  *) exit 95 ;;
esac
`, { mode: 0o755 });
  return {
    git, revision, archive, pack, log: join(root, "log"), asset, files,
    run(publish: boolean, extra: NodeJS.ProcessEnv = {}, args: string[] = []) {
      return spawnSync("python3", [script, "1.2.3", revision, files, ...(publish ? ["--publish"] : []), ...args], {
        cwd: repo, encoding: "utf8",
        env: { ...process.env, PATH: root + ":" + process.env.PATH, LOG: join(root, "log"), ARTIFACTS: files, ARCHIVE: name, ...extra },
      });
    },
    dispose: () => rmSync(root, { recursive: true, force: true }),
  };
}

test("release rehearsal is read-only and rejects mismatched commits and corrupt artifacts", (t) => {
  const f = fixture();
  t.after(f.dispose);
  const result = f.run(false);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(f.git("tag", "-l"), "");
  assert.throws(() => readFileSync(f.log));
  f.pack("a".repeat(40));
  assert.match(f.run(true).stderr, /BUNDLE_IDENTITY/);
  writeFileSync(f.archive, "changed");
  assert.match(f.run(true).stderr, /ARCHIVE_CHECKSUM/);
  assert.equal(f.git("ls-remote", "--tags", "origin"), "");
});

test("only a matching pair can be published, even when an individual CI bundle is valid", (t) => {
  const f = fixture();
  t.after(f.dispose);
  f.pack(f.revision, "arm64", "amd64");
  assert.match(f.run(true).stderr, /BUNDLE_IDENTITY/);
  rmSync(join(f.files, "noticeflow-1.2.3-linux-arm64.tar.gz"));
  assert.equal(f.run(false, {}, ["--arch", "amd64"]).status, 0);
  assert.notEqual(f.run(true, {}, ["--arch", "amd64"]).status, 0);
  assert.notEqual(f.run(true).status, 0);
  assert.equal(f.git("ls-remote", "--tags", "origin"), "");
  assert.throws(() => readFileSync(f.log));
});

test("existing releases must resolve to an annotated tag even after main advances", (t) => {
  const f = fixture();
  t.after(f.dispose);
  f.git("tag", "noticeflow@1.2.3");
  assert.match(f.run(false, {}, ["--existing"]).stderr, /ANNOTATED_TAG_REQUIRED/);
  f.git("tag", "-d", "noticeflow@1.2.3");
  f.git("tag", "-a", "noticeflow@1.2.3", "-m", "release");
  f.git("commit", "--allow-empty", "-qm", "advance main");
  assert.match(f.run(true).stderr, /COMMIT_MISMATCH/);
  const result = f.run(false, {}, ["--existing"]);
  assert.equal(result.status, 0, result.stderr);
  assert.throws(() => readFileSync(f.log));
  assert.equal(f.git("ls-remote", "--tags", "origin"), "");
});

test("publication pushes an annotated tag and verifies both architectures and checksum files", (t) => {
  const f = fixture();
  t.after(f.dispose);
  const result = f.run(true);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(f.git("cat-file", "-t", "noticeflow@1.2.3"), "tag");
  assert.equal(f.git("rev-parse", "noticeflow@1.2.3^{}"), f.revision);
  assert.equal(readFileSync(f.log, "utf8"), "release create\nrelease download\nrelease edit\n");
});

test("a damaged download must never promote the draft", (t) => {
  const f = fixture();
  t.after(f.dispose);
  assert.match(f.run(true, { CORRUPT: "1" }).stderr, /RELEASE_DOWNLOAD_MISMATCH/);
  assert.equal(readFileSync(f.log, "utf8"), "release create\nrelease download\n");
});

test("release publication refuses unfiled changes and conflicting tags", (t) => {
  const f = fixture();
  t.after(f.dispose);
  const changelog = join(f.asset, "CHANGELOG.zh-CN.md");
  const original = readFileSync(changelog, "utf8");
  writeFileSync(changelog, original.replace("[Unreleased]", "[Unreleased]\n- Unfiled"));
  assert.match(f.run(true).stderr, /RELEASE_NOT_PREPARED/);
  writeFileSync(changelog, original);
  f.git("tag", "noticeflow@1.2.3");
  f.git("push", "origin", "refs/tags/noticeflow@1.2.3");
  assert.match(f.run(true).stderr, /TAG_CONFLICT/);
  assert.throws(() => readFileSync(f.log));
});
