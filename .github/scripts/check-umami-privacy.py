"""Check static Umami tags in published HTML. Pass one or more checkout roots.

Example: python3 .github/scripts/check-umami-privacy.py . ../games ../takarazuka
Dynamic loaders and before-send callbacks also need a browser payload test.
"""
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit


class TrackerCheck(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.tags = self.failures = 0

    def handle_starttag(self, tag, attrs):
        if tag != "script":
            return
        data = dict(attrs)
        url = urlsplit(data.get("src") or "")
        if url.hostname != "cloud.umami.is" or url.path != "/script.js":
            return
        self.tags += 1
        if all(data.get("data-exclude-" + k) == "true" for k in ("search", "hash")):
            return
        # These existing pages use custom payload filters instead of both flags.
        filters = {
            "games/kazoekata/kazoekata.html": "kussoonBeforeSend",
            "nishinomiya/nishinomiya-early-night-map.html": "kussoonUmamiSanitize",
        }
        for suffix, callback in filters.items():
            if self.path.as_posix().endswith("/" + suffix) and data.get("data-before-send") == callback:
                return
        print(f"{self.path}:{self.getpos()[0]}: expected both Umami URL privacy flags")
        self.failures += 1


def main(roots):
    tags = failures = 0
    for root in roots:
        if not root.is_dir():
            raise SystemExit(f"Not a checkout directory: {root}")
        for path in root.rglob("*.html"):
            if path.relative_to(root).parts[0] in {"v2", ".git", "node_modules"}:
                continue
            check = TrackerCheck(path.resolve())
            check.feed(path.read_text(encoding="utf-8-sig"))
            check.close()
            tags += check.tags
            failures += check.failures
    print(f"Umami static tags: {tags}, failures: {failures}")
    return int(failures > 0 or tags == 0)


if __name__ == "__main__":
    sys.exit(main([Path(arg) for arg in sys.argv[1:]] or [Path.cwd()]))
