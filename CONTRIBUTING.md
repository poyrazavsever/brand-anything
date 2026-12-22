# Contributing

Ideas, product templates, patterns and references are all welcome. For anything larger than a fix, open an issue first.

```bash
pnpm install
pnpm dev:demo     # the studio with placeholder images: no account, no credits
pnpm typecheck && pnpm lint && pnpm test
```

- Read [`AGENTS.md`](AGENTS.md): it has the code map and the ground rules, for people and coding agents alike.
- Tests never spend credits: use the fake providers or `--demo`.
- Product mockups come from the provider; code only draws the flat design.
- Reference images must be your own work or permissively licensed. Never add images from Dribbble, Behance and the like.
- Interface text is Turkish, prompts and docs are English.
