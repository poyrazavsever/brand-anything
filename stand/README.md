# Stand materials

Everything for showing Brand Anything at a stand. Finished files are in [`out/`](out).

| File | What it is |
|---|---|
| `out/afis.pdf` | Poster, 50 × 70 cm with 3 mm bleed (page 506 × 706 mm, RGB) |
| `out/loop.mp4` | 30-second loop for the screen, 1920 × 1080, 30 fps, silent; the last frame meets the first |
| `out/baski/` | Print files of 12 signs and giveaways: roll-up, flag, T-shirt, tote bag, stickers, pins… (RGB, real size). The roll-up (85 × 200 cm, 5 mm bleed) and the A5 flyer (3 mm bleed) are drawn here, with the QR code; the rest come from the kit |
| `out/urunler.jpg` | How those 12 look when printed (generated mockups) |
| `loop.html` | The same loop, played live by a browser: open it and press F11 |

`brand.json` is the brief for the stand's giveaways and signs (roll-up, flag, T-shirt,
tote bag, stickers, pins…), built on the flat cat in `assets/kedi.svg`:

```bash
pnpm ba init stand/brand.json --logo stand/assets/kedi.svg
pnpm ba print kits/brand-anything     # print files, free
```

Rebuild the poster and the loop after a change with `node stand/build.mjs` (`afis`, `rollup`, `el-ilani` or `loop` for
one of them). It needs `playwright-core` with a Chromium, and ffmpeg for the video.

The QR code (`assets/qr.svg`) opens https://brand-anything-ashy.vercel.app.
Replace the file and rebuild if the site moves.

Geist is used under the SIL Open Font License (`assets/fonts/LICENSE.txt`).
Çınar Bakkal and Somun are made-up brands.
