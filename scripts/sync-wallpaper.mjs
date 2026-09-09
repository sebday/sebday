#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outImage = join(root, "public", "wallpaper.webp");
const outMeta = join(root, "src", "data", "wallpaper.json");
const linkPath = join(homedir(), ".local/state/omarchy/current/background");

function run(cmd, args) {
  try {
    return execFileSync(cmd, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

const src = run("readlink", ["-f", linkPath]);
if (!src) {
  process.stderr.write("no omarchy background symlink\n");
  process.exit(1);
}

const ext = extname(src).toLowerCase();
if (![".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"].includes(ext)) {
  process.stderr.write(`unsupported wallpaper type: ${ext || "unknown"}\n`);
  process.exit(1);
}

const pretty = run("omarchy", ["theme", "bg", "current"]) || "Wallpaper";

await sharp(src)
  .rotate()
  .resize({ width: 1920, withoutEnlargement: true })
  .webp({ quality: 78 })
  .toFile(outImage);

mkdirSync(dirname(outMeta), { recursive: true });
writeFileSync(
  outMeta,
  `${JSON.stringify(
    {
      src: "/wallpaper.webp",
      name: pretty,
      capturedAt: new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/London",
      }).format(new Date()),
    },
    null,
    2
  )}\n`
);

process.stdout.write(`wrote ${outImage} (${pretty})\n`);
