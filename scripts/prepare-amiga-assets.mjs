import { createWriteStream, existsSync } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const AMIGA = join(ROOT, "public", "amiga");
const ROMS = join(AMIGA, "roms");
const DISK = join(AMIGA, "disk");

const SOURCES = {
  kickstart: process.env.AMIGA_KICKSTART ?? join(process.env.HOME, "downloads/ksroms/kick31.rom"),
  wbench: process.env.AMIGA_WBENCH ?? join(process.env.HOME, "downloads/Amiga/WB31/wbench31.adf"),
  degalaga: process.env.AMIGA_DEGALAGA ?? join(process.env.HOME, "downloads/Amiga/Games/degalaga/Degalaga.adf"),
};

const HDF_DEST = join(DISK, "classicwb.hdf");
const ZIP_DEST = join(DISK, "amiga.zip");
const BOOT_META = join(DISK, "boot.json");

async function copyIfExists(src, dest, label) {
  if (!existsSync(src)) {
    console.warn(`prepare-amiga-assets: skip ${label} (missing ${src})`);
    return false;
  }
  await copyFile(src, dest);
  console.log(`prepare-amiga-assets: ${label} → ${dest}`);
  return true;
}

/** Minimal zip writer (store only, no compression) for ADF/HDF bundles. */
async function writeZip(dest, entries) {
  const chunks = [];
  const fileParts = [];

  for (const { name, data } of entries) {
    const nameBytes = Buffer.from(name, "utf8");
    const crc = crc32(data);
    const local = Buffer.alloc(30 + nameBytes.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28);
    nameBytes.copy(local, 30);
    const offset = chunks.reduce((n, c) => n + c.length, 0);
    chunks.push(local, data);
    const central = Buffer.alloc(46 + nameBytes.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBytes.copy(central, 46);
    fileParts.push(central);
  }

  const centralSize = fileParts.reduce((n, c) => n + c.length, 0);
  const centralOffset = chunks.reduce((n, c) => n + c.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(centralOffset, 16);
  end.writeUInt16LE(0, 20);

  await pipeline(
    Readable.from([...chunks, ...fileParts, end]),
    createWriteStream(dest),
  );
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function readFileBytes(path) {
  return await readFile(path);
}

await mkdir(ROMS, { recursive: true });
await mkdir(DISK, { recursive: true });

const hasKick = await copyIfExists(SOURCES.kickstart, join(ROMS, "kick31.rom"), "kickstart");
const hasWbench = existsSync(SOURCES.wbench);
const hasDegalaga = existsSync(SOURCES.degalaga);
const hasHdf = existsSync(HDF_DEST);

const zipEntries = [];

if (hasHdf) {
  zipEntries.push({
    name: "classicwb.hdf",
    data: await readFileBytes(HDF_DEST),
  });
}
if (hasWbench) {
  zipEntries.push({
    name: "wbench31.adf",
    data: await readFileBytes(SOURCES.wbench),
  });
}
if (hasDegalaga) {
  zipEntries.push({
    name: "Degalaga.adf",
    data: await readFileBytes(SOURCES.degalaga),
  });
}

if (zipEntries.length === 0) {
  console.error("prepare-amiga-assets: no disk images found — cannot build amiga.zip");
  process.exit(1);
}

await writeZip(ZIP_DEST, zipEntries);

const mode = hasHdf ? "hdf" : "zip";
await writeFile(BOOT_META, JSON.stringify({ mode }, null, 2) + "\n");

if (!hasKick) {
  console.warn("prepare-amiga-assets: kick31.rom missing — copy manually before running /amiga");
}

console.log(`prepare-amiga-assets: boot mode=${mode}, zip entries=${zipEntries.map(e => e.name).join(", ")}`);
