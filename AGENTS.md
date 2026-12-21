# Brand Anything: agent guide

Read this before working in the repository, whether you are building a
brand kit for the user or changing the code.

## Making a brand kit for the user

Follow [`skills/brand-anything/SKILL.md`](skills/brand-anything/SKILL.md). In short:
answer the brief yourself from what you know about the project, honestly and
step by step, and let the user correct it; first ask whether their logo is
ready (then the kit is built on it: `existingLogo`, `--logo`) or should be
created; write `brand.json` with ids from
`catalog`, then `init`, `run --dry-run`, get a yes, `run`, let the user pick
candidates, `approve`, and run again for the kit. Never spend credits or
approve candidates without the user's explicit say-so.

`.claude/skills/brand-anything/SKILL.md` is a copy of the skill for Claude
Code; keep the two identical (a test checks).

## Working on the code

```
apps/web/            Next.js 16 studio. Read apps/web/AGENTS.md: this Next.js has breaking changes.
  src/lib/kits.ts    server side: kit folder, localhost guard, background runs
  src/app/api/kits/  REST: POST /api/kits, GET /api/kits/:slug, POST …/estimate | run | approve, GET …/files/*
  src/components/    wizard (one question per step, see core steps.ts), generate (candidates → approval → kit)
packages/core/       brand.json schema, question graph, catalogs, planJobs (candidates + kit phases)
packages/providers/  Provider interface, Higgsfield CLI adapter, demo provider, runner, kit service, CLI (bin.ts)
packages/renderers/  print templates (mm, bleed), digital templates (px), brand book, SVG normalizer, text outlining, rasterizer, SVG/PDF/ICO/zip writers
packages/vectorize/  PNG tracing, palette snapping, logo colors, logo/mascot variants (no dependencies)
skills/              agent skill
kits/                generated kits (git-ignored); kits-demo/ for the demo provider
```

Commands (repository root):

```bash
pnpm dev            # studio at :3000, real Higgsfield generation
pnpm dev:demo       # studio with the demo provider (no credits), kits in kits-demo/
pnpm test           # all packages (node:test via tsx)
pnpm typecheck
pnpm lint
pnpm ba <command>   # the CLI
```

Ground rules:

- `planJobs` is the single orchestration contract: the studio, the CLI and
  agents all run its output. New generation steps go there, with tests.
- Prompts are English and built from each card's `prompt` field; UI copy
  (`title`, `blurb`, `name`) is Turkish and must not leak into prompts (a test checks).
- Never spend real credits in tests. Use the fake providers in tests, or `--demo`.
- Model capabilities in `packages/providers/src/higgsfield.ts` mirror
  `higgsfield model get <model>`; update them from the CLI, not from memory.
