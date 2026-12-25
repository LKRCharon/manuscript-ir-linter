"""Publish a stable MIL release from a merged release/vX.Y.Z PR.

Only the GitHub Actions job needs a token. Run --check locally before merging.
"""
import argparse
import json
import os
import re
import subprocess
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen


def stable(version):
    if not re.fullmatch(r"(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}", version, re.ASCII):
        raise ValueError(f"Expected a stable X.Y.Z version, got {version!r}")
    return tuple(map(int, version.split(".")))


def prepare(root, previous, branch):
    def read(path):
        return (root / path).read_text(encoding="utf-8")

    version = json.loads(read("package.json"))["version"]
    tag = f"v{version}"
    if stable(version) <= stable(previous):
        raise ValueError("Version must increase relative to the merge's first parent")
    if branch != f"release/{tag}":
        raise ValueError(f"Expected branch release/{tag}")
    for name in ("manuscript-ir-linter", "manuscript-ir-linter-mcp"):
        code = read(f"bin/{name}.mjs")
        if f'var version = "{version}";' not in code:
            raise ValueError(f"Rebuild {name} for {tag}")
    html = read("index.html")
    for asset in ("styles.css", "assets/app.js"):
        if f'./{asset}?v={version}"' not in html:
            raise ValueError(f"Refresh the cache version for {asset}")

    sections = re.split(r"^## ", read("CHANGELOG.md"), flags=re.MULTILINE)[1:]
    matching = [s for s in sections if s.startswith(version + " - ")]
    if len(matching) != 1 or matching[0] != sections[0]:
        raise ValueError(f"Expected a unique leading changelog entry for {tag}")
    heading, _, body = matching[0].partition("\n")
    if not re.fullmatch(re.escape(version) + r" - \d{4}-\d{2}-\d{2}", heading) or not body.strip():
        raise ValueError(f"Missing date or release notes for {tag}")
    return tag, body.strip()


def github(path, payload=None):
    base = os.environ["GITHUB_API_URL"] + "/repos/" + os.environ["GITHUB_REPOSITORY"]
    request = Request(base + path, headers={
        "Authorization": "Bearer " + os.environ["GH_TOKEN"],
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "mil-release",
    }, data=json.dumps(payload).encode() if payload is not None else None)
    try:
        with urlopen(request, timeout=30) as response:
            return json.load(response)
    except HTTPError as error:
        if error.code == 404 and payload is None:
            return None
        raise RuntimeError(f"GitHub {path} returned {error.code}: {error.read(500)!r}") from error


def publish(tag, sha, notes, api=github):
    def target():
        ref = api("/git/ref/tags/" + tag)
        if ref is None:
            return None
        obj = ref["object"]
        if obj["type"] == "tag":
            obj = api("/git/tags/" + obj["sha"])["object"]
        if obj["type"] != "commit" or obj["sha"] != sha:
            raise ValueError(f"Refusing to move conflicting tag {tag}")
        return obj["sha"]

    current = target()
    release = api("/releases/tags/" + tag)
    if release is None:
        # GitHub creates a missing tag at the exact merge commit in this request.
        release = api("/releases", {"tag_name": tag, "target_commitish": sha,
                                    "name": f"MIL {tag}", "body": notes,
                                    "draft": False, "prerelease": False, "make_latest": "legacy"})
        current = target()
    if (current != sha or release["tag_name"] != tag or
            release["draft"] or release["prerelease"]):
        raise ValueError("Expected a published stable release at the merge commit")
    return release["html_url"]


def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", nargs=2, metavar=("PREVIOUS_VERSION", "BRANCH"))
    args = parser.parse_args()
    if args.check:
        tag, _ = prepare(Path.cwd(), *args.check)
        print("Release inputs OK:", tag)
        return
    sha = os.environ["MERGED_SHA"]
    if not re.fullmatch("[0-9a-f]{40}", sha) or git("rev-parse", "HEAD") != sha:
        raise ValueError("Checkout does not match the merged PR")
    previous = json.loads(git("show", "HEAD^1:package.json"))["version"]
    tag, notes = prepare(Path.cwd(), previous, os.environ["RELEASE_BRANCH"])
    url = publish(tag, sha, notes)
    print(f"Verified {tag} at {sha}: {url}")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            summary.write(f"Published [{tag}]({url}) at `{sha}`.\n")


if __name__ == "__main__":
    main()
