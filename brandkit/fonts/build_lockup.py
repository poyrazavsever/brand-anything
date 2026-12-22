"""Build outlined Brand Anything lockups and wordmarks (no font dependency).

Put Geist SemiBold (OFL, fonts.google.com/specimen/Geist) next to this file as
Geist-600.ttf, then run: python build_lockup.py
Needs: pip install fonttools uharfbuzz

Same rules as the studio's components/logo.tsx:
- Geist 600, tracking -0.045em, one color.
- The ascenders are 0.62 x the mark's height, and the letters are centred on it.
- Gap between mark and text: 0.26 x mark height.

Reads brandkit/logo/mark.svg. Writes brandkit/logo/{lockup,wordmark}-{dark,light}[-transparent].svg
and copies the files used elsewhere (apps/web/public/brand, docs).
"""
import re, shutil
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
LOGO = HERE.parent / "logo"
TEXT = "Brand Anything"
PAD, MARK = 40, 240  # mark tile: 240 x 240 at (40, 40)

tt = TTFont(HERE / "Geist-600.ttf")
font = hb.Font(hb.Face(hb.Blob.from_file_path(str(HERE / "Geist-600.ttf"))))
buf = hb.Buffer(); buf.add_str(TEXT); buf.guess_segment_properties()
hb.shape(font, buf, {"kern": True, "liga": True})
gs = tt.getGlyphSet(); order = tt.getGlyphOrder()

track = -0.045 * tt["head"].unitsPerEm
glyphs, x = [], 0.0
for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
    glyphs.append((order[info.codepoint], x + pos.x_offset))
    x += pos.x_advance + track
bp = BoundsPen(gs)
for name, gx in glyphs:
    gs[name].draw(TransformPen(bp, (1, 0, 0, 1, gx, 0)))
xmin, ymin, xmax, ymax = bp.bounds

s = 0.62 * MARK / ymax
BASE = PAD + MARK / 2 + ymax * s / 2
X0 = PAD + MARK + 0.26 * MARK - xmin * s
H = PAD * 2 + MARK
W = round(X0 + xmax * s + PAD)
pen = SVGPathPen(gs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
for name, gx in glyphs:
    gs[name].draw(TransformPen(pen, (s, 0, 0, -s, X0 + gx * s, BASE)))
path = pen.getCommands()

mark = (LOGO / "mark.svg").read_text(encoding="utf-8")
inner = re.search(r"<defs>.*</g>", mark, re.S).group(0)
m = 16
wx, wy = X0 + xmin * s - m, BASE - ymax * s - m
ww, wh = (xmax - xmin) * s + 2 * m, (ymax - ymin) * s + 2 * m

for mode, bg, fg in (("dark", "#0E0E10", "#FBFBF9"), ("light", "#FBFBF9", "#0E0E10")):
    for transparent in (False, True):
        back = "" if transparent else f'<rect width="{W}" height="{H}" fill="{bg}"/>\n  '
        (LOGO / f"lockup-{mode}{'-transparent' if transparent else ''}.svg").write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
  <title>Brand Anything</title>
  {back}<g transform="translate({PAD} {PAD}) scale({MARK / 1024})">{inner}</g>
  <path d="{path}" fill="{fg}"/>
</svg>
''', encoding="utf-8", newline="\n")
    (LOGO / f"wordmark-{mode}.svg").write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{wx:.1f} {wy:.1f} {ww:.1f} {wh:.1f}" width="{ww:.0f}" height="{wh:.0f}">
  <title>Brand Anything</title>
  <path d="{path}" fill="{fg}"/>
</svg>
''', encoding="utf-8", newline="\n")
    shutil.copy(LOGO / f"lockup-{mode}.svg", ROOT / "apps/web/public/brand" / f"lockup-{mode}.svg")
    shutil.copy(LOGO / f"lockup-{mode}-transparent.svg", ROOT / "docs" / f"lockup-on-{mode}.svg")
for to in ("apps/web/public/brand", "docs"):
    shutil.copy(LOGO / "mark.svg", ROOT / to / "mark.svg")
# components/logo.tsx in the studio holds the same path: paste it there when the wordmark changes.
print(f"viewBox {X0 + xmin * s:.1f} {BASE - ymax * s:.1f} {(xmax - xmin) * s:.1f} {ymax * s:.1f}")
print(path)
