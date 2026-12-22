<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/lockup-on-dark.svg" />
    <img src="docs/lockup-on-light.svg" width="640" alt="Brand Anything" />
  </picture>
</p>

<p align="center">
  <b>Idea in, brand kit out.</b><br/>
  An open-source, agent-native brand kit orchestrator. Describe your product, pick from hundreds of references,<br/>
  and get a coherent identity with print-ready files: logo, palette, type, mascot, app icon, UI kit, mockups and a brand book.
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

You don't need to know design vocabulary. The studio keeps showing big grids of references, *"is it more like this, or like this?"*, until your taste is pinned down: style worlds, palettes, type, logo type, mascot archetype, icon style. Every later decision traces back to something you picked, so the output has a reason to look the way it does.

## The flow

The studio asks one question per screen (21 in all, grouped as Idea · Personality · Visual language · Kit). Text answers move on with Enter.

| # | Step | What you do |
|---|---|---|
| 01 | **Idea** | Five short questions: name, what it does, who it's for, product type (SaaS, mobile app, physical product, e-commerce, service, event, …) |
| 02 | **Personality** | Five either/or questions, one per screen: restrained ↔ expressive, geometric ↔ organic, familiar ↔ experimental, serious ↔ playful, luxury ↔ accessible |
| 03 | **Existing logo** | *Is your logo ready, or shall we create one?* Upload an SVG or PNG and the kit is built on it in its own colors (no logo candidates, the logo-type step is skipped); its colors become a palette option |
| 04 | **Style worlds** | Pick from 36 moodboards, searchable and filterable by feel: Corporate Clean, Playful Mascot, Liquid Glass, Editorial, Bauhaus, Japandi, Vaporwave, Anatolian, … |
| 05 | **Palette** | Options ranked for your product, personality and style picks, each with color roles and hex values |
| 06 | **Typography** | Type pairs previewed with your real brand name |
| 07 | **Logo type** | Up to 3 of 11: wordmark, lettermark, symbol + name, abstract symbol, pictorial, negative space, monoline, signature, mascot, emblem, app-icon tile — each with a generated example |
| 08 | **Mascot** | A kind of character (animal, human, abstract form, tech, living object, nature, fantasy creature, pixel), or none |
| 09 | **App icon** | Flat, glossy, clay, gradient, line, pixel, paper |
| 10 | **Applications** | 114 deliverables, pre-selected for your product type |
| 11 | **Review** | Check the brief, export `brand.json` |
| 12 | **Generate** | See the credit cost, generate logo (and mascot) candidates, pick one, then generate the kit (with an existing logo, straight to the kit) |

Every reference step also takes a free-text note and your own reference links. For example: *"I like these buttons on Collect UI, but with softer corners."*

## What's in a kit

| Foundation | Applications |
|---|---|
| Color palette with roles | **Stationery:** business card (85 × 55 mm + 3 mm bleed), letterhead, envelopes, notebooks, folder, certificate, cards, bookmark, ID badge, lanyard, pencil, ruler, stamp |
| Type pair (Google Fonts or your own files) | **Apparel:** t-shirt, polo, long sleeve, tank top, sweatshirt, hoodie, varsity jacket, cap, bucket hat, beanie, socks, scarf, bandana, apron |
| SVG logo, lockups, mono and reverse versions | **Merch:** mugs, cups, bottles, tote and paper bags, backpack, keychain, stickers, pins, ballpoint pen, phone case, power bank, umbrella, cushion, towel, playing cards, skateboard, yoga mat, wall clock, … |
| Mascot and pose set | **Packaging:** box dieline, label, bottle, can, tin, coffee cup, pouch, mailer and pizza boxes, chocolate wrapper, tape, wrapping paper, gift tag |
| App icon set (iOS, Android, favicon) | **Print:** A3/A2 posters, flyer, roll-up, booklet, book cover, invitation, postcard, ticket, menu, placemat |
| UI kit: `tokens.css`, `tokens.json` and a component sheet | **Digital:** favicon set, iOS/Android icon sizes, OG image, social post and story templates, slide deck (PDF), email signature (HTML) |
| Brand book (PDF) | **Signage:** storefront, wayfinding, vehicle wrap, billboard, flags, A-frame, bus stop, door and window signs |

Every application comes in two forms:

1. **Print-ready:** a deterministic SVG/PDF template with real trim size, bleed and safe area.
2. **Presentation:** a photographic mockup, generated by your provider from those print files.

**Not just the logo on everything.** Each product can hold up to six designs. A design picks one of 14 patterns drawn from the brand's own mark, name and palette (logo repeat, scatter, checker, oversized mark, quarter circles, confetti, terrazzo, stripes, waves, …), the product's color, the mark (logo, symbol or mascot), one-color print, size and position. A logo on top of a pattern is big and the only one: the pattern around it carries none. New kits start with a mix of plain and patterned products; you change them on the kit page, see the real print pages as you drag, and generate a new mockup of just that product when you like it.

Digital applications are drawn by code alone (exact pixel sizes, no credits) into `digital/<app>/`.

## How it works

```mermaid
flowchart LR
  W[Web studio] --> S[(brand.json)]
  C[CLI] --> S
  A[Agent skill<br/>Claude Code · Codex · Antigravity] --> S
  S --> P[planJobs]
  P --> R[Provider adapters<br/>Higgsfield · fal · Replicate]
  R --> V[Vectorize<br/>trace · snap to palette · variants]
  V --> T[Deterministic renderers<br/>print templates · brandbook]
  T --> K[/kit/ folder/]
```

- **One spec, three ways in.** The web studio, the CLI and the agent skill all read and write the same `brand.json`. You can start in the browser and finish in Claude Code.
- **Models only where they're needed.** Logo candidates use Recraft vector. Mascots and app icons use GPT Image. Photographic mockups use Seedream. Palettes, type specimens, print templates and the brand book are rendered locally from code, so copy and measurements are always exact.
- **Vectorize pipeline.** Raster output is traced to SVG, every color is snapped to the approved palette, and the result is simplified into mono, reverse and icon variants.
- **Approvals persist.** Logo and mascot are approved separately; the kit is built on the approved picks. Changing one regenerates only what depends on it.

## Quick start

```bash
git clone https://github.com/poyrazavsever/brand-anything
cd brand-anything
pnpm install
pnpm dev:demo            # → http://localhost:3000/studio, placeholder images, no account needed
```

For real generation install the [Higgsfield CLI](https://higgsfield.ai) and run `higgsfield auth login` once, then use `pnpm dev`. Credentials stay with the CLI; Brand Anything never writes API keys to disk. The studio API only answers requests from `localhost`.

Other providers run the same plan over their HTTP APIs. Put your key in the environment and pick the provider with `BRAND_PROVIDER` (studio) or `--provider` (CLI):

| Provider | Key | Models used |
|---|---|---|
| Higgsfield (default) | `higgsfield auth login` | Recraft V4.1, GPT Image 2, Seedream 5 Pro |
| fal | `FAL_KEY` | `fal-ai/recraft/v4.1/text-to-vector`, `openai/gpt-image-2` (+ `/edit`), `bytedance/seedream/v5/pro` (text-to-image / edit) |
| Replicate | `REPLICATE_API_TOKEN` | `recraft-ai/recraft-v4.1-svg`, `openai/gpt-image-2`, `bytedance/seedream-5-pro` |

fal and Replicate estimates are list prices in USD (≈), not a quote: the exact charge is on your provider's dashboard. Approved logos and earlier outputs are sent to them as images (data URIs).

### Generation: candidates → approval → kit

1. **Candidates.** The plan first holds only logo candidates (3–6, spread over your logo types) and, if you chose a mascot, 2 mascot candidates. The studio shows the credit estimate; nothing is spent until you confirm.
2. **Approval.** Pick a logo (and mascot). Approving writes a palette-exact set to `logo/approved/` (`logo.svg`, `logo-transparent.svg`, `logo-mono.svg`, `logo-reverse.svg`) and the same four for the mascot in `mascot/approved/`. PNG results are traced to SVG first; the mono variant keeps details that sit on dark shapes as knockouts. A raster app icon also gets `app-icon/app-icon-vector.svg`.
3. **Kit.** The app icon and one mockup per product design are generated *from the approved picks* (passed as reference images). Print files, digital files and the brand book are rendered locally.

**Already have a logo?** Upload it in the studio's *Existing logo* step, or pass `--logo` to `init` (or set `existingLogo.file` in `brand.json`, or run `pnpm ba logo kits/<name> logo.svg`). SVGs are flattened to outlines as drawn; PNGs are traced. There are no logo candidates and nothing to approve for the logo: the set (`logo/approved/`) keeps the logo's own colors, the palette can come from them, and the kit is generated from it. The original is kept as `logo/source.*`.

Everything lives in `kits/<name>/`: `brand.json` (with approvals), `jobs.json` (state) and the files. Reruns only regenerate what changed and what depends on it; an approval is dropped if its candidate has to be regenerated, so the kit is never built on a picture you didn't see.

### CLI and agents

The studio, the CLI and agents share the same kit folder:

```bash
pnpm ba catalog                      # every valid option id
pnpm ba init ./brand.json            # → kits/<name>/
pnpm ba init ./brand.json --logo logo.svg   # … built on an existing logo
pnpm ba logo kits/<name> logo.svg    # add or replace the existing logo
pnpm ba run kits/<name> --dry-run    # credit estimate, creates no jobs
pnpm ba run kits/<name>              # candidates, or the kit once approved
pnpm ba approve kits/<name> logo-2
pnpm ba status kits/<name>
pnpm ba run kits/<name> --only mockup-mug --force   # redo one item
pnpm ba print kits/<name>            # print-ready PDF/SVG + digital files (local, no credits)
pnpm ba brandbook kits/<name>        # the brand book PDF (local, no credits)
pnpm ba export kits/<name>           # the finished kit as <name>-kit.zip
```

Open a CLI-made kit in the studio with `/studio?kit=<name>`.

### Use it from your own project

The main way in is the agent skill, [`skills/brand-anything/SKILL.md`](skills/brand-anything/SKILL.md). Start a new product, give the skill to your coding agent, and it answers the brand brief itself from what it knows about the project, honestly and one step at a time, with the evidence for each answer. You correct it, approve the spend, pick the logo, and the kit lands in your project's `brand/` folder.

1. Clone this repository once and run `pnpm install` in it.
2. Make the skill available to your agent:
   - **Claude Code:** copy `skills/brand-anything/` to `~/.claude/skills/` (every project) or to `<project>/.claude/skills/`.
   - **Codex, Antigravity:** point them at the skill file from the project's `AGENTS.md`.
3. Set `BRAND_ANYTHING_DIR` to the clone, or tell the agent where it is.
4. In your project, ask for a brand kit. The agent runs the CLI from your project root through `node $BRAND_ANYTHING_DIR/ba.mjs …`, so paths resolve there and the kit is written to `brand/<name>/`.

To browse the kit, run `BRAND_KITS_DIR=<project>/brand pnpm dev` in the clone and open `http://localhost:3000/kits/<name>`.

### Examples

Two finished brands ship with the repository. Each is only a brief (`brand.json`) and a logo; everything else is built from them.

| [Somun](examples/somun) | [OSTİM Teknik Üniversitesi](examples/ostim-teknik) |
|---|---|
| <img alt="Somun's identity board: logo, palette, type and business cards" src="examples/somun/showcase.jpg" width="420" /> | <img alt="OSTİM Teknik Üniversitesi identity board: logo on light, burgundy and dark grounds, palette, type and business cards" src="examples/ostim-teknik/showcase.jpg" width="420" /> |
| A made-up neighbourhood bakery, designed from scratch. The board is rendered in 3D by the provider. | A real university in Ankara that already has its logo: the kit is built around it. The board is drawn by code; the products are generated. |

The products below are mockups generated by the provider from each kit's own print files: patterns, colors and logos come from the kit, not from the model.

**Somun**

<!-- mockups:somun -->
<table>
<tr><td><img src="examples/somun/mockups/hoodie-2.jpg" width="260" alt="Somun hoodie in a scattered loaf pattern" /></td><td><img src="examples/somun/mockups/mug.jpg" width="260" alt="Somun checkerboard mug" /></td><td><img src="examples/somun/mockups/hoodie.jpg" width="260" alt="Somun dark hoodie, front and back" /></td></tr>
<tr><td><img src="examples/somun/mockups/wrapping-paper.jpg" width="260" alt="Somun wrapping paper roll and wrapped gift" /></td><td><img src="examples/somun/mockups/pen.jpg" width="260" alt="Somun ballpoint pen" /></td><td><img src="examples/somun/mockups/tote-bag.jpg" width="260" alt="Somun canvas tote bag" /></td></tr>
<tr><td><img src="examples/somun/mockups/apron.jpg" width="260" alt="Somun linen apron" /></td><td><img src="examples/somun/mockups/coffee-cup.jpg" width="260" alt="Somun paper coffee cup" /></td><td><img src="examples/somun/mockups/paper-bag.jpg" width="260" alt="Somun paper bags" /></td></tr>
<tr><td><img src="examples/somun/mockups/sticker.jpg" width="260" alt="Somun die-cut stickers" /></td><td><img src="examples/somun/mockups/storefront.jpg" width="260" alt="Somun shop sign" /></td><td><img src="examples/somun/mockups/socks.jpg" width="260" alt="Somun patterned socks" /></td></tr>
<tr><td><img src="examples/somun/mockups/tote-bag-2.jpg" width="260" alt="Somun patterned tote bag with one big mark" /></td><td><img src="examples/somun/mockups/business-card.jpg" width="260" alt="Somun business cards" /></td><td><img src="examples/somun/mockups/box.jpg" width="260" alt="Somun carton" /></td></tr>
</table>
<!-- /mockups:somun -->

**OSTİM Teknik Üniversitesi**

<!-- mockups:ostim-teknik -->
<table>
<tr><td><img src="examples/ostim-teknik/mockups/tote-bag-2.jpg" width="260" alt="OSTİM Teknik patterned tote bag with one big logo" /></td><td><img src="examples/ostim-teknik/mockups/hoodie-2.jpg" width="260" alt="OSTİM Teknik hoodie in a quarter-circle pattern" /></td><td><img src="examples/ostim-teknik/mockups/mug.jpg" width="260" alt="OSTİM Teknik checkerboard mug" /></td></tr>
<tr><td><img src="examples/ostim-teknik/mockups/hoodie.jpg" width="260" alt="OSTİM Teknik burgundy hoodie, front and back" /></td><td><img src="examples/ostim-teknik/mockups/cap.jpg" width="260" alt="OSTİM Teknik cap with the symbol" /></td><td><img src="examples/ostim-teknik/mockups/umbrella.jpg" width="260" alt="OSTİM Teknik umbrella" /></td></tr>
<tr><td><img src="examples/ostim-teknik/mockups/tshirt.jpg" width="260" alt="OSTİM Teknik T-shirt, front and back" /></td><td><img src="examples/ostim-teknik/mockups/water-bottle.jpg" width="260" alt="OSTİM Teknik water bottle" /></td><td><img src="examples/ostim-teknik/mockups/pen.jpg" width="260" alt="OSTİM Teknik ballpoint pens" /></td></tr>
<tr><td><img src="examples/ostim-teknik/mockups/tote-bag.jpg" width="260" alt="OSTİM Teknik burgundy tote bag" /></td><td><img src="examples/ostim-teknik/mockups/socks.jpg" width="260" alt="OSTİM Teknik black socks with the symbol" /></td><td><img src="examples/ostim-teknik/mockups/varsity-jacket.jpg" width="260" alt="OSTİM Teknik varsity jacket" /></td></tr>
<tr><td><img src="examples/ostim-teknik/mockups/backpack.jpg" width="260" alt="OSTİM Teknik backpack" /></td><td><img src="examples/ostim-teknik/mockups/beanie.jpg" width="260" alt="OSTİM Teknik beanie" /></td><td><img src="examples/ostim-teknik/mockups/laptop-sleeve.jpg" width="260" alt="OSTİM Teknik laptop sleeve" /></td></tr>
<tr><td><img src="examples/ostim-teknik/mockups/spiral-notebook.jpg" width="260" alt="OSTİM Teknik spiral notebook" /></td><td><img src="examples/ostim-teknik/mockups/thermos.jpg" width="260" alt="OSTİM Teknik thermos" /></td><td><img src="examples/ostim-teknik/mockups/lanyard.jpg" width="260" alt="OSTİM Teknik lanyard" /></td></tr>
<tr><td><img src="examples/ostim-teknik/mockups/keychain.jpg" width="260" alt="OSTİM Teknik keychains" /></td><td><img src="examples/ostim-teknik/mockups/powerbank.jpg" width="260" alt="OSTİM Teknik powerbank" /></td><td><img src="examples/ostim-teknik/mockups/flag.jpg" width="260" alt="OSTİM Teknik flag" /></td></tr>
</table>
<!-- /mockups:ostim-teknik -->

```bash
pnpm ba init examples/somun/brand.json     # → kits/somun/   (or examples/ostim-teknik/brand.json)
pnpm ba print kits/somun                   # print and digital files, no credits
pnpm ba brandbook kits/somun               # the brand book, no credits
pnpm ba run kits/somun --dry-run           # price of the photographic mockups (2.5 Higgsfield credits each)
```

> The OSTİM Teknik kit is an unofficial demonstration, not affiliated with or endorsed by the university; the name and logo belong to them. `logo.svg` is redrawn from a 300 px image (the lettering in Montserrat), so use the university's own files for real work.

## Project structure

```
apps/web/                 Next.js studio: wizard, generate step, local kit API (src/app/api/kits)
packages/core/            brand.json schema · question graph · reference library
                          application catalog · palette & type options · planJobs (candidates + kit)
packages/providers/       provider interface · Higgsfield CLI, fal and Replicate adapters · demo provider
                          runner · kit service · CLI (`pnpm ba`)
packages/renderers/       print and digital templates · brand book · SVG normalizer · outlined type (fontkit) · rasterizer · SVG, PDF, ICO and zip writers
packages/vectorize/       PNG decoding and tracing · palette snapping · logo colors · transparent, layer-aware mono and reverse variants
skills/brand-anything/    agent skill (SKILL.md)
brandkit/                 Brand Anything's own brand kit (we dogfood the process)
  logo/                   mark.svg · lockup-{dark,light}[-transparent].svg · wordmark-{dark,light}.svg
  fonts/build_lockup.py   outlines the Outfit 800 wordmark and builds the lockups
docs/PLAN.md              full product & architecture plan (Turkish)
```

## Roadmap

- [x] **Phase 0 · Identity:** our own palette, icon, type, wordmark and README
- [x] **Phase 1 · Skeleton:** monorepo, `brand.json` schema, 11-step studio, job planner
- [x] **Phase 2 · Generation:** Higgsfield adapter, candidates → approval → kit, SVG palette snapping and logo variants, studio generate step, CLI, agent skill
- [x] **Phase 2.5 · Vectors:** PNG mascots and app icons traced to palette-exact SVG, layer-aware one-color variant, a mascot set beside the logo set
- [x] **Phase 3 · Print:** business card, letterhead, A3/A2 poster, A5 flyer, tee, tote and mug templates → PDF (trim/bleed boxes, crop marks, outlined type) and SVG; the whole kit as one zip
- [x] **Phase 4 · Presentation:** ~~mockup scenes~~ (printable items are photographed from their own print files), ~~brandbook~~ (A4 PDF: logo and clear space, colours with HEX/RGB/CMYK and contrast, type, mascot, icon, applications), ~~3D showcase grid~~ (a bento board of the identity, rendered locally, then turned into a 3D scene from that board)
- [x] **Phase 5 · Agents:** ~~a much bigger reference library~~ (84 cards: 36 style worlds, 17 logo types, 15 mascot kinds, 16 icon styles; search and tag filters), ~~more providers~~ (fal and Replicate next to Higgsfield; CLI and skills landed in Phase 2)
- [x] **Studio UI polish:** ~~kit viewer~~ (`/kits` lists every kit; `/kits/<slug>` presents one: palette with copyable codes, type specimens, logo and mascot sets, app icon sizes, mockup gallery with a lightbox, print files, brand book, zip), ~~motion~~, ~~real reference imagery~~ (83 generated previews, 3 MB of WebP, made with `pnpm ba refs`; a card without one falls back to its code-drawn preview)
- [x] **Whole catalog:** print files for every physical application (envelope, notebook, ID badge, stamp, apparel, merch, packaging with a carton dieline, roll-up, booklet, book cover, signage) and an HTML email signature; a finished example in [`examples/somun`](examples/somun)
- [x] **Existing brands and digital:** ~~start from a logo you already have~~ (studio upload, `--logo`, `ba logo`; SVG normalized, PNG traced, palette from its colors), ~~digital deliverables~~ (favicon, icon sizes, OG image, social templates, slide deck, UI kit tokens, all drawn by code)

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
