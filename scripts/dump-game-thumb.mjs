#!/usr/bin/env node
// Render one Blood WASM game frame to a PNG thumbnail.
// Usage: node scripts/dump-game-thumb.mjs <slug> <prefix> [steps]
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const slug = process.argv[2];
const prefix = process.argv[3];
const steps = Number(process.argv[4] || 90);
if (!slug || !prefix) {
  console.error("usage: dump-game-thumb.mjs <slug> <prefix> [steps]");
  process.exit(1);
}

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const wasmPath = path.join(root, "public/games", slug, `${slug}.wasm`);
const outPath = path.join(root, "public/images/games", `${slug}.png`);
const bytes = fs.readFileSync(wasmPath);
const { instance } = await WebAssembly.instantiate(bytes);
const ex = instance.exports;
if (ex.__wasm_call_ctors) ex.__wasm_call_ctors();

const width = ex[`${prefix}_width`]() >>> 0;
const height = ex[`${prefix}_height`]() >>> 0;
const fbBytes = width * height * 4;
const hudBytes = 64 * 4;
const fbPtr = ex.blood_alloc(fbBytes, 16) >>> 0;
const hudPtr = ex.blood_alloc(hudBytes, 16) >>> 0;
const create = ex[`${prefix}_create`];
const handle = create.length >= 1 ? create(0) : create();
if (!fbPtr || !hudPtr || handle === 0n) {
  console.error("alloc/create failed", { fbPtr, hudPtr, handle });
  process.exit(1);
}

const step = ex[`${prefix}_step`];
const render = ex[`${prefix}_render`];
for (let i = 0; i < steps; i++) {
  const input = i > 20 ? 1 | 4 : 0; // typical FWD/LEFT-ish bits; harmless if unused
  if (step.length >= 5) step(handle, 1 / 30, input, 0, hudPtr);
  else step(handle, 1 / 30, input, hudPtr);
}
render(handle, fbPtr, fbBytes);
const rgba = Buffer.from(new Uint8Array(ex.memory.buffer, fbPtr, fbBytes));

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4);
  data.copy(out, 8);
  const crcBuf = Buffer.concat([Buffer.from(type), data]);
  out.writeUInt32BE(crc32(crcBuf), 8 + data.length);
  return out;
}
const raw = Buffer.alloc((width * 4 + 1) * height);
for (let y = 0; y < height; y++) {
  raw[y * (width * 4 + 1)] = 0;
  rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(width, 0);
ihdr.writeUInt32BE(height, 4);
ihdr[8] = 8;
ihdr[9] = 6;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", zlib.deflateSync(raw)),
  chunk("IEND", Buffer.alloc(0)),
]);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, png);
console.log(`${slug} ${width}x${height} -> ${outPath} (${png.length} bytes)`);
