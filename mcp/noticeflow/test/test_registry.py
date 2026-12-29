import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import registry
import release_assets

VERSION = "1.2.3"
REVISION = "f" * 40
DIGEST = "sha256:" + "b" * 64


def put(root, data):
    content = json.dumps(data).encode()
    sha = hashlib.sha256(content).hexdigest()
    path = root / "blobs" / "sha256" / sha
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(content)
    return {"digest": "sha256:" + sha, "size": len(content)}


def image(root, arch):
    config = put(root, {
        "os": "linux", "architecture": arch,
        "config": {"User": "node", "Labels": {"org.opencontainers.image.revision": REVISION}},
    })
    desc = put(root, {"schemaVersion": 2, "config": config})
    desc["mediaType"] = "application/vnd.oci.image.manifest.v1+json"
    desc["annotations"] = {"org.opencontainers.image.ref.name": arch}
    return desc


class Registry(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.amd, self.arm = [image(self.root, arch) for arch in ("amd64", "arm64")]

    def assemble(self, entries, revision=REVISION):
        (self.root / "index.json").write_text(json.dumps({"schemaVersion": 2, "manifests": entries}))
        return registry.assemble(self.root, VERSION, revision)

    def test_binds_index_digest_to_two_native_images(self):
        digest = self.assemble([self.arm, self.amd])
        (desc,) = json.loads((self.root / "index.json").read_text())["manifests"]
        self.assertEqual(desc["digest"], digest)
        raw = (self.root / "blobs" / "sha256" / digest.split(":")[1]).read_bytes()
        self.assertEqual(digest, "sha256:" + hashlib.sha256(raw).hexdigest())
        index = json.loads(raw)
        self.assertEqual(index["annotations"]["org.opencontainers.image.revision"], REVISION)
        self.assertEqual([(d["platform"], d["digest"]) for d in index["manifests"]], [
            ({"os": "linux", "architecture": "amd64"}, self.amd["digest"]),
            ({"os": "linux", "architecture": "arm64"}, self.arm["digest"]),
        ])
        self.assertEqual(digest, self.assemble([self.amd, self.arm]))

    def test_reject_incomplete_duplicate_swapped_or_tampered_descriptors(self):
        swapped = dict(self.arm, annotations=self.amd["annotations"])
        for entries in ([self.amd], [self.amd, self.amd], [swapped, self.arm],
                        [self.amd, dict(self.arm, digest="../not-a-digest")],
                        [self.amd, dict(self.arm, digest=self.amd["digest"], size=self.amd["size"])]):
            with self.subTest(entries=entries), self.assertRaises(SystemExit):
                self.assemble(entries)
        with self.assertRaises(SystemExit):
            self.assemble([self.arm, self.amd], "0" * 40)
        (self.root / "blobs" / "sha256" / self.amd["digest"].split(":")[1]).write_text("{}")
        with self.assertRaises(SystemExit):
            self.assemble([self.amd, self.arm])

    def test_publish_never_overwrites_a_version_or_ignores_registry_errors(self):
        for existing in (DIGEST, "sha256:" + "c" * 64):
            with patch.object(registry, "remote_digest", return_value=existing), patch("subprocess.run") as run:
                if existing == DIGEST:
                    registry.publish(self.root, VERSION, DIGEST)
                else:
                    with self.assertRaisesRegex(SystemExit, "TAG_CONFLICT"):
                        registry.publish(self.root, VERSION, DIGEST)
                run.assert_not_called()
        with patch("subprocess.run", return_value=subprocess.CompletedProcess([], 1, b"", b"unauthorized")):
            with self.assertRaises(SystemExit):
                registry.remote_digest("docker://ghcr.io/vamdawn/noticeflow:1.2.3")

    def test_publish_checks_remote_digest_after_copying_all_platforms(self):
        with patch.object(registry, "remote_digest", side_effect=[None, "sha256:" + "c" * 64]), \
                patch("subprocess.run") as run, self.assertRaisesRegex(SystemExit, "DIGEST_MISMATCH"):
            registry.publish(self.root, VERSION, DIGEST)
        cmd = run.call_args.args[0]
        self.assertIn("--all", cmd)
        self.assertIn("--preserve-digests", cmd)
        self.assertEqual(cmd[-1], "docker://ghcr.io/vamdawn/noticeflow:1.2.3")


class ExistingRelease(unittest.TestCase):
    def test_select_only_stable_published_assets_with_github_digests(self):
        names = ["noticeflow-1.2.3-linux-amd64.tar.gz", "noticeflow-1.2.3-SHA256SUMS.txt"]
        release = {
            "tagName": "noticeflow@1.2.3", "isDraft": False, "isPrerelease": False,
            "assets": [{"name": name, "digest": DIGEST} for name in names],
        }
        self.assertEqual(release_assets.release_digests(release, VERSION, names), dict.fromkeys(names, DIGEST))
        for change in ({"isDraft": True}, {"isPrerelease": True}, {"tagName": "noticeflow@1.2.4"},
                       {"assets": []}, {"assets": [{"name": name, "digest": None} for name in names]}):
            with self.subTest(change=change), self.assertRaises(SystemExit):
                release_assets.release_digests(release | change, VERSION, names)
