---
name: brand-anything
description: Build a complete brand kit (logo candidates or the brand's existing logo, logo and mascot sets, app icon, print files, mockups, digital files, brand book) for the project you are working in. You answer the brand brief yourself from what you know about the project, honestly and step by step, the user confirms it, then the Brand Anything CLI generates candidates → the user approves → the kit. Use at the start of a new product or project, for a company that already has a logo and wants a kit built on it, or whenever the user wants a brand identity, logo or brand kit, or wants to continue a kit started in the Brand Anything studio.
---

# Brand Anything

You are working inside the user's project and already know a lot about it:
what it does, who it is for, how it talks. Use that. Your job is to **answer
the brand brief yourself, honestly and in detail, one step at a time**, show
the user each answer with the evidence behind it, let them correct it, then
drive generation: **candidates → user approves → kit**.

The brief is the same one the web studio asks (`STEPS` in
`packages/core/src/steps.ts`). The difference: there a person answers from
memory; here you answer from the project, and the person checks you.

## Setup

The CLI lives in the Brand Anything repository. Look for it in this order:

1. `BRAND_ANYTHING_DIR`, if it is set.
2. `~/.brand-anything`.
3. Not there: tell the user you need it and, on a yes, set it up once (needs
   git, Node.js 22+ and pnpm):

```bash
git clone --depth 1 https://github.com/poyrazavsever/brand-anything ~/.brand-anything
cd ~/.brand-anything && pnpm install
```

Below, `BRAND_ANYTHING_DIR` stands for the folder you found.
Run every command **from the project's root**, so the brief and the kit stay
in the project:

```bash
BA="node $BRAND_ANYTHING_DIR/ba.mjs"

$BA catalog --json                # every valid option id (never invent ids)
$BA init brand.json --kits brand  # create brand/<slug>/ from the brief
$BA init brand.json --kits brand --logo assets/logo.svg   # … built on an existing logo
$BA logo brand/<slug> <file.svg|png> [--spells-name]     # add or replace the existing logo
$BA status brand/<slug> [--json]  # what exists, what waits for approval
$BA run brand/<slug> --dry-run    # credit estimate; creates no jobs
$BA run brand/<slug>              # generate what the plan holds now
$BA approve brand/<slug> <logo-N|mascot-N>
$BA print brand/<slug>            # print-ready PDF/SVG and digital files; local, spends nothing
$BA brandbook brand/<slug>        # the brand book PDF; local, spends nothing
$BA export brand/<slug> --out brand/<slug>-kit.zip
```

(Inside the Brand Anything repository itself, `pnpm ba …` does the same with
kits in `kits/`.) To see the kit in the browser, the user runs
`BRAND_KITS_DIR=<project>/brand pnpm dev` in the Brand Anything folder and
opens `http://localhost:3000/kits/<slug>`.

## Rules

- **Never spend credits without a yes.** Before every real `run`, do a
  `--dry-run`, tell the user the credit total and what it buys, and wait for
  an explicit go-ahead in chat. One yes covers one run.
- **Approvals are the user's.** Never run `approve` on your own judgment. Show
  the candidates, give your read if asked, and approve only the one they pick.
- **Use ids from `catalog`.** Run it once at the start. Don't guess ids.
- **No credentials.** The Higgsfield CLI holds the login. If a command fails
  with an auth error, ask the user to run `higgsfield auth login` themselves.
  If the user prefers fal or Replicate, pass `--provider fal` or
  `--provider replicate` to `run`; the key (`FAL_KEY`, `REPLICATE_API_TOKEN`)
  must already be in their environment. Never ask for it or write it anywhere.
  Their estimates are approximate USD list prices: say so before the yes.
- Talk in the user's language. Prompts sent to models are built in English by
  the code; you don't write them.

## 1. Answer the brief

Read the project first: README, docs, package or app manifests, the landing
copy or UI strings if there are any, and what the user has told you in this
conversation. Then go through the steps below **in order, one at a time**.
For each step write:

- **the answer**, in the field's shape (ids from the catalog),
- **why**: the evidence, with where it came from ("README: 'for teachers who…'",
  "the app's UI copy is informal", "you said earlier…"),
- **how sure you are**: *from the project*, *inferred*, or *a guess*.

Honesty rules:

- **Never invent facts.** If the project doesn't say who it's for or who the
  competitors are, write that it doesn't, and ask, or leave the field empty.
  A brief built on made-up facts produces a generic brand.
- **Be specific.** "Modern and clean" fits every product and so says nothing.
  Tie every pick to something true about this product or its audience.
- **Say what you'd push back on.** If the name is hard to read as a logo, or
  the product's tone and the user's wishes pull apart, say so.
- **Taste is the user's.** For the visual steps, propose 1–3 picks with the
  reason for each, and mark them as proposals. The user's word wins; put their
  own remarks in the step's `note`, verbatim.

**First, ask whether the logo is ready.** Look for one in the project
(`logo.svg`, `public/`, `assets/`, `brand/`, the favicon, the README's header
image) and ask the user in so many words: *"Your logo: is it ready, or shall
we create one?"* Name what you found, and never assume a file you found is the
official logo.

- **Ready:** use the file they confirm. SVG is best (it is kept as drawn,
  flattened to outlines); a PNG is traced locally, so use one at least 1000 px
  wide. Write its path, relative to `brand.json`, in `existingLogo.file`, and
  set `existingLogo.spellsName` to whether the logo writes the brand's name
  (then the name isn't set again beside it). The kit is built on this logo in
  its own colors: no logo candidates, no logo approval, and Round 3 skips
  **Logo type**. If `palette` is left empty, the palette is taken from the
  logo's colors (`init` prints it); propose keeping it.
  If the SVG has live text or strokes, `init` warns: ask the user for an
  outlined export, or accept the traced version.
- **Not ready:** go on as below; logo candidates are generated.

Present the brief in three rounds and wait for the user after each one:

**Round 1, the idea** (facts; mostly from the project)

1. **Name** (required). The product's name as it is written.
2. **Idea:** what it does and why it exists, in 2–4 sentences.
3. **Product type** (`productType`, from `productTypes`).
4. **Audience:** who it's for, as concretely as the project allows.
5. **Competitors** or brands the user admires; empty if unknown.

**Round 2, personality** (inferred; say from what)

6. Five 0–100 axes (`AXES` in the catalog, e.g. "Ciddi mi duruyor, oyuncu
   mu?"). Use ≈20 / 50 / 80 and give each a one-line reason drawn from the
   product, its audience and how it talks today.

**Round 3, the visual language** (proposals; the user decides)

7. **Style worlds** (`styleUniverse.ids`, 1–3): the biggest taste signal.
8. **Palette** (`palettes`): prefer ones whose mood matches the style picks.
   Write both `palette.pickId` and the full `palette.colors` from the catalog.
   With an existing logo, the default is the logo's own colors: leave
   `palette` empty and `init` fills it (`pickId: "from-logo"`).
9. **Typography** (`typePairs`): `typography.pickId`, `display`, `body`.
10. **Logo type** (`logoType.ids`, up to 3). Each type gets 2–3 candidates
    (3–6 total). Skip it when there is an existing logo.
11. **Mascot** (`mascot.ids`, one id, or `ms-none`). Only if a character
    suits the product; a mascot adds 2 candidates and a second approval.
12. **App icon style** (`appIcon.ids`).
13. **Applications:** start from `defaultApplications[productType]` and keep
    what the product will really use. Physical items (business card,
    letterhead, posters, flyer, tee, tote, mug and other merch, signage,
    packaging) get print files and a photographed mockup; `showcase-3d` is a
    bento board of the identity plus one 3D render. Digital items
    (`group: "Dijital"`: favicon, app icon set, OG image, email signature, social post and
    story templates, slide deck, UI kit) are drawn locally by code from the
    logo, palette and fonts, for free; keep the ones the product will use.
    Every physical item can hold several **designs** (`products`, by
    application id, up to 6 each): don't put the bare logo on everything.
    `init` gives a new kit a mix of plain and patterned apparel, merch and
    packaging; propose better ones when you have a reason. A design is
    `{ "pattern": "arcs", "tone": "bold"|"soft", "bare": true, "density": 1,
    "color": "#891635", "mark": "logo"|"symbol"|"mascot", "mono": false,
    "scale": 1, "x": 0, "y": 0 }`, every field optional: `pattern` is an id
    from the catalog's `patterns` (drawn from the brand's own mark and
    colors), `bare` leaves the logo off the pattern, `color` is the product's
    own color (keep to the palette), `x`/`y` shift the mark (±0.5).
    One logo per side: a logo on a pattern is big and in the middle, and the
    pattern around it has none (patterns made of the logo itself go with
    `bare`; bags always get the one big mark).
    Each design is one more mockup to pay for: say how many there are.
14. **Contact** (`contact`), only if the business card, letterhead or posters
    are in: it is printed on them and never sent to the image models. Every
    field is optional; don't make any up.

Then write the file and create the kit:

```json
{
  "version": 1,
  "name": "Pati Kahve",
  "idea": "Neighbourhood coffee bar that welcomes cats",
  "productType": "food-beverage",
  "audience": "25–35, city coffee lovers",
  "competitors": "",
  "axes": { "restrainedExpressive": 60, "geometricOrganic": 70, "familiarExperimental": 40, "seriousPlayful": 80, "luxuryAccessible": 70 },
  "styleUniverse": { "ids": ["su-playful-mascot"], "note": "" },
  "palette": { "pickId": "pal-playroom", "colors": [ { "name": "Cream", "hex": "#FFF7E8", "role": "background" } ] },
  "typography": { "pickId": "tp-nunito-nunitosans", "display": { "family": "Nunito", "source": "google:Nunito", "weight": 900 }, "body": { "family": "Nunito Sans", "source": "google:Nunito Sans", "weight": 400 } },
  "logoType": { "ids": ["lt-symbol", "lt-mascot"], "note": "" },
  "mascot": { "ids": ["ms-animal"], "note": "a cat" },
  "appIcon": { "ids": ["ai-flat"], "note": "" },
  "applications": ["business-card", "apron", "coffee-cup", "showcase-3d"],
  "contact": { "person": "", "role": "", "email": "merhaba@patikahve.com", "phone": "", "web": "patikahve.com", "address": "" },
  "approvals": {}
}
```

(`palette.colors` is shortened here; copy the full list from the catalog.
With an existing logo: `"existingLogo": { "file": "../public/logo.svg", "spellsName": true }`,
`"logoType": { "ids": [] }`, and `palette` may be `{ "colors": [] }`.)
Save it as `brand/brand.json` and run `$BA init brand/brand.json --kits brand`.

## 2. Candidates

With an existing logo there are no logo candidates: if there is no mascot,
skip to **4. Kit**; with a mascot, only its candidates are made here.

1. `$BA run brand/<slug> --dry-run`. Report: "N logo candidates + M mascot candidates, ~X credits."
2. On a yes: `$BA run brand/<slug>`. It waits for every job and prints where files landed (`logo/logo-N.svg`, `mascot/mascot-N.png`).
3. Look at every image yourself and describe each candidate in one line, honestly:
   what works, what doesn't, which fits the brief best and why. Point the user
   to the files (or the kit page) to see them side by side.

If they like none: ask what's off, put that in the relevant `note` in
`brand/<slug>/brand.json`, and dry-run again: changed notes change the prompts, so
only those candidates are regenerated. To redo a single one:
`$BA run brand/<slug> --only logo-2 --force` (after a dry run and a yes).

## 3. Approve

`$BA approve brand/<slug> logo-N` (and `mascot-N` if there is a mascot),
with the ids the user chose. Approving writes a palette-exact set:
`logo/approved/` (`logo.svg`, `logo-transparent.svg`, `logo-mono.svg`,
`logo-reverse.svg`) and the same four in `mascot/approved/`. PNG candidates
are traced to SVG first, locally and without credits.

An approval only holds while its candidate is unchanged. If the brief changes
in a way that regenerates the approved candidate, the approval is dropped and
`status` asks for it again. Tell the user when that happens.

## 4. Kit

1. `$BA run brand/<slug> --dry-run`: now it prices the app icon and one mockup per product design.
2. On a yes, `$BA run brand/<slug>`. The run also renders the print files
   (`print/*.pdf` and `*.svg`) for every selected physical application, at
   assumed standard sizes: tell the user to check signage, vehicle, bottle,
   cup and box sizes with their printer. That part is local and
   free; `$BA print brand/<slug>` redoes it on its own, together with the
   digital files (`digital/<app>/`: favicon.ico + PNGs + manifest, iOS and
   Android icon sizes, OG image, social templates, `sunum.pdf`, `tokens.css`
   and `tokens.json`). The mockups of
   those items are generated from these print files (their page PNGs are the
   image references), so they show the real design; a mockup only reruns
   when its artwork changed.
   To change one product, edit its entry in `products` (or let the user do it
   on the kit page: *Düzenle*), run `print`, look at the pages, then
   `run --only mockup-hoodie-2` after a dry run and a yes. The second design
   of `hoodie` is `hoodie-2`, and so on.
3. The run also writes the brand book (`brandbook/brandbook.pdf`) from what
   the kit holds; `$BA brandbook brand/<slug>` redoes it.
   `$BA export brand/<slug> --out brand/<slug>-kit.zip` packs the finished
   kit, brand book included.
4. Finish with a short report: the kit folder and zip, the approved logo set,
   the icon, mockups, print and digital files, total credits spent, and anything that
   failed (with the command to retry it). If the business card or letterhead
   is in the kit and `contact` is empty, say so; empty fields are left out.

## When things go wrong

- `status` shows `~` next to a job: its inputs changed; the next run redoes it.
- A failed job only skips the jobs that depend on it; rerun to retry. Jobs
  that were already submitted are picked up, not paid for twice.
- To try the flow without credits, use a separate folder:
  `$BA init brand/brand.json --kits brand-demo` then `$BA run brand-demo/<slug> --demo`.
