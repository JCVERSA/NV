#!/usr/bin/env node
/**
 * nv-bot standalone build script
 * Builds the nv supervisor, bot, and emoji CLI using esbuild
 */

import { build } from "esbuild";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { existsSync, mkdirSync } from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const distDir = resolve(__dirname, "dist");

if (!existsSync(distDir)) {
  mkdirSync(distDir, { recursive: true });
}

const isWatch = process.argv.includes("--watch");

const commonOptions = {
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  sourcemap: true,
  target: "node20",
};

async function buildAll() {
  console.log("[build] nv superviseur (esbuild) : dist/nv.cjs…");
  await build({
    ...commonOptions,
    entryPoints: [resolve(__dirname, "src/supervisor.ts")],
    outfile: resolve(distDir, "nv.cjs"),
  });

  console.log("[build] nv bot (esbuild) : dist/nv-bot.cjs…");
  await build({
    ...commonOptions,
    entryPoints: [resolve(__dirname, "src/bot.ts")],
    outfile: resolve(distDir, "nv-bot.cjs"),
  });

  console.log("[build] nv emojis (esbuild) : dist/nv-emoji.cjs…");
  await build({
    ...commonOptions,
    entryPoints: [resolve(__dirname, "src/emoji-deploy-cli.ts")],
    outfile: resolve(distDir, "nv-emoji.cjs"),
  });

  console.log("[build] ✔ terminé.");
}

if (isWatch) {
  console.log("[build] Watch mode enabled...");
  // For watch mode, use outdir without outfile
  const ctx = await build({
    ...commonOptions,
    entryPoints: [
      resolve(__dirname, "src/supervisor.ts"),
      resolve(__dirname, "src/bot.ts"),
      resolve(__dirname, "src/emoji-deploy-cli.ts"),
    ],
    outdir: distDir,
  });
  await ctx.watch();
  console.log("[build] Watching for changes...");
} else {
  await buildAll();
}