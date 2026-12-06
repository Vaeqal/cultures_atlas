"""Build index.html from src/.

Python 3 standard library only — no external packages required.

Usage (from the repository root):
    python src/build.py          # rebuild index.html
    python src/build.py --check  # verify index.html matches src/ (CRLF-safe)
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

SRC = Path(__file__).resolve().parent
ROOT = SRC.parent
OUT = ROOT / "index.html"
CORE_JS = ("00_data.js", "10_globe.js", "12_shared_globe.js", "20_state.js", "30_points.js")


def load_theme() -> dict:
    return json.loads((SRC / "theme.json").read_text(encoding="utf-8"))


def load_globe_settings(theme: dict) -> dict:
    globe = json.loads((SRC / "core" / "globe.json").read_text(encoding="utf-8"))
    if "look" in globe:
        raise SystemExit("src/core/globe.json must not carry a 'look': the globe look lives in src/theme.json")
    globe["look"] = dict(theme["globe"])
    return globe


def theme_css(theme: dict) -> str:
    return ":root{" + ";".join(f"--{k}:{v}" for k, v in theme["css"].items()) + "}"


def mark_colours(theme: dict) -> dict:
    return {"nc": theme["css"]["nc"], "accent": theme["css"]["accent"], "labelInk": theme["css"]["ink"], **theme["marks"]}


def compact_json(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def json_block(block_id: str, payload_text: str) -> str:
    json.loads(payload_text)
    body = payload_text.strip().replace("</", "<\\/")
    return f'<script type="application/json" id="{block_id}">{body}</script>'


def assemble() -> str:
    app = SRC / "app"
    skeleton = (app / "skeleton.html").read_text(encoding="utf-8")
    theme = load_theme()
    style = theme_css(theme) + "\n" + (app / "style.css").read_text(encoding="utf-8")
    globe = load_globe_settings(theme)
    palette = {"theme": theme["name"], "marks": mark_colours(theme), "ramps": globe["ramps"]}

    culture_text = (SRC / "data" / "culture.json").read_text(encoding="utf-8")
    land = json.loads((SRC / "data" / "land.json").read_text(encoding="utf-8"))
    blocks = [
        json_block("payload-culture", culture_text),
        json_block("payload-land", compact_json({"dimensions": land["dimensions"], "surface": land["surface"]})),
        json_block("atlas-globe", compact_json(globe)),
        json_block("concept-palette", compact_json(palette)),
    ]

    js_parts = [(SRC / "core" / f).read_text(encoding="utf-8") for f in CORE_JS]
    js_parts.append((app / "app.js").read_text(encoding="utf-8"))
    script = "\n".join(js_parts)

    for slot in ("@@STYLE@@", "@@PAYLOADS@@", "@@SCRIPT@@"):
        if skeleton.count(slot) != 1:
            raise SystemExit(f"src/app/skeleton.html must contain {slot} exactly once")

    html = (
        skeleton.replace("@@STYLE@@", style)
        .replace("@@PAYLOADS@@", "\n".join(blocks))
        .replace("@@SCRIPT@@", script)
    )
    return html.replace("\r\n", "\n")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="compare fresh build with shipped index.html")
    args = ap.parse_args(argv)
    html = assemble()
    if args.check:
        actual = OUT.read_bytes().replace(b"\r\n", b"\n") if OUT.is_file() else b""
        same = actual == html.encode("utf-8")
        print(f"index.html: {'identical' if same else 'DIFFERS'}")
        return 0 if same else 1
    OUT.write_bytes(html.encode("utf-8"))
    print(f"built {OUT.relative_to(ROOT).as_posix()} ({len(html.encode('utf-8')):,} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
