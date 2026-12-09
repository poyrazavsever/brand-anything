"""Build outlined Brand Anything lockups (no font dependency).

Put BricolageGrotesque[opsz,wdth,wght].ttf (OFL, github.com/google/fonts/tree/main/ofl/bricolagegrotesque)
next to this file as BricolageGrotesque.ttf, then run: python build_lockup.py
"""
import re, sys, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from pathlib import Path

HERE = Path(__file__).parent
LOGO = HERE.parent / "logo"
TEXT = "Brand Anything"
inst = instantiateVariableFont(TTFont(HERE / "BricolageGrotesque.ttf"), {"opsz": 96, "wght": 800, "wdth": 100})
inst.save(HERE / "BricolageGrotesque-800.ttf")
blob = hb.Blob.from_file_path(str(HERE / "BricolageGrotesque-800.ttf"))
font = hb.Font(hb.Face(blob))
buf = hb.Buffer(); buf.add_str(TEXT); buf.guess_segment_properties()
hb.shape(font, buf, {"kern": True, "liga": True})
gs = inst.getGlyphSet(); order = inst.getGlyphOrder()
upm = inst["head"].unitsPerEm
SIZE = 150; s = SIZE / upm; X0, BASE = 340, 212
tracking = -0.02 * SIZE
pen = SVGPathPen(gs); x = 0.0; a_box = None
for i, (info, pos) in enumerate(zip(buf.glyph_infos, buf.glyph_positions)):
    name = order[info.codepoint]
    gx = X0 + x * s + i * tracking
    tp = TransformPen(pen, (s, 0, 0, -s, gx, BASE))
    gs[name].draw(tp)
    if TEXT[info.cluster] == "A":
        a_box = (gx, gx + pos.x_advance * s)
    x += pos.x_advance
width = X0 + x * s + len(TEXT) * tracking
path = pen.getCommands()
# fold pivot: right leg of the A, ~45% up the cap height
px, py = a_box[0] + 0.72 * (a_box[1] - a_box[0]), BASE - 0.45 * 0.7 * SIZE
dx, dy = 0.883, 0.469; L = 900
x1, y1, x2, y2 = px - dx * L, py - dy * L, px + dx * L, py + dy * L
W = int(width + 40)
mark = (LOGO / "mark.svg").read_text(encoding="utf-8")
inner = re.search(r"<defs>.*</g>", mark, re.S).group(0).replace('id="tile"', 'id="tile-m"').replace("url(#tile)", "url(#tile-m)")
for mode, bg, fg in (("dark", "#111111", "#F4F1EA"), ("light", "#F4F1EA", "#111111")):
    edge = '<rect x="1.5" y="1.5" width="1021" height="1021" rx="231" fill="none" stroke="#C9C3B6" stroke-width="12"/>' if mode == "light" else ""
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} 320" width="{W}" height="320">
  <title>Brand Anything — primary lockup ({mode})</title>
  <defs>
    <linearGradient id="fold" gradientUnits="userSpaceOnUse" x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}">
      <stop offset="0.5" stop-color="#FF5B1F"/><stop offset="0.5" stop-color="#C9C3B6"/>
      <stop offset="0.512" stop-color="#C9C3B6"/><stop offset="0.512" stop-color="{fg}"/>
    </linearGradient>
  </defs>
  <rect width="{W}" height="320" fill="{bg}"/>
  <g transform="translate(40 40) scale(0.234375)">
    {inner}
    {edge}
  </g>
  <path d="{path}" fill="url(#fold)"/>
</svg>
'''
    (LOGO / f"lockup-{mode}.svg").write_text(svg, encoding="utf-8")
    # transparent wordmark-only variant
    (LOGO / f"wordmark-{mode}.svg").write_text(
        svg.replace(f'<rect width="{W}" height="320" fill="{bg}"/>', "").replace(f"translate(40 40) scale(0.234375)", "translate(-9999 0) scale(0)"),
        encoding="utf-8")
print("ok", W)
