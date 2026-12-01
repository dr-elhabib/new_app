# Fonts for the Typst renderer

| File | Family (as Typst sees it) | Source |
|---|---|---|
| `Cairo-Regular.ttf` | Cairo, 400 | `apps/web/src/app/fonts/cairo-arabic-400.woff2` |
| `Cairo-Bold.ttf` | Cairo, 700 | `apps/web/src/app/fonts/cairo-arabic-700.woff2` |
| `CairoLatin-Regular.ttf` | Cairo Latin, 400 | `apps/web/src/app/fonts/cairo-latin-400.woff2` |
| `CairoLatin-Bold.ttf` | Cairo Latin, 700 | `apps/web/src/app/fonts/cairo-latin-700.woff2` |

These are the web app's own Cairo files (Google Fonts subsets, Cairo 3.130), converted from
WOFF2 to TTF by [`apps/api/scripts/convert-fonts.py`](../../scripts/convert-fonts.py). The
`arabic` subset has no Western digits or Latin letters, so the `latin` subset is renamed to
family **Cairo Latin** (name IDs 1, 4, 6, 16) and templates use
`font: ("Cairo", "Cairo Latin")`. Re-run the script after the web fonts change; it is
deterministic.

## License

Cairo — Copyright 2009 The Cairo Project Authors (https://github.com/Gue3bara/Cairo).
Licensed under the SIL Open Font License, Version 1.1 (https://openfontlicense.org).
The OFL allows bundling and redistributing the fonts with this software; the fonts may not
be sold on their own. The "Cairo Latin" files are a modified (renamed) version and stay under
the same license.
