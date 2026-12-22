import assert from "node:assert/strict";
import { test } from "node:test";
import type { BrandColor } from "@brand-anything/core";
import { backgroundColor, colorsIn, logoVariants, nearest, snapToPalette, stripBackground } from "./index";

const palette: BrandColor[] = [
  { name: "Cream", hex: "#FFF7E8", role: "background" },
  { name: "Ink", hex: "#1B1A17", role: "text" },
  { name: "Tomato", hex: "#FF4B3E", role: "primary" },
];

// Same shape as a Recraft V4.1 vector result (real output, paths shortened).
const recraft = `<svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 2048" width="2048" height="2048" xmlns:c2pa="http://c2pa.org/manifest"><metadata><c2pa:manifest>AAAA</c2pa:manifest></metadata>
<path transform="translate(0,0)" fill="rgb(255,247,232)" d="M 0 0 L 2048 0 L 2048 2048 L 0 2048 L 0 0 z"/>
<path transform="translate(0,0)" fill="rgb(27,26,23)" d="M 10 10 L 20 20 z"/>
<path transform="translate(0,0)" fill="rgb(255,75,62)" d="M 30 30 L 40 40 z"/>
<path transform="translate(0,0)" fill="rgb(230,125,112)" d="M 50 50 L 60 60 z"/>
<path transform="translate(0,0)" fill="rgb(255,247,232)" d="M 70 70 L 80 80 z"/>
</svg>`;

test("off-palette colors snap to the nearest palette color", () => {
  assert.equal(nearest("rgb(230,125,112)", palette).name, "Tomato");
  assert.equal(nearest("#222222", palette).name, "Ink");
  assert.deepEqual(colorsIn(snapToPalette(recraft, palette)).sort(), ["#1B1A17", "#FF4B3E", "#FFF7E8"]);
});

test("metadata and the painted background are removed", () => {
  const bare = stripBackground(snapToPalette(recraft, palette));
  assert.doesNotMatch(bare, /metadata|c2pa/);
  assert.doesNotMatch(bare, /M 0 0 L 2048 0/);
  assert.equal(backgroundColor(recraft), "#FFF7E8");
  assert.equal(backgroundColor(bare), undefined);
});

test("variants", () => {
  const v = logoVariants(recraft, palette);
  assert.equal(backgroundColor(v["logo.svg"]), "#FFF7E8");
  assert.equal(backgroundColor(v["logo-transparent.svg"]), undefined);
  // mono: ink everywhere except background-colored knockouts
  assert.deepEqual(colorsIn(v["logo-mono.svg"]).sort(), ["#1B1A17", "#FFF7E8"]);
  // reverse: dark ground, ink turned to paper, the knockout turned to ink
  assert.equal(backgroundColor(v["logo-reverse.svg"]), "#1B1A17");
  assert.match(v["logo-reverse.svg"], /fill="#FFF7E8" d="M 10 10/);
  assert.match(v["logo-reverse.svg"], /fill="#FF4B3E" d="M 30 30/);
});

test("a logo without a painted background gets one in logo.svg", () => {
  const plain = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#1B1A17" d="M 1 1 z"/></svg>`;
  assert.equal(backgroundColor(logoVariants(plain, palette)["logo.svg"]), "#FFF7E8");
});

test("an app icon drawn as a tile on a backdrop is cropped to the tile; other icons are kept", async () => {
  const { unframeIcon } = await import("./index");
  const icon = (shape: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><rect width="100" height="100" fill="#111111"/>${shape}<path fill="#FF0000" d="M40 40H60V60H40Z"/></svg>`;
  const tile = icon('<path fill="#FFFFFF" fill-rule="evenodd" d="M25 15H75L85 25V75L75 85H25L15 75V25Z"/>');
  const out = unframeIcon(tile);
  assert.match(out, /viewBox="15 15 70 70"/);
  assert.match(out, /<rect x="15" y="15" width="70" height="70" fill="#FFFFFF"\/>/, "corners take the tile's color");
  assert.ok(out.includes("#FF0000"));
  const disc = icon('<circle cx="50" cy="50" r="35" fill="#FFFFFF"/>');
  assert.equal(unframeIcon(disc), disc, "round art is the icon itself");
});

test("an existing logo whose colors sink into the dark ground is reversed in one color", () => {
  const dark = [{ name: "Beyaz", hex: "#FFFFFF", role: "background" }, { name: "Gri", hex: "#2B2B2D", role: "text" }, { name: "Bordo", hex: "#891635", role: "primary" }] as typeof palette;
  const logo = (hex: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><path fill="${hex}" d="M0 0L90 0L90 90L0 90Z"/><path fill="#2B2B2D" d="M100 0L190 0L190 90L100 90Z"/></svg>`;
  const reverse = (hex: string) => colorsIn(stripBackground(logoVariants(logo(hex), dark, { snap: false })["logo-reverse.svg"]));
  assert.deepEqual(reverse("#891635"), ["#FFFFFF"]);
  // a color that reads on the dark ground stays
  assert.deepEqual(reverse("#FF5B1F"), ["#FF5B1F", "#FFFFFF"]);
});
