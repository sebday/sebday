import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "https://vamigaweb.github.io/";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "vamigaweb");

const FILES = [
  "index.html",
  "vAmiga.js",
  "vAmiga.wasm",
  "manifest.json",
  "sw.js",
  "css/bootstrap.min.css",
  "css/vAmiga.css",
  "img/aros_half.png",
  "img/emutos_header_shadow.png",
  "img/favicon.ico",
  "img/icon_borderless_x413.png",
  "img/icon_maskable_x512.png",
  "img/rom.png",
  "img/rom_aros.png",
  "img/rom_empty.png",
  "img/rom_emutos.png",
  "img/rom_hyperion.png",
  "img/rom_mega65.png",
  "img/rom_original.png",
  "img/rom_patched.png",
  "img/rom_unknown.png",
  "img/sprites.svg",
  "js/bootstrap.bundle.min.js",
  "js/cm6/codemirror6.bundle.js",
  "js/cm6/jshint.js",
  "js/dexie.min.js",
  "js/jquery-3.7.1.min.js",
  "js/jszip.min.js",
  "js/ringbuffer.js",
  "js/vAmiga_action_script.js",
  "js/vAmiga_browser.js",
  "js/vAmiga_canvas.js",
  "js/vAmiga_canvas_gl_fast.js",
  "js/vAmiga_keyboard.js",
  "js/vAmiga_memview.js",
  "js/vAmiga_storage.js",
  "js/vAmiga_ui.js",
  "js/vAmigaWeb_player.js",
  "js/virtualjoystick.js",
  "sounds/eject.mp3",
  "sounds/insert.mp3",
  "sounds/key_backspace.mp3",
  "sounds/key_space.mp3",
  "sounds/key_standard.mp3",
  "sounds/step.mp3",
  "sounds/stephd.mp3",
];

async function download(path) {
  const url = BASE + path;
  const dest = join(ROOT, path);
  await mkdir(dirname(dest), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed ${url}: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(dest, buf);
  console.log(`sync-vamigaweb: ${path} (${buf.length} bytes)`);
}

await mkdir(ROOT, { recursive: true });
for (const file of FILES) {
  await download(file);
}
console.log("sync-vamigaweb: done");
