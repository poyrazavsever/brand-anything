<p align="center">
  <img src="docs/app-icon.png" width="148" alt="Brand Anything app icon: a black cat peeking up at a dog-eared page" />
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/lockup-on-dark.svg" />
    <img src="docs/lockup-on-light.svg" width="460" alt="Brand Anything" />
  </picture>
</p>

<p align="center">
  <b>Idea in, brand kit out.</b><br/>
  An open-source, agent-native brand kit orchestrator. Describe your product, pick from hundreds of references,<br/>
  and get a coherent identity with print-ready files: logo, palette, type, mascot, app icon, UI kit, mockups and a landing page.
</p>

<p align="center">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-111111?style=flat-square" />
  <img alt="Status: early alpha" src="https://img.shields.io/badge/status-early%20alpha-FF5B1F?style=flat-square" />
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-111111?style=flat-square&logo=nextdotjs" />
  <img alt="Works with Claude Code, Codex and Antigravity" src="https://img.shields.io/badge/agents-Claude%20Code%20%C2%B7%20Codex%20%C2%B7%20Antigravity-F4F1EA?style=flat-square&labelColor=111111" />
  <img alt="Provider: Higgsfield" src="https://img.shields.io/badge/provider-Higgsfield-C9C3B6?style=flat-square&labelColor=111111" />
</p>

---

## Why another brand generator?

Most AI brand tools go straight from a one-line prompt to a logo. The result looks generic because nobody ever found out what *you* actually like.

Brand Anything spends its effort before generation:

> **Quality comes from reference density and good questions, not from the model.**

You don't need to know design vocabulary. The studio keeps showing big grids of references, *"is it more like this, or like this?"*, until your taste is pinned down: style worlds, palettes, type, logo type, mascot archetype, icon style, UI style. Every later decision traces back to something you picked, so the output has a reason to look the way it does.

## The flow

| # | Step | What you do |
|---|---|---|
| 01 | **Idea** | Name, what it does, who it's for, product type (SaaS, mobile app, physical product, e-commerce, service, event, …) |
| 02 | **Personality** | Five sliders: restrained ↔ expressive, geometric ↔ organic, familiar ↔ experimental, serious ↔ playful, luxury ↔ accessible |
| 03 | **Style worlds** | Pick from moodboards: Corporate Clean, Playful Mascot, Liquid Glass, Editorial, Neo-Brutalist, Retro, Dark Tech, Gamified, Clay 3D, … |
| 04 | **Palette** | Options ranked by your style picks, each with color roles and hex values |
| 05 | **Typography** | Type pairs previewed with your real brand name |
| 06 | **Logo type** | Wordmark, lettermark, symbol, mascot, emblem, or app-icon tile |
| 07 | **Mascot** | Character archetypes, or none |
| 08 | **App icon** | Flat, glossy, clay, gradient, line, pixel, paper |
| 09 | **UI style** | Minimal, glassy, gamified, neo-brutal, soft-skeuo, dark pro |
| 10 | **Applications** | 46 deliverables, pre-selected for your product type |
| 11 | **Review** | Export `brand.json` and the generation plan |

Every reference step also takes a free-text note and your own reference links. For example: *"I like these buttons on Collect UI, but with softer corners."*

## What's in a kit

| Foundation | Applications |
|---|---|
| Color palette with roles | **Stationery:** business card (85 × 55 mm + 3 mm bleed), letterhead, envelope, notebook, ID badge, stamp, email signature |
| Type pair (Google Fonts or your own files) | **Apparel:** t-shirt, sweatshirt, hoodie, cap, apron |
| SVG logo, lockups, mono and reverse versions | **Merch:** mug, thermos, tote and paper bags, keychain, stickers, pins, pen, phone case, wall clock |
| Mascot and pose set | **Packaging:** box dieline, label, bottle, coffee cup, pouch, gift tag |
| App icon set (iOS, Android, favicon) | **Print:** A3/A2 posters, flyer, roll-up, booklet, book cover |
| UI kit: design tokens and component preview | **Digital:** landing page, social templates, OG image, slide deck |
| Brandbook (PPTX/PDF) | **Signage:** storefront, wayfinding, vehicle wrap |

Every application comes in two forms:

1. **Print-ready:** a deterministic SVG/PDF template with real trim size, bleed and safe area.
2. **Presentation:** a photographic or 3D mockup scene.

## How it works

```mermaid
flowchart LR
  W[Web studio] --> S[(brand.json)]
  C[CLI] --> S
  A[Agent skill<br/>Claude Code · Codex · Antigravity] --> S
  S --> P[planJobs]
  P --> R[Provider adapters<br/>Higgsfield → fal → …]
  R --> V[Vectorize<br/>trace · snap to palette · variants]
  V --> T[Deterministic renderers<br/>print templates · landing page · brandbook]
  T --> K[/kit/ folder/]
```

- **One spec, three ways in.** The web studio, the CLI and the agent skill all read and write the same `brand.json`. You can start in the browser and finish in Claude Code.
- **Models only where they're needed.** Logo candidates use Recraft vector. Mascots and app icons use GPT Image. Photographic mockups use Seedream. Palettes, type specimens, print templates and the landing page are rendered locally from code, so copy and measurements are always exact.
- **Vectorize pipeline.** Raster output is traced to SVG, every color is snapped to the approved palette, and the result is simplified into mono, reverse and icon variants.
- **Approvals persist.** Each foundation (palette, logo, type) is approved separately. Changing one regenerates only what depends on it.

## Quick start

```bash
git clone https://github.com/poyrazavsever/brand-anything
cd brand-anything
pnpm install
pnpm dev                 # → http://localhost:3000/studio
```

To generate assets you also need the [Higgsfield CLI](https://higgsfield.ai). Install it and run `higgsfield auth login` once. Credentials stay with the CLI; Brand Anything never writes API keys to disk.

## Project structure

```
apps/web/                 Next.js studio (wizard + landing)
packages/core/            brand.json schema · question graph · reference library
                          application catalog · palette & type options · job planner
brandkit/                 Brand Anything's own brand kit (we dogfood the process)
  logo/                   mark.svg · lockup-{dark,light}[-transparent].svg · wordmark-{dark,light}.svg
  fonts/build_lockup.py   outlines the wordmark from the real font
docs/PLAN.md              full product & architecture plan (Turkish)
```

Planned packages: `providers` (Higgsfield, fal, Replicate), `renderers` (SVG/PDF print templates), `vectorize`, `cli`, and `skills/brand-anything` (`SKILL.md` for Claude Code, `AGENTS.md` for Codex and Antigravity).

## Roadmap

- [x] **Phase 0 · Identity:** our own palette, icon, type, wordmark and README
- [x] **Phase 1 · Skeleton:** monorepo, `brand.json` schema, 11-step studio, job planner
- [ ] **Phase 2 · Generation:** Higgsfield adapter, logo, mascot and icon candidates, vectorize pipeline
- [ ] **Phase 3 · Print:** business card, poster, letterhead, tee, tote and mug templates → PDF/SVG, zip export
- [ ] **Phase 4 · Presentation:** mockup scenes, 3D showcase grid, landing page template, brandbook
- [ ] **Phase 5 · Agents:** CLI, Claude/Codex/Antigravity skills, a much bigger reference library, more providers
- [ ] **Studio UI polish:** real reference imagery, motion, kit viewer

## Our own brand

Brand Anything's identity was made with Brand Anything's own process.

| | |
|---|---|
| **Palette, Swatch Ink** | ![#111111](https://img.shields.io/badge/Press%20Ink-111111-111111?style=flat-square) ![#F4F1EA](https://img.shields.io/badge/Proof%20Paper-F4F1EA-F4F1EA?style=flat-square) ![#FF5B1F](https://img.shields.io/badge/Signal%20Orange-FF5B1F-FF5B1F?style=flat-square) ![#C9C3B6](https://img.shields.io/badge/Stock%20Grey-C9C3B6-C9C3B6?style=flat-square) |
| **Type** | Bricolage Grotesque 800 for display · Inter for body |
| **Mark** | *Dog-ear Cat:* a black cat peeking up at a page with a folded corner. The page stays blank until you brand it. |
| **Wordmark** | *Page fold:* the name starts as an orange page and curls back to ink at the A of "Anything". It ships as outlined SVG, so no font install is needed. |

## References and licensing

The reference library **never redistributes third-party images** (Collect UI, Dribbble, Behance, …). A reference card stores tags, an original CSS or generated preview, and at most an outbound link. Contributed reference images must be your own work or permissively licensed.

## Contributing

It's early. Issues with ideas, reference categories or deliverable templates are very welcome. See [`docs/PLAN.md`](docs/PLAN.md) for where things are going.

## License

[MIT](LICENSE) © Poyraz Avsever
