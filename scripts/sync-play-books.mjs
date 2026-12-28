#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import {
  closeSync,
  cpSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const outPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "src",
  "data",
  "play-books.json",
);

const braveBin = existsSync("/usr/bin/brave") ? "/usr/bin/brave" : "brave";
const braveProfile = join(
  homedir(),
  ".config",
  "BraveSoftware",
  "Brave-Browser",
);
const libraryUrl = "https://play.google.com/books";

function log(message) {
  process.stdout.write(`${message}\n`);
}

function copyIfExists(src, dest) {
  if (!existsSync(src)) return false;
  cpSync(src, dest, { recursive: true });
  return true;
}

function dumpLibraryHtml() {
  if (!existsSync(join(braveProfile, "Local State"))) {
    throw new Error("Brave profile not found");
  }

  const scratch = mkdtempSync(join(tmpdir(), "sebday-play-books-"));
  try {
    mkdirSync(join(scratch, "Default"), { recursive: true });
    copyIfExists(join(braveProfile, "Local State"), join(scratch, "Local State"));
    copyIfExists(
      join(braveProfile, "Default", "Cookies"),
      join(scratch, "Default", "Cookies"),
    );
    copyIfExists(
      join(braveProfile, "Default", "Network"),
      join(scratch, "Default", "Network"),
    );
    copyIfExists(
      join(braveProfile, "Default", "Preferences"),
      join(scratch, "Default", "Preferences"),
    );

    const htmlPath = join(scratch, "library.html");
    const outFd = openSync(htmlPath, "w");
    try {
      const result = spawnSync(
        braveBin,
        [
          `--user-data-dir=${scratch}`,
          "--headless=new",
          "--disable-gpu",
          "--no-first-run",
          "--ozone-platform=headless",
          "--virtual-time-budget=15000",
          "--timeout=20000",
          "--dump-dom",
          libraryUrl,
        ],
        {
          timeout: 45000,
          stdio: ["ignore", outFd, "ignore"],
        },
      );
      if (result.error && result.error.code !== "ETIMEDOUT") throw result.error;
    } finally {
      closeSync(outFd);
    }
    return readFileSync(htmlPath, "utf8");
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

function decode(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function textNodes(html) {
  return [...html.matchAll(/>([^<]+)</g)]
    .map(match => decode(match[1]).trim())
    .filter(
      text =>
        text.length > 0 &&
        text !== "info_filled" &&
        text !== "more_vert" &&
        text !== "label" &&
        !text.startsWith("for "),
    );
}

function parseBooks(html) {
  if (!html.includes("signed_in': true") && !html.includes('signed_in": true')) {
    throw new Error("Play Books loaded signed out; open Brave and sign in first");
  }

  const cards = html.match(/<gpb-volume-card[\s\S]*?<\/gpb-volume-card>/g) ?? [];
  const books = [];
  const seen = new Set();

  for (const card of cards) {
    const idMatch = card.match(/books\/reader\?id=([^"&]+)/);
    if (!idMatch) continue;
    const id = decode(idMatch[1]);
    if (seen.has(id)) continue;
    seen.add(id);

    const titleMatch = card.match(/title="([^"]+)"/);
    const title = titleMatch ? decode(titleMatch[1]) : "";
    const texts = textNodes(card);
    let author = "";
    const titleIndex = texts.indexOf(title);
    if (titleIndex >= 0 && texts[titleIndex + 1]) {
      author = texts[titleIndex + 1];
    } else if (texts.length >= 2) {
      author = texts[1];
    }

    const kindMatch = card.match(/class="card ([^"]+)"/);
    const encodedId = encodeURIComponent(id);
    books.push({
      id,
      title,
      author,
      kind: kindMatch ? kindMatch[1] : "ebook",
      href: `https://play.google.com/books/reader?id=${encodedId}`,
      cover: `https://play.google.com/books/content/images/frontcover/${encodedId}?w=300&usc=0`,
    });
  }

  if (books.length === 0) {
    throw new Error("no library cards in Play Books dump");
  }
  return books;
}

const html = dumpLibraryHtml();
const books = parseBooks(html);
const snapshot = {
  capturedAt: new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
  }).format(new Date()),
  books,
};

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${JSON.stringify(snapshot, null, 2)}\n`);
log(`wrote ${books.length} books to ${outPath}`);
