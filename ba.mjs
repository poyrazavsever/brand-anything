#!/usr/bin/env node
/**
 * The Brand Anything CLI, callable from any folder:
 *
 *   node /path/to/brand-anything/ba.mjs init brand.json --kits brand
 *
 * Paths are resolved from the folder you run it in, so an agent working in a
 * new project keeps the brief and the kit inside that project. Same commands
 * as `pnpm ba` (which only works from this repository).
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const providers = fileURLToPath(new URL("./packages/providers/", import.meta.url));
const tsx = createRequire(providers + "package.json").resolve("tsx/cli");
const r = spawnSync(process.execPath, [tsx, providers + "src/bin.ts", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, BA_CWD: process.cwd() },
});
process.exit(r.status ?? 1);
