import json
import tempfile
import unittest
from pathlib import Path

from publish_release import prepare, publish, stable


class ReleaseChecks(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        (self.root / "bin").mkdir()
        (self.root / "package.json").write_text(json.dumps({"version": "1.0.10"}))
        for suffix in ("", "-mcp"):
            (self.root / f"bin/manuscript-ir-linter{suffix}.mjs").write_text('var version = "1.0.10";')
        (self.root / "index.html").write_text('./styles.css?v=1.0.10" ./assets/app.js?v=1.0.10"')
        self.changelog = self.root / "CHANGELOG.md"
        self.changelog.write_text("## 1.0.10 - 2026-12-26\n\n新版本\n\n## 1.0.9 - 2026-12-25\nOld")
        self.sha = "a" * 40
        self.target = None
        self.release = None
        self.writes = 0

    def api(self, path, payload=None):
        if path == "/git/ref/tags/v1.0.10":
            if self.target:
                return {"object": {"type": "commit", "sha": self.target}}
            return None
        if path == "/releases/tags/v1.0.10":
            return self.release
        self.assertEqual(path, "/releases")
        self.writes += 1
        self.target = payload["target_commitish"]
        self.release = dict(payload, html_url="release-url")
        return self.release

    def test_select_current_notes(self):
        self.assertEqual(prepare(self.root, "1.0.9", "release/v1.0.10"), ("v1.0.10", "新版本"))

    def test_bad_tag_or_version(self):
        for v in ["1.0", "1.0.0-rc1", "01.2.3", "1.2.3/other"]:
            with self.assertRaises(ValueError):
                stable(v)
        for old, branch in [("1.0.10","release/v1.0.10"), ("2.0.0","release/v1.0.10"),
                            ("1.0.9","release/v1.0.9")]:
            with self.assertRaises(ValueError):
                prepare(self.root, old, branch)

    def test_missing_or_duplicate_notes(self):
        for text in ["", "## 1.0.10 - 2026-12-26\n", self.changelog.read_text() * 2 + "\n## 1.0.10 - 2026-12-26\ncopy"]:
            self.changelog.write_text(text)
            with self.assertRaises(ValueError):
                prepare(self.root, "1.0.9", "release/v1.0.10")

    def test_stale_artifacts(self):
        for path in ["index.html", "bin/manuscript-ir-linter.mjs", "bin/manuscript-ir-linter-mcp.mjs"]:
            f = self.root / path
            old = f.read_text()
            f.write_text(old.replace("1.0.10", "1.0.9"))
            with self.assertRaises(ValueError):
                prepare(self.root, "1.0.9", "release/v1.0.10")
            f.write_text(old)

    def test_rerun_is_read_only(self):
        for _ in range(2):
            self.assertEqual(publish("v1.0.10", self.sha, "notes", self.api), "release-url")
        self.assertEqual(self.writes, 1)
        self.assertEqual(self.target, self.sha)

    def test_conflicting_tag(self):
        self.target = "b" * 40
        with self.assertRaises(ValueError):
            publish("v1.0.10", self.sha, "notes", self.api)
        self.assertEqual(self.writes, 0)

    def test_recover_matching_tag_and_reject_prerelease(self):
        self.target = self.sha
        publish("v1.0.10", self.sha, "notes", self.api)
        self.release["prerelease"] = True
        with self.assertRaises(ValueError):
            publish("v1.0.10", self.sha, "notes", self.api)
        self.assertEqual(self.writes, 1)


if __name__ == "__main__":
    unittest.main()
