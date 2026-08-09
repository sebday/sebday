/**
 * One-time ClassicWB LITE + Degalaga install into classicwb.hdf.
 * Uses amitools (venv) — ClassicWB LITE ships a pre-installed System.hdf.
 *
 * Env overrides: AMIGA_KICKSTART, AMIGA_DEGALAGA, AMIGA_VENV
 */
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const AMIGA_PUBLIC = join(ROOT, "public", "amiga");
const CLASSICWB_LITE_URL =
  "http://download.abime.net/classicwb/ClassicWB_LITE_v28.zip";

const SOURCES = {
  kickstart:
    process.env.AMIGA_KICKSTART ??
    join(process.env.HOME, "downloads/ksroms/kick31.rom"),
  degalaga:
    process.env.AMIGA_DEGALAGA ??
    join(
      process.env.HOME,
      "downloads/Amiga/Games/degalaga/Degalaga.adf",
    ),
};

const VENV = process.env.AMIGA_VENV ?? join(tmpdir(), "amiga-venv-install");
const XDF = join(VENV, "bin", "xdftool");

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
    console.log("install-classicwb: creating venv + amitools…");
    run("python3", ["-m", "venv", VENV]);
    run(join(VENV, "bin", "pip"), ["install", "amitools"]);
  }
}

async function downloadLite(destZip) {
  console.log("install-classicwb: downloading ClassicWB LITE…");
  const res = await fetch(CLASSICWB_LITE_URL);
  if (!res.ok) throw new Error(`ClassicWB download failed: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(destZip, buf);
}

async function unzip(zip, dest) {
  run("unzip", ["-q", zip, "-d", dest]);
}

async function main() {
  if (!existsSync(SOURCES.kickstart)) {
    throw new Error(`Kickstart not found: ${SOURCES.kickstart}`);
  }
  if (!existsSync(SOURCES.degalaga)) {
    throw new Error(`Degalaga ADF not found: ${SOURCES.degalaga}`);
  }

  await ensureAmitools();

  const work = await mkdtemp(join(tmpdir(), "classicwb-install-"));
  const liteZip = join(work, "ClassicWB_LITE_v28.zip");
  const liteDir = join(work, "lite");
  const degUnpack = join(work, "degalaga-unpack");
  const hdfWork = join(work, "classicwb.hdf");

  try {
    await downloadLite(liteZip);
    await mkdir(liteDir, { recursive: true });
    await unzip(liteZip, liteDir);

    const systemHdf = join(
      liteDir,
      "ClassicWB_LITE_v28",
      "System.hdf",
    );
    if (!existsSync(systemHdf)) {
      throw new Error(`System.hdf not found in ClassicWB LITE package`);
    }

    await copyFile(systemHdf, hdfWork);

    await mkdir(degUnpack, { recursive: true });
    run(XDF, [SOURCES.degalaga, "unpack", degUnpack]);

    const degDirs = await import("node:fs/promises").then(({ readdir }) =>
      readdir(degUnpack, { withFileTypes: true }),
    );
    const degRoot = degDirs.find(
      d => d.isDirectory() && !d.name.endsWith(".xdfmeta"),
    );
    if (!degRoot) throw new Error("Degalaga unpack failed");

    const degPath = join(degUnpack, degRoot.name);
    run(XDF, [hdfWork, "makedir", "Games/Degalaga"], { stdio: "pipe" });
    run(XDF, [hdfWork, "write", degPath, "Games/Degalaga", "add"]);

    await mkdir(join(AMIGA_PUBLIC, "roms"), { recursive: true });
    await mkdir(join(AMIGA_PUBLIC, "disk"), { recursive: true });
    await copyFile(SOURCES.kickstart, join(AMIGA_PUBLIC, "roms", "kick31.rom"));
    await copyFile(
      hdfWork,
      join(AMIGA_PUBLIC, "disk", "classicwb.hdf"),
    );

    console.log("install-classicwb: deployed classicwb.hdf + kick31.rom");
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
