#!/usr/bin/env python3
"""Rebuild the self-hosted web font subsets.

The site ships two variable fonts (weight 400-700) under OFL:

* JetBrains Mono — Latin, digits and punctuation.
* Noto Sans SC   — CJK glyphs (JetBrains Mono has none, so the stack falls
                   through to Noto Sans SC for Chinese).

The subsets cover GB2312 level-1 common hanzi (3755), ASCII, common
punctuation / symbol blocks and every character currently used by the site.
Rare characters outside the subset fall back to the system sans stack.

Usage (from the repo root):

    python -m pip install fonttools brotli
    python scripts/subset_fonts.py

Source fonts and licenses are cached under .cache/fonts/ (gitignored) and
verified by SHA-256 on every run.
"""
from __future__ import annotations

import hashlib
import shutil
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "fonts"
OUT_DIR = ROOT / "content" / "assets" / "fonts"

MIRRORS = (
    "https://fastly.jsdelivr.net/gh/google/fonts@main/ofl/{folder}/{file}",
    "https://raw.githubusercontent.com/google/fonts/main/ofl/{folder}/{file}",
)

SOURCES = {
    "noto-sans-sc": {
        "folder": "notosanssc",
        "font": (
            "NotoSansSC[wght].ttf",
            "NotoSansSC.ttf",
            "a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da",
        ),
        "license": (
            "OFL.txt",
            "OFL-NotoSansSC.txt",
            "1c05c68c34f9708415aada51f17e1b0092d2cea709bf4a94cd38114f9e73d7d9",
        ),
        "output": "NotoSansSC-subset.woff2",
    },
    "jetbrains-mono": {
        "folder": "jetbrainsmono",
        "font": (
            "JetBrainsMono[wght].ttf",
            "JetBrainsMono.ttf",
            "48715a42ec242c21e9f02692891e147d022299a52e48d5e413e1a942193ffeda",
        ),
        "license": (
            "OFL.txt",
            "OFL-JetBrainsMono.txt",
            "b2fe5e8987594e9ffd1d2ca52a2f5d73eb8335243893c5d6254b5ad69269591d",
        ),
        "output": "JetBrainsMono-subset.woff2",
    },
}

# Unicode blocks kept in addition to GB2312 level-1.
SYMBOL_BLOCKS = (
    (0x0020, 0x007E),  # Basic Latin
    (0x00A0, 0x00FF),  # Latin-1 Supplement
    (0x2000, 0x206F),  # General Punctuation
    (0x2100, 0x214F),  # Letterlike Symbols
    (0x2190, 0x21FF),  # Arrows
    (0x2200, 0x22FF),  # Mathematical Operators
    (0x2500, 0x257F),  # Box Drawing
    (0x2580, 0x259F),  # Block Elements
    (0x25A0, 0x25FF),  # Geometric Shapes
    (0x2600, 0x26FF),  # Miscellaneous Symbols
    (0x2700, 0x27BF),  # Dingbats
    (0x3000, 0x303F),  # CJK Symbols and Punctuation
    (0xFF00, 0xFFEF),  # Halfwidth and Fullwidth Forms
)

SITE_GLOBS = (
    "content/**/*.md",
    "content/**/*.json",
    "content/**/*.yml",
    "hooks/*.py",
    "mkdocs.yml",
)

# Decorative glyphs emitted from CSS `content:` rather than page text.
EXTRA_CHARS = "✦▸"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def fetch(name: str, folder: str, spec: tuple[str, str, str]) -> Path:
    filename, local_name, expected = spec
    dest = CACHE / local_name
    if dest.is_file() and sha256(dest) == expected:
        return dest
    if dest.is_file():
        dest.unlink()
    dest.parent.mkdir(parents=True, exist_ok=True)
    quoted = urllib.parse.quote(filename)
    errors = []
    for mirror in MIRRORS:
        url = mirror.format(folder=folder, file=quoted)
        tmp = dest.with_suffix(dest.suffix + ".part")
        try:
            with urllib.request.urlopen(url, timeout=180) as response, tmp.open("wb") as out:
                shutil.copyfileobj(response, out)
            actual = sha256(tmp)
            if actual != expected:
                raise ValueError(f"sha256 mismatch: {actual}")
            tmp.replace(dest)
            print(f"fetched {name}: {local_name}")
            return dest
        except Exception as exc:  # noqa: BLE001 - report every mirror failure
            errors.append(f"  {url} -> {exc}")
            tmp.unlink(missing_ok=True)
    raise SystemExit("下载字体源失败:\n" + "\n".join(errors))


def gb2312_level1() -> set[str]:
    chars: set[str] = set()
    for high in range(0xB0, 0xD8):  # rows 16-55 = level-1 hanzi
        for low in range(0xA1, 0xFF):
            try:
                char = bytes((high, low)).decode("gb2312")
            except UnicodeDecodeError:
                continue
            chars.add(char)
    return chars


def site_chars() -> set[str]:
    chars: set[str] = set(EXTRA_CHARS)
    for pattern in SITE_GLOBS:
        for path in sorted(ROOT.glob(pattern)):
            if path.is_file():
                chars.update(path.read_text(encoding="utf-8"))
    return chars


def collect_codepoints() -> list[int]:
    chars = gb2312_level1() | site_chars()
    for start, end in SYMBOL_BLOCKS:
        chars.update(chr(cp) for cp in range(start, end + 1))
    codepoints = sorted({ord(ch) for ch in chars if ch >= " "})
    print(f"subset charset: {len(codepoints)} codepoints")
    return codepoints


def make_subset(source: Path, target: Path, codepoints: list[int]) -> None:
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.recalc_timestamp = False
    options.notdef_outline = True
    font = subset.load_font(str(source), options)
    try:
        subsetter = subset.Subsetter(options=options)
        subsetter.populate(unicodes=codepoints)
        subsetter.subset(font)
        subset.save_font(font, str(target), options)
    finally:
        font.close()


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    codepoints = collect_codepoints()
    for name, spec in SOURCES.items():
        font_src = fetch(name, spec["folder"], spec["font"])
        license_src = fetch(name, spec["folder"], spec["license"])
        target = OUT_DIR / spec["output"]
        make_subset(font_src, target, codepoints)
        shutil.copyfile(license_src, OUT_DIR / spec["license"][1])
        size_kb = target.stat().st_size / 1024
        print(f"wrote {target.relative_to(ROOT).as_posix()} ({size_kb:.1f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
