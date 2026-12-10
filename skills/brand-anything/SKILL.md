---
name: brand-anything
description: Build a complete brand kit (logo candidates, approved logo set, mascot, app icon, mockups) from a short conversation, using the Brand Anything CLI and the user's Higgsfield account. Use when the user wants a brand identity, logo, brand kit or branded mockups for a product, app, business or event, or wants to continue a kit started in the Brand Anything studio.
---

# Brand Anything

You run the same one-question-at-a-time flow as the web studio, in conversation. Your job is
to pin down the user's taste with good questions and concrete options, write
a `brand.json`, then drive generation: **candidates → user approves → kit**.

Everything goes through one CLI, run from the repository root:

```bash
pnpm ba catalog [--json]          # every valid option id (never invent ids)
pnpm ba init <brand.json>         # create kits/<slug>/ from a spec
pnpm ba status <kit> [--json]     # what exists, what waits for approval
pnpm ba run <kit> --dry-run       # credit estimate; creates no jobs
pnpm ba run <kit>                 # generate what the plan holds now
pnpm ba approve <kit> <logo-N|mascot-N>
pnpm ba print <kit>               # print-ready PDF/SVG; local, spends nothing
pnpm ba brandbook <kit>           # the brand book PDF; local, spends nothing
pnpm ba landing <kit>             # landing/index.html if "landing-page" is selected; local
pnpm ba export <kit>              # the finished kit as one zip
```

`<kit>` is a folder like `kits/pati-kahve`. The studio and the CLI share it:
the user can open the same kit in the browser at
`http://localhost:3000/studio?kit=<slug>` (after `pnpm dev`).

## Rules

- **Never spend credits without a yes.** Before every real `run`, do a
  `--dry-run`, tell the user the credit total and what it buys, and wait for
  an explicit go-ahead in chat. One yes covers one run.
- **Approvals are the user's.** Never run `approve` on your own judgment. Show
  the candidates, give your read if asked, and approve only the one they pick.
- **Use ids from `pnpm ba catalog`.** Run it once at the start. Don't guess ids.
- **No credentials.** The Higgsfield CLI holds the login. If a command fails
  with an auth error, ask the user to run `higgsfield auth login` themselves.
  If the user prefers fal or Replicate, pass `--provider fal` or
  `--provider replicate` to `run`; the key (`FAL_KEY`, `REPLICATE_API_TOKEN`)
  must already be in their environment. Never ask for it or write it anywhere.
  Their estimates are approximate USD list prices: say so before the yes.
- Talk in the user's language. Prompts sent to models are built in English by
  the code; you don't write them.

## 1. Gather the brief

Ask **one question per message**, in the same order as the studio
(`STEPS` in `packages/core/src/steps.ts`). For choice questions offer 3–6
concrete options from the catalog, each with a one-line description, and
accept "neither / mix of these / here's a link" plus a free note. Optional
questions (audience, competitors) can be skipped.

1. **Idea**, one question each: name (required), what it does and why it exists, product type (`productType`), who it's for, competitors or brands they like.
2. **Personality:** five 0–100 axes, one either/or question each, worded like `AXES[].question` ("Ciddi mi duruyor, oyuncu mu?"). Map the answers to ≈20 / 50 / 80.
3. **Style worlds** (`styleUniverse.ids`, multi): the biggest taste signal. Push for 1–3 picks.
4. **Palette:** choose from `palettes`, preferring ones whose mood matches the style picks. Write both `palette.pickId` and the full `palette.colors` array from the catalog.
5. **Typography:** same with `typePairs`: `typography.pickId`, `display`, `body`.
6. **Logo type** (`logoType.ids`, up to 3). Each type gets 2–3 candidates (3–6 total).
7. **Mascot** (`mascot.ids`, one id, or `ms-none`). A mascot adds 2 candidates and a second approval.
8. **App icon style** (`appIcon.ids`) and **UI style** (`uiStyle.ids`).
9. **Applications:** start from `defaultApplications[productType]` and adjust. Digital items are rendered by code; physical ones become mockups. `showcase-3d` (on by default) is a bento board of the whole identity, drawn locally, plus one 3D render made from it: one more image credit-wise.

Every pick field also has a `note` for the user's own words ("softer corners",
"like this but warmer"); put their remarks there, verbatim.

Write the file (e.g. `brand.json` in the repo root, or a scratch path) with
this shape, then validate and create the kit with `pnpm ba init brand.json`:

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
  "mascot": { "ids": ["ms-cat"], "note": "" },
  "appIcon": { "ids": ["ai-flat"], "note": "" },
  "uiStyle": { "ids": ["ui-minimal"], "note": "" },
  "applications": ["business-card", "apron", "coffee-cup", "favicon"],
  "contact": { "person": "Deniz Yılmaz", "role": "Kurucu", "email": "deniz@patikahve.com", "phone": "", "web": "patikahve.com", "address": "" },
  "approvals": {}
}
```

(`palette.colors` is shortened here; copy the full list from the catalog.
`contact` is printed on the business card, letterhead and posters only, never
sent to the image models. Ask for it when one of those is in the kit; every
field is optional.)

Before generating, play the brief back in 4–5 lines and let them correct it.

## 2. Candidates

1. `pnpm ba run kits/<slug> --dry-run`. Report: "N logo candidates + M mascot candidates, ~X credits."
2. On a yes: `pnpm ba run kits/<slug>`. It waits for every job and prints where files landed (`logo/logo-N.svg`, `mascot/mascot-N.png`).
3. Show the results: look at the images yourself and describe each candidate in one line, and point the user to the files or to the studio URL to see them side by side.

If they like none: ask what's off, put that in the relevant `note` in
`kits/<slug>/brand.json`, and dry-run again: changed notes change the prompts, so
only those candidates are regenerated. To redo a single one:
`pnpm ba run kits/<slug> --only logo-2 --force` (after a dry run and a yes).

## 3. Approve

`pnpm ba approve kits/<slug> logo-N` (and `mascot-N` if there is a mascot),
with the ids the user chose. Approving writes a palette-exact set:
`logo/approved/` (`logo.svg`, `logo-transparent.svg`, `logo-mono.svg`,
`logo-reverse.svg`) and the same four in `mascot/approved/`. PNG candidates
are traced to SVG first, locally and without credits.

An approval only holds while its candidate is unchanged. If the brief changes
in a way that regenerates the approved candidate, the approval is dropped and
`status` asks for it again. Tell the user when that happens.

## 4. Kit

1. `pnpm ba run kits/<slug> --dry-run`: now it prices the app icon and one mockup per physical application.
2. On a yes, `pnpm ba run kits/<slug>`. The run also renders the print files
   (`print/*.pdf` and `*.svg`) for the business card, letterhead, posters,
   flyer, tee, tote and mug when those are selected. That part is local and
   free; `pnpm ba print kits/<slug>` redoes it on its own. The mockups of
   those items are generated from these print files (their page PNGs are the
   image references), so they show the real design; a mockup only reruns
   when its artwork changed.
3. The run also writes the brand book (`brandbook/brandbook.pdf`) from what
   the kit holds; `pnpm ba brandbook kits/<slug>` redoes it. When the
   `landing-page` application is selected it also writes `landing/index.html`
   (one file plus `landing/assets/`, ready for any static host);
   `pnpm ba landing kits/<slug>` redoes it. `pnpm ba export kits/<slug>`
   packs the finished kit, brand book and landing page included, into `<slug>-kit.zip`.
4. Finish with a short report: the kit folder and zip, the approved logo set,
   the icon, mockups and print files, total credits spent, and anything that
   failed (with the command to retry it). If the business card or letterhead
   is in the kit and `contact` is empty, say so; empty fields are left out.

## When things go wrong

- `status` shows `~` next to a job: its inputs changed; the next run redoes it.
- A failed job only skips the jobs that depend on it; rerun to retry. Jobs
  that were already submitted are picked up, not paid for twice.
- To try the flow without credits, use a separate folder:
  `pnpm ba init brand.json --kits kits-demo` then `pnpm ba run kits-demo/<slug> --demo`.
