"""Self-contained verification suite for Culture Atlas (Python 3 stdlib only).

Usage (from the repository root):
    python src/test_atlas.py
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"


def _iter_text_files():
    for p in sorted(ROOT.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(ROOT).as_posix()
        if rel.startswith(".git/") or rel == ".git":
            continue
        if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".gif", ".webp", ".ico"):
            continue
        yield p, rel


def _strip_land_surface(rel: str, text: str) -> str:
    if rel == "index.html":
        return re.sub(r'<script type="application/json" id="payload-land">.*?</script>', "", text, flags=re.S)
    if rel == "src/data/land.json":
        obj = json.loads(text)
        obj.pop("surface", None)
        return json.dumps(obj, ensure_ascii=False)
    return text


class TestCultureAtlas(unittest.TestCase):
    def test_build_check_passes(self):
        r = subprocess.run(
            [sys.executable, str(SRC / "build.py"), "--check"],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(r.returncode, 0, msg=r.stdout + r.stderr)

    def test_payload_and_layers(self):
        data = json.loads((SRC / "data" / "culture.json").read_text(encoding="utf-8"))
        self.assertEqual(len(data["layers"]), 7)
        self.assertEqual(len(data["ea"]), 1291)
        self.assertEqual(len(data["pulotu"]), 137)
        self.assertNotIn("packet", data["meta"])
        self.assertNotIn("revised_by", data["meta"])
        if isinstance(data["meta"].get("guess_test"), dict):
            self.assertNotIn("packet", data["meta"]["guess_test"])

    def test_zero_internal_leftovers(self):
        # Construct tokens dynamically so this test file itself stays clean.
        pats = (
            ("ticket_id", re.compile(r"\b(?:" + "CULTURE" + "|" + "CLIMATE" + r")-\d+[A-Z]?\b")),
            ("private_repo", re.compile(r"\b(?:climate_" + r"reader|dai-" + r"meta|magi-" + r"vociferi)\b", re.I)),
            ("ruling", re.compile(r"\b(?:owner|user|charter)\s+ruling\b", re.I)),
            ("workspace_path", re.compile(r"(?:[A-Za-z]:[/\\](?:AI|Users)|atlas_" + r"src/)", re.I)),
            ("restricted_ehraf_body", re.compile(r"(?:ehrafworldcultures\.yale\.edu|hraf\.yale\.edu|\bOCM\s*\d{3}\b)", re.I)),
            ("dead_doi", re.compile(r"10\.32795/ds\.v24i1\.5922")),
        )
        hits = []
        for p, rel in _iter_text_files():
            if rel == "src/test_atlas.py":
                continue
            text = _strip_land_surface(rel, p.read_text(encoding="utf-8", errors="ignore"))
            for label, pat in pats:
                m = pat.search(text)
                if m:
                    hits.append(f"[{label}] {rel}: {m.group(0)!r}")
        self.assertEqual(hits, [], msg="Internal leftovers found:\n" + "\n".join(hits[:20]))

    def test_data_licenses_and_non_commercial_notice(self):
        dl = (ROOT / "DATA_LICENSES.md").read_text(encoding="utf-8")
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        lic = (ROOT / "LICENSE").read_text(encoding="utf-8")
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        prov = json.loads((SRC / "data" / "provenance.json").read_text(encoding="utf-8"))

        for name, text in (("DATA_LICENSES.md", dl), ("README.md", readme), ("LICENSE", lic), ("index.html", html)):
            self.assertIn("CC BY-NC 4.0", text, f"{name} missing CC BY-NC 4.0 notice")
            self.assertIn("non-commercial", text.lower(), f"{name} missing non-commercial notice")

        for ds in prov["datasets"]:
            self.assertTrue(ds["url"].startswith("https://"), f"{ds['id']} URL must use https://")
            self.assertIn(ds["url"], dl, f"DATA_LICENSES.md missing URL for {ds['id']}: {ds['url']}")
            self.assertIn(ds["version"], dl, f"DATA_LICENSES.md missing version for {ds['id']}: {ds['version']}")

        self.assertIn('href="DATA_LICENSES.md"', html, "index.html About panel missing DATA_LICENSES.md link")


if __name__ == "__main__":
    unittest.main(verbosity=2)
