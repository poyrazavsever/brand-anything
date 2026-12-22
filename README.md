<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/lockup-on-dark.svg" />
    <img src="docs/lockup-on-light.svg" width="640" alt="Brand Anything" />
  </picture>
</p>

<p align="center">
  <b>Idea in, brand kit out.</b><br/>
  Answer a short brief, or let your coding agent answer it, and get a whole brand kit:<br/>
  logo, palette, type, print-ready files, product mockups, digital files and a brand book.
</p>

<p align="center">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-111111?style=flat-square" />
  <img alt="Status: early alpha" src="https://img.shields.io/badge/status-early%20alpha-FF5B1F?style=flat-square" />
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-111111?style=flat-square&logo=nextdotjs" />
  <img alt="Works with Claude Code, Codex and Antigravity" src="https://img.shields.io/badge/agents-Claude%20Code%20%C2%B7%20Codex%20%C2%B7%20Antigravity-F4F1EA?style=flat-square&labelColor=111111" />
  <img alt="Provider: Higgsfield" src="https://img.shields.io/badge/provider-Higgsfield-C9C3B6?style=flat-square&labelColor=111111" />
</p>

<p align="center"><img src="docs/gallery-ostim-teknik.jpg" alt="OSTİM Teknik Üniversitesi kit: patterned hoodie, tote bags, varsity jacket, mug, cap, socks, backpack, thermos, lanyard, notebook, umbrella, keychains, power bank and flag" /></p>
<p align="center"><sub><b>OSTİM Teknik Üniversitesi</b> · built on the logo the university already has · unofficial demo, not affiliated with or endorsed by the university</sub></p>

<p align="center"><img src="docs/gallery-somun.jpg" alt="Somun bakery kit: tote bags, hoodies, mug, shop sign, wrapping paper, coffee cup, paper bags, apron, socks, business cards, carton, stickers and pen" /></p>
<p align="center"><sub><b>Somun</b> · a made-up bakery, designed from scratch, logo included</sub></p>

<p align="center">Every picture is generated from the kit's own print files. <a href="examples">See both kits in full →</a></p>

## What you get

- **Identity:** logo as SVG (light, dark, one-color), palette with roles, type pair, optional mascot and app icon. Already have a logo? The kit is built on it, in its own colors.
- **106 printable products:** business cards, hoodies, mugs, bags, packaging, signage, … as PDF and SVG in real sizes with bleed.
- **Designs, not just a logo on everything:** 14 patterns drawn from your own mark and colors, up to 6 designs per product, editable on the kit page.
- **Mockups:** photo-like product pictures made by the image model from those print files.
- **Digital:** favicon and app icon sizes, social templates, slide deck, email signature, UI kit tokens.
- **Brand book:** a PDF that updates as the kit grows.

Print files, digital files and the brand book are drawn by code and cost nothing. Logos, mascots, app icons and mockups use a paid image model; the price is shown first and nothing is spent until you confirm.

## Quick start

You need [Node.js](https://nodejs.org) 22+ and [pnpm](https://pnpm.io).

```bash
git clone https://github.com/poyrazavsever/brand-anything
cd brand-anything
pnpm install
pnpm dev:demo      # → http://localhost:3000/studio, placeholder images, no account needed
```

For real images, install the [Higgsfield CLI](https://higgsfield.ai), run `higgsfield auth login` once and start with `pnpm dev`. [fal and Replicate](docs/GUIDE.md#providers) work too. The studio's interface is in Turkish for now.

## Use it with your coding agent

This is the main way in. Give the skill to Claude Code, Codex or Antigravity while you start a product: it answers the brief from what it knows about your project, you correct it, approve the cost and pick the logo, and the kit lands in your project's `brand/` folder.

1. Clone this repository, run `pnpm install`, and set `BRAND_ANYTHING_DIR` to the folder.
2. **Claude Code:** copy [`skills/brand-anything/`](skills/brand-anything) to `~/.claude/skills/`. **Codex, Antigravity:** point to the skill file from your project's `AGENTS.md`.
3. In your project, ask for a brand kit.

Prefer the terminal?

```bash
pnpm ba init examples/somun/brand.json   # a kit from a brief (add --logo logo.svg for an existing logo)
pnpm ba print kits/somun                 # print and digital files, free
pnpm ba run kits/somun --dry-run         # what the generated images would cost
```

## Learn more

- [Guide](docs/GUIDE.md): the brief, everything in a kit, architecture, providers, all commands
- [Examples](examples): both brands with every mockup
- [Contributing](CONTRIBUTING.md) · [Product plan](docs/PLAN.md) (Turkish)

Early alpha: things still change, and image models sometimes get small lettering wrong, so check every mockup before you use it. The reference library contains no third-party images.

## License

[MIT](LICENSE) © Poyraz Avsever. The OSTİM Teknik name and logo belong to the university and are not covered by it.
