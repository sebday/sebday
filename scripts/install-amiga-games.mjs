/**
 * Install Amiga game ADFs from zip archives onto classicwb.hdf (Games/*).
 *
 * Env: AMIGA_GAMES_DIR, AMIGA_HDF, AMIGA_VENV, AMIGA_KEEP_VENV=1
 */
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readdir, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const GAMES_DIR =
  process.env.AMIGA_GAMES_DIR ??
  join(process.env.HOME, "downloads", "Amiga - Games");
const HDF_PATH =
  process.env.AMIGA_HDF ??
  join(ROOT, "public", "amiga", "disk", "classicwb.hdf");
const VENV = process.env.AMIGA_VENV ?? join(tmpdir(), "amiga-venv-games");
const XDF = join(VENV, "bin", "xdftool");

/** @type {{ folder: string; prefix: string; zips: string[] }[]} */
const GAMES = [
  {
    folder: "Settlers",
    prefix: "settlers",
    zips: [
      "Settlers, The (1993)(Blue Byte)[cr FLT](Disk 1 of 3)(Intro).zip",
      "Settlers, The (1993)(Blue Byte)[cr FLT](Disk 2 of 3).zip",
      "Settlers, The (1993)(Blue Byte)[cr FLT](Disk 3 of 3)(Boot).zip",
    ],
  },
  { folder: "JamesPond", prefix: "jpond", zips: ["James Pond.zip"] },
  { folder: "JamesPond2", prefix: "jpond2", zips: ["James Pond 2.zip"] },
  { folder: "JamesPond3", prefix: "jpond3", zips: ["James Pond 3.zip"] },
  { folder: "Lemmings", prefix: "lemm", zips: ["Lemmings.zip"] },
  { folder: "Lemmings2", prefix: "lemm2", zips: ["Lemmings 2 - The Tribes.zip"] },
  { folder: "Lemmings3", prefix: "lemm3", zips: ["Lemmings 3 AGA.zip"] },
  {
    folder: "MonkeyIsland2",
    prefix: "mi2",
    zips: ["Secret Of Monkey Island 2.zip"],
  },
  { folder: "Skidmarks", prefix: "skid", zips: ["Skidmarks.zip"] },
  { folder: "StreetFighter2", prefix: "sf2", zips: ["Street Fighter 2.zip"] },
  {
    folder: "Syndicate",
    prefix: "synd",
    zips: [
      "Syndicate (1993)(Electronic Arts)(M3)[h FLT](Disk 1 of 4).zip",
      "Syndicate (1993)(Electronic Arts)(M3)[h FLT](Disk 2 of 4).zip",
      "Syndicate (1993)(Electronic Arts)(M3)[h FLT](Disk 3 of 4).zip",
      "Syndicate (1993)(Electronic Arts)(M3)[h FLT](Disk 4 of 4).zip",
    ],
  },
];

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf8", ...opts });
  if (r.status !== 0) {
    throw new Error(
      `${cmd} ${args.join(" ")} failed: ${r.stderr || r.stdout || r.status}`,
    );
  }
  return r.stdout;
}

async function ensureAmitools() {
  if (!existsSync(XDF)) {
    console.log("install-amiga-games: creating venv + amitools…");
    run("python3", ["-m", "venv", VENV]);
    run(join(VENV, "bin", "pip"), ["install", "amitools"]);
  }
}

async function unzipAll(zips, dest) {
  await mkdir(dest, { recursive: true });
  for (const zip of zips) {
    const path = join(GAMES_DIR, zip);
    if (!existsSync(path)) {
      throw new Error(`Game zip not found: ${path}`);
    }
    run("unzip", ["-o", "-q", path, "-d", dest]);
  }
}

/** Unzip each archive into dest with sequential names (settlers1.adf, …). */
async function unzipSequential(zips, dest, prefix) {
  await mkdir(dest, { recursive: true });
  for (let i = 0; i < zips.length; i++) {
    const path = join(GAMES_DIR, zips[i]);
    if (!existsSync(path)) {
      throw new Error(`Game zip not found: ${path}`);
    }
    const stage = join(dest, `_stage${i}`);
    await mkdir(stage, { recursive: true });
    run("unzip", ["-o", "-q", path, "-d", stage]);
    const staged = await readdir(stage);
    const adf = staged.find(f => !f.endsWith(".txt"));
    if (!adf) throw new Error(`No ADF in ${zips[i]}`);
    await rename(
      join(stage, adf),
      join(dest, `${prefix}${String(i + 1).padStart(2, "0")}.adf`),
    );
    await rm(stage, { recursive: true, force: true });
  }
}

async function sanitizeUnpackDir(dir, prefix) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = entries
    .filter(e => e.isFile())
    .map(e => e.name)
    .filter(
      name =>
        !name.endsWith(".txt") &&
        !name.endsWith(".nfo") &&
        !name.endsWith(".diz"),
    )
    .sort((a, b) => {
      const diskNum = (name) => {
        const m = name.match(/_(\d+)/);
        if (m) return Number.parseInt(m[1], 10);
        const m2 = name.match(/(\d+)/);
        return m2 ? Number.parseInt(m2[1], 10) : 0;
      };
      return diskNum(a) - diskNum(b);
    });

  for (let i = 0; i < files.length; i++) {
    const oldPath = join(dir, files[i]);
    const newName =
      files.length === 1
        ? `${prefix}.adf`
        : `${prefix}${String(i + 1).padStart(2, "0")}.adf`;
    await rename(oldPath, join(dir, newName));
  }
}

async function installGameFolder(
  hdf,
  folder,
  unpackDir,
  filePrefix,
  opts = {},
) {
  if (!opts.skipSanitize) {
    await sanitizeUnpackDir(unpackDir, filePrefix);
  }
  const amiPath = `Games/${folder}`;
  run(XDF, [hdf, "delete", amiPath, "all"], { stdio: "pipe" });
  run(XDF, [hdf, "makedir", amiPath], { stdio: "pipe" });
  run(XDF, [hdf, "write", unpackDir, amiPath, "add"]);
  const files = await readdir(unpackDir);
  console.log(
    `install-amiga-games: ${folder} → ${amiPath} (${files.join(", ")})`,
  );
}

async function main() {
  if (!existsSync(HDF_PATH)) {
    throw new Error(`HDF not found: ${HDF_PATH} — run npm run amiga:install first`);
  }
  if (!existsSync(GAMES_DIR)) {
    throw new Error(`Games dir not found: ${GAMES_DIR}`);
  }

  await ensureAmitools();

  const work = await mkdtemp(join(tmpdir(), "amiga-games-"));
  const hdfWork = join(work, "classicwb.hdf");

  try {
    await copyFile(HDF_PATH, hdfWork);

    for (const game of GAMES) {
      const unpackDir = join(work, game.folder);
      if (game.zips.length > 1) {
        await unzipSequential(game.zips, unpackDir, game.prefix);
        await installGameFolder(hdfWork, game.folder, unpackDir, game.prefix, {
          skipSanitize: true,
        });
      } else {
        await unzipAll(game.zips, unpackDir);
        await installGameFolder(hdfWork, game.folder, unpackDir, game.prefix);
      }
    }

    await copyFile(hdfWork, HDF_PATH);
    console.log("install-amiga-games: updated", HDF_PATH);

    run("node", [join(ROOT, "scripts", "prepare-amiga-assets.mjs")], {
      cwd: ROOT,
    });
  } finally {
    await rm(work, { recursive: true, force: true });
    if (process.env.AMIGA_KEEP_VENV !== "1") {
      await rm(VENV, { recursive: true, force: true });
    }
  }
}

await main();
