/**
 * Upload Amiga assets to R2 bucket sebday-amiga.
 * Requires: wrangler logged in, assets in public/amiga/
 *
 * Env: WRANGLER (path to wrangler binary), AMIGA_BUCKET (default sebday-amiga)
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BUCKET = process.env.AMIGA_BUCKET ?? "sebday-amiga";
const WRANGLER =
  process.env.WRANGLER ??
  (existsSync(join(ROOT, "node_modules", ".bin", "wrangler"))
    ? join(ROOT, "node_modules", ".bin", "wrangler")
    : "/home/seb/projects/holland-emdash/node_modules/.bin/wrangler");

const UPLOADS = [
  {
    key: "disk/boot.json",
    file: join(ROOT, "public/amiga/disk/boot.json"),
    contentType: "application/json",
  },
  {
    key: "roms/kick31.rom",
    file: join(ROOT, "public/amiga/roms/kick31.rom"),
    contentType: "application/octet-stream",
  },
  {
    key: "disk/classicwb.hdf",
    file: join(ROOT, "public/amiga/disk/classicwb.hdf"),
    contentType: "application/octet-stream",
  },
];

function run(args) {
  const r = spawnSync(WRANGLER, args, { encoding: "utf8", stdio: "inherit" });
  if (r.status !== 0) {
    throw new Error(`wrangler ${args.join(" ")} failed`);
  }
}

for (const { key, file, contentType } of UPLOADS) {
  if (!existsSync(file)) {
    throw new Error(`Missing ${file} — run npm run amiga:install && npm run amiga:games`);
  }
  console.log(`upload-amiga-r2: ${key}`);
  run([
    "r2",
    "object",
    "put",
    `${BUCKET}/${key}`,
    "--file",
    file,
    "--content-type",
    contentType,
    "--remote",
  ]);
}

console.log("upload-amiga-r2: done");
