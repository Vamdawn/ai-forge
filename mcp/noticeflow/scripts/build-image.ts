#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

const inputs = [
  "Dockerfile", ".dockerignore", "package.json", "package-lock.json",
  "tsconfig.json", "tsconfig.build.json", "src",
];

async function sha256(path: string) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}

async function main() {
  const [ref, platform, destination, ...extra] = process.argv.slice(2);
  if (!ref || !platform || !destination ||
      (extra.length && (extra.length !== 2 || extra[0] !== "--release-version")))
    throw new Error("Usage: node mcp/noticeflow/scripts/build-image.ts COMMIT linux/amd64|linux/arm64 OUTPUT_DIRECTORY [--release-version X.Y.Z]");
  const version = extra[1];
  if (!["linux/amd64", "linux/arm64"].includes(platform))
    throw new Error("UNSUPPORTED_PLATFORM");
  const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
  let revision: string;
  try {
    revision = execFileSync("git", ["rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`], {
      cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    throw new Error("INVALID_REVISION");
  }
  const committed = (path: string) => execFileSync("git", ["show", `${revision}:mcp/noticeflow/${path}`], { cwd: root });
  if (version !== undefined) {
    if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version))
      throw new Error("INVALID_RELEASE_VERSION");
    const pkg = JSON.parse(committed("package.json").toString());
    const lock = JSON.parse(committed("package-lock.json").toString());
    if (pkg.name !== "@vamdawn/noticeflow-server" || pkg.version !== version ||
        lock.version !== version || lock.packages?.[""]?.version !== version)
      throw new Error("RELEASE_VERSION_MISMATCH");
  }
  const missing = [];
  let ancestor = resolve(destination);
  while (!existsSync(ancestor)) {
    missing.unshift(basename(ancestor));
    ancestor = dirname(ancestor);
  }
  const output = resolve(realpathSync(ancestor), ...missing);
  const within = relative(root, output);
  const outside = within === ".." || within.startsWith(`..${sep}`) || isAbsolute(within);
  if (!outside && !within.startsWith(`tmp${sep}`))
    throw new Error("OUTPUT_MUST_BE_OUTSIDE_REPOSITORY_OR_IN_TMP");
  if (existsSync(output)) throw new Error("OUTPUT_EXISTS");
  const context = mkdtempSync(join(tmpdir(), "noticeflow-build-"));
  try {
    // Archive the commit, never the working directory or deployment profile.
    const archive = execFileSync("git", ["archive", `${revision}:mcp/noticeflow`, ...inputs], {
      cwd: root, maxBuffer: 16 * 1024 * 1024,
    });
    execFileSync("tar", ["-xf", "-", "-C", context], { input: archive });
    mkdirSync(output, { recursive: true, mode: 0o700 });
    const architecture = platform.split("/")[1];
    const image = `noticeflow:${version ?? `git-${revision}`}-${architecture}`;
    execFileSync("docker", [
      "buildx", "build", "--platform", platform, "--tag", image,
      "--label", "org.opencontainers.image.source=https://github.com/Vamdawn/ai-forge",
      "--label", `org.opencontainers.image.revision=${revision}`,
      ...(version ? ["--label", `org.opencontainers.image.version=${version}`] : []),
      "--load", context,
    ], { stdio: "inherit" });
    const built: {
      Id: string; Os: string; Architecture: string;
      Config: { Labels?: Record<string, string> };
    } = JSON.parse(execFileSync("docker", ["image", "inspect", "--format", "{{json .}}", image], { encoding: "utf8" }));
    if (built.Os !== "linux" || built.Architecture !== architecture ||
        built.Config.Labels?.["org.opencontainers.image.revision"] !== revision)
      throw new Error("IMAGE_IDENTITY_MISMATCH");
    execFileSync("docker", ["image", "save", "--output", join(output, "image.tar"), image], { stdio: "inherit" });
    writeFileSync(join(output, "bundle.json"), JSON.stringify({
      revision, platform, image, buildImageId: built.Id,
      archive: "image.tar", sha256: await sha256(join(output, "image.tar")),
      ...(version && { version, tag: `noticeflow@${version}` }),
    }, null, 2) + "\n", { mode: 0o600 });
    const files = ["image.tar", "bundle.json"];
    if (version) {
      for (const path of ["config.example.yaml", "scripts/check-compose-update.py"]) {
        writeFileSync(join(output, basename(path)), committed(path), { mode: 0o600 });
        files.push(basename(path));
      }
    }
    const checksums = [];
    for (const name of files)
      checksums.push(`${await sha256(join(output, name))}  ${name}`);
    // This file marks a completed bundle. A failed build leaves no marker.
    writeFileSync(join(output, "SHA256SUMS"), checksums.join("\n") + "\n", { mode: 0o600 });
    if (version) {
      const name = `noticeflow-${version}-linux-${architecture}.tar.gz`;
      try {
        execFileSync("tar", ["-czf", name, ...files, "SHA256SUMS"], {
          cwd: output, env: { ...process.env, COPYFILE_DISABLE: "1" },
        });
        // Keep the one-line amd64 file compatible with existing offline installations.
        const suffix = architecture === "amd64" ? "" : `-linux-${architecture}`;
        writeFileSync(join(output, `noticeflow-${version}${suffix}-SHA256SUMS.txt`),
          `${await sha256(join(output, name))}  ${name}\n`, { mode: 0o600 });
      } catch (error) {
        rmSync(join(output, "SHA256SUMS"), { force: true });
        throw error;
      }
    }
    console.log(`Bundle ready: ${output}\nCommit: ${revision}\nImage: ${image}`);
  } finally {
    rmSync(context, { recursive: true, force: true });
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : "IMAGE_BUILD_FAILED");
  process.exitCode = 1;
}
