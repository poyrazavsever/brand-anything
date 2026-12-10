"""Build outlined Brand Anything lockups and wordmarks (no font dependency).

Put Outfit[wght].ttf (OFL, github.com/google/fonts/tree/main/ofl/outfit) next to
this file as Outfit.ttf, then run: python build_lockup.py
Needs: pip install fonttools uharfbuzz

Same rules as the studio's components/logo.tsx:
- Outfit 800, tracking -0.02em.
- The letters' ascender-to-baseline height equals the mark's height and sits
  level with it; descenders hang below.
- Gap between mark and text: 0.3 x mark height.
- Page-fold gradient: orange up to the middle of the "A", a thin grey fold, then ink.

Writes brandkit/logo/{lockup,wordmark}-{dark,light}[-transparent].svg and copies the
lockups used elsewhere (apps/web/public/brand, docs).
"""
import re, shutil
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
LOGO = HERE.parent / "logo"
TEXT = "Brand Anything"
PAD, MARK = 40, 240  # mark tile: 240 x 240 at (40, 40)

inst = instantiateVariableFont(TTFont(HERE / "Outfit.ttf"), {"wght": 800})
inst.save(HERE / "Outfit-800.ttf")
font = hb.Font(hb.Face(hb.Blob.from_file_path(str(HERE / "Outfit-800.ttf"))))
buf = hb.Buffer(); buf.add_str(TEXT); buf.guess_segment_properties()
hb.shape(font, buf, {"kern": True, "liga": True})
gs = inst.getGlyphSet(); order = inst.getGlyphOrder()
upm = inst["head"].unitsPerEm

# Layout in font units (y up, baseline 0) to find the ink box.
track = -0.02 * upm
glyphs, x = [], 0.0
for i, (info, pos) in enumerate(zip(buf.glyph_infos, buf.glyph_positions)):
    glyphs.append((order[info.codepoint], x + pos.x_offset, TEXT[info.cluster]))
    x += pos.x_advance + track
bp = BoundsPen(gs)
for name, gx, _ in glyphs:
    gs[name].draw(TransformPen(bp, (1, 0, 0, 1, gx, 0)))
xmin, ymin, xmax, ymax = bp.bounds

# Scale so ascender-to-baseline = mark height; baseline level with the mark's bottom.
s = MARK / ymax
BASE = PAD + MARK
X0 = PAD + MARK + 0.3 * MARK - xmin * s
H = round(BASE - ymin * s + PAD)
W = round(X0 + xmax * s + PAD)

pen = SVGPathPen(gs); a_box = None
for name, gx, ch in glyphs:
    gs[name].draw(TransformPen(pen, (s, 0, 0, -s, X0 + gx * s, BASE)))
    if ch == "A" and a_box is None:
        b = BoundsPen(gs); gs[name].draw(b)
        a_box = (X0 + (gx + b.bounds[0]) * s, X0 + (gx + b.bounds[2]) * s)
path = pen.getCommands()

size = upm * s
px, py = (a_box[0] + a_box[1]) / 2, BASE - 0.37 * size  # centre of the "A"
dx, dy = 0.883, 0.469  # CSS 118deg
L = 2 * size
x1, y1, x2, y2 = px - dx * L, py - dy * L, px + dx * L, py + dy * L

mark = (LOGO / "mark.svg").read_text(encoding="utf-8")
inner = re.search(r"<defs>.*</g>", mark, re.S).group(0).replace('id="tile"', 'id="tile-m"').replace("url(#tile)", "url(#tile-m)")


def gradient(fg):
    return f'''<linearGradient id="fold" gradientUnits="userSpaceOnUse" x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}">
      <stop offset="0.5" stop-color="#FF5B1F"/><stop offset="0.5" stop-color="#C9C3B6"/>
      <stop offset="0.527" stop-color="#C9C3B6"/><stop offset="0.527" stop-color="{fg}"/>
    </linearGradient>'''


# Wordmark crop: the ink box plus a small margin.
m = 16
wx, wy = X0 + xmin * s - m, BASE - ymax * s - m
ww, wh = (xmax - xmin) * s + 2 * m, (ymax - ymin) * s + 2 * m

for mode, bg, fg in (("dark", "#111111", "#F4F1EA"), ("light", "#F4F1EA", "#111111")):
    edge = '<rect x="1.5" y="1.5" width="1021" height="1021" rx="231" fill="none" stroke="#C9C3B6" stroke-width="12"/>' if mode == "light" else ""
    for transparent in (False, True):
        back = "" if transparent else f'\n  <rect width="{W}" height="{H}" fill="{bg}"/>'
        suffix = "-transparent" if transparent else ""
        (LOGO / f"lockup-{mode}{suffix}.svg").write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
  <title>Brand Anything — primary lockup ({mode})</title>
  <defs>
    {gradient(fg)}
  </defs>{back}
  <g transform="translate({PAD} {PAD}) scale({MARK / 1024})">
    {inner}
    {edge}
  </g>
  <path d="{path}" fill="url(#fold)"/>
</svg>
''', encoding="utf-8")
    (LOGO / f"wordmark-{mode}.svg").write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{wx:.1f} {wy:.1f} {ww:.1f} {wh:.1f}" width="{ww:.0f}" height="{wh:.0f}">
  <title>Brand Anything — wordmark ({mode})</title>
  <defs>
    {gradient(fg)}
  </defs>
  <path d="{path}" fill="url(#fold)"/>
</svg>
''', encoding="utf-8")

for mode in ("dark", "light"):
    shutil.copy(LOGO / f"lockup-{mode}.svg", ROOT / "apps/web/public/brand" / f"lockup-{mode}.svg")
    shutil.copy(LOGO / f"lockup-{mode}-transparent.svg", ROOT / "docs" / f"lockup-on-{mode}.svg")
print("ok", W, H)
