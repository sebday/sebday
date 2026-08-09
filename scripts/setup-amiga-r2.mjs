/**
 * Configure R2 bucket public domain, CORS, and upload assets.
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BUCKET = process.env.AMIGA_BUCKET ?? "sebday-amiga";
const ZONE_ID = process.env.CF_ZONE_ID ?? "3edac4c53310f89ce92bf6083eb83a9d";
const DOMAIN = process.env.AMIGA_R2_DOMAIN ?? "amiga-assets.sebday.dev";
const WRANGLER =
  process.env.WRANGLER ??
  (existsSync(join(ROOT, "node_modules", ".bin", "wrangler"))
    ? join(ROOT, "node_modules", ".bin", "wrangler")
    : "/home/seb/projects/holland-emdash/node_modules/.bin/wrangler");

function run(args, opts = {}) {
  const r = spawnSync(WRANGLER, args, {
    encoding: "utf8",
    stdio: opts.silent ? "pipe" : "inherit",
  });
  if (r.status !== 0 && !opts.allowFail) {
    throw new Error(`wrangler ${args.join(" ")} failed: ${r.stderr || r.status}`);
  }
  return r;
}

// Upload assets
spawnSync("node", [join(ROOT, "scripts/upload-amiga-r2.mjs")], {
  stdio: "inherit",
  env: { ...process.env, WRANGLER },
});

// CORS
run([
  "r2",
  "bucket",
  "cors",
  "set",
  BUCKET,
  "--file",
  join(ROOT, "r2-cors.json"),
]);

// Custom domain (skip if already connected)
const domainList = run(
  ["r2", "bucket", "domain", "list", BUCKET],
  { silent: true },
);
if (!domainList.stdout?.includes(DOMAIN)) {
  console.log(`setup-amiga-r2: connecting ${DOMAIN}…`);
  run([
    "r2",
    "bucket",
    "domain",
    "add",
    BUCKET,
    "--domain",
    DOMAIN,
    "--zone-id",
    ZONE_ID,
    "-y",
  ]);
} else {
  console.log(`setup-amiga-r2: ${DOMAIN} already connected`);
}

console.log(`setup-amiga-r2: assets at https://${DOMAIN}/`);
