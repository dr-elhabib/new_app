#!/usr/bin/env python3
"""Convert the web app's Cairo WOFF2 files to the TTF files the Typst renderer loads.

The web app ships Cairo as two Google Fonts subsets per weight: `arabic` (Arabic script,
Arabic-Indic digits) and `latin` (ASCII, Western digits). Both subsets are named "Cairo",
so the Latin half is renamed to family "Cairo Latin"; the template then asks for
`font: ("Cairo", "Cairo Latin")` and Typst falls back to the Latin half per glyph.

Requires: fontTools and brotli (`pip install fonttools brotli`).
Usage (from anywhere): python3 apps/api/scripts/convert-fonts.py
"""

from pathlib import Path

from fontTools.ttLib import TTFont

API_DIR = Path(__file__).resolve().parent.parent
SOURCE_DIR = API_DIR.parent / "web" / "src" / "app" / "fonts"
TARGET_DIR = API_DIR / "assets" / "fonts"

LATIN_FAMILY = "Cairo Latin"
LATIN_POSTSCRIPT_FAMILY = "CairoLatin"

# (source WOFF2, target TTF, style name, rename to Cairo Latin?)
FONTS = [
    ("cairo-arabic-400.woff2", "Cairo-Regular.ttf", "Regular", False),
    ("cairo-arabic-700.woff2", "Cairo-Bold.ttf", "Bold", False),
    ("cairo-latin-400.woff2", "CairoLatin-Regular.ttf", "Regular", True),
    ("cairo-latin-700.woff2", "CairoLatin-Bold.ttf", "Bold", True),
]

FAMILY_ID = 1
FULL_NAME_ID = 4
POSTSCRIPT_NAME_ID = 6
TYPOGRAPHIC_FAMILY_ID = 16


def rename_to_latin_family(font: TTFont, style: str) -> None:
    names = {
        FAMILY_ID: LATIN_FAMILY,
        FULL_NAME_ID: f"{LATIN_FAMILY} {style}",
        POSTSCRIPT_NAME_ID: f"{LATIN_POSTSCRIPT_FAMILY}-{style}",
        TYPOGRAPHIC_FAMILY_ID: LATIN_FAMILY,
    }
    table = font["name"]
    platforms = {(r.platformID, r.platEncID, r.langID) for r in table.names}
    for name_id, value in names.items():
        for platform_id, encoding_id, lang_id in platforms:
            table.setName(value, name_id, platform_id, encoding_id, lang_id)


def convert(source: str, target: str, style: str, rename: bool) -> None:
    # Keep head.modified from the source so re-running the script yields identical bytes.
    font = TTFont(SOURCE_DIR / source, recalcTimestamp=False)
    font.flavor = None  # write plain TrueType instead of WOFF2
    if rename:
        rename_to_latin_family(font, style)
    font.save(TARGET_DIR / target)
    print(f"{source} -> {TARGET_DIR.relative_to(API_DIR) / target}")


def main() -> None:
    TARGET_DIR.mkdir(parents=True, exist_ok=True)
    for source, target, style, rename in FONTS:
        convert(source, target, style, rename)


if __name__ == "__main__":
    main()
