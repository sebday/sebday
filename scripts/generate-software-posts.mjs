#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Creates Markdown stubs under $NOTES_ROOT/blog/software/<section>/<pkg>.md
 * from PACKAGE_LIST and PACKAGE_LIST_AUR.
 *
 * Section folders match headings in packages.txt (e.g. `# Media` → `media/`).
 *
 * Set REGENERATE=1 (or pass --force-all) to delete everything under blog/software/
 * and recreate all posts from the lists.
 *
 * Always writes `blog/software.md` — the `/software` hub linking to every package page.
 */
import fs from "node:fs";
import path from "node:path";
import {
  composeSoftwarePostMarkdown,
} from "./software-post-body.mjs";
import { categoryTitleToDir } from "./software-folder.mjs";

const NOTES_ROOT =
  process.env.NOTES_ROOT ??
  path.join(process.env.HOME ?? "", "onedrive/notes");
const PACKAGE_LIST =
  process.env.PACKAGE_LIST ??
  path.join(process.env.HOME ?? "", "packages.txt");
const PACKAGE_LIST_AUR =
  process.env.PACKAGE_LIST_AUR ??
  path.join(process.env.HOME ?? "", "packages-aur.txt");

const OUT_DIR = path.join(NOTES_ROOT, "blog", "software");

const REGENERATE =
  process.env.REGENERATE === "1" || process.argv.includes("--force-all");

/** @type {{ pkg: string; category: string; source: 'repo' | 'aur' }[]} */
const entries = [];

function stripCategoryHeading(line) {
  const s = line.trim();
  if (!s.startsWith("#")) return null;
  const inner = s
    .slice(1)
    .trim()
    .replace(/\s*#+\s*$/, "")
    .trim();
  return inner || null;
}

function parseOfficialFile(content) {
  let category = "Uncategorized";
  for (const raw of content.split(/\r?\n/)) {
    const line = raw.trim();
    const cat = stripCategoryHeading(raw);
    if (cat) {
      category = cat;
      continue;
    }
    if (!line || line.startsWith("#")) continue;
    if (/^[a-z0-9][a-z0-9._+-]*$/i.test(line)) {
      entries.push({
        pkg: line.toLowerCase(),
        category,
        source: "repo",
      });
    }
  }
}

function parseAurFile(content) {
  for (const raw of content.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (/^[a-z0-9][a-z0-9._+-]*$/i.test(line)) {
      entries.push({
        pkg: line.toLowerCase(),
        category: "AUR",
        source: "aur",
      });
    }
  }
}

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

function buildFrontmatter({ title, date }) {
  return `---
title: ${title}
date: ${date}
tags:
  - linux
draft: false
featured: false
---

`;
}

function emptySoftwareTree() {
  if (!fs.existsSync(OUT_DIR)) return;
  for (const name of fs.readdirSync(OUT_DIR)) {
    fs.rmSync(path.join(OUT_DIR, name), { recursive: true, force: true });
  }
}

/** Same section order as `/software` grouping on the site. */
const HUB_SECTION_ORDER = [
  "Hyprland",
  "Fonts",
  "Base",
  "File Management",
  "Media",
  "Dev",
  "Theming",
  "AUR",
];

function dedupeEntries(rows) {
  const seen = new Set();
  const out = [];
  for (const e of rows) {
    if (seen.has(e.pkg)) continue;
    seen.add(e.pkg);
    out.push(e);
  }
  return out;
}

function sortHubCategories(categories) {
  const rank = c => {
    const i = HUB_SECTION_ORDER.indexOf(c);
    return i === -1 ? 1000 : i;
  };
  return [...categories].sort(
    (a, b) => rank(a) - rank(b) || a.localeCompare(b)
  );
}

function writeSoftwareHubMarkdown(allEntries) {
  const rows = dedupeEntries(allEntries);
  const byCat = new Map();
  for (const e of rows) {
    const list = byCat.get(e.category) ?? [];
    list.push(e);
    byCat.set(e.category, list);
  }
  const categories = sortHubCategories([...byCat.keys()]);

  let body = "";
  body += `Arch Linux packages documented on this site — grouped like my install lists. Each item links to its package note.\n\n`;

  for (const cat of categories) {
    const dir = categoryTitleToDir(cat);
    body += `## ${cat}\n\n`;
    const pkgs = byCat.get(cat) ?? [];
    for (const { pkg } of pkgs) {
      body += `- [${pkg}](/software/${dir}/${pkg})\n`;
    }
    body += `\n`;
  }

  const hubPath = path.join(NOTES_ROOT, "blog", "software.md");
  const fm = buildFrontmatter({
    title: "Software",
    date: todayDate(),
  });
  fs.mkdirSync(path.dirname(hubPath), { recursive: true });
  fs.writeFileSync(hubPath, fm + body, "utf8");
  console.log(`updated: ${path.relative(NOTES_ROOT, hubPath)}`);
}

async function main() {
  if (!fs.existsSync(PACKAGE_LIST)) {
    console.error(`error: missing package list: ${PACKAGE_LIST}`);
    process.exit(1);
  }
  parseOfficialFile(fs.readFileSync(PACKAGE_LIST, "utf8"));

  if (fs.existsSync(PACKAGE_LIST_AUR)) {
    parseAurFile(fs.readFileSync(PACKAGE_LIST_AUR, "utf8"));
  }

  if (REGENERATE) {
    console.log(`regenerate: clearing ${OUT_DIR}`);
    emptySoftwareTree();
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  let created = 0;
  let skipped = 0;

  const seen = new Set();
  for (const { pkg, category, source } of entries) {
    if (seen.has(pkg)) {
      console.warn(`warn: duplicate package skipped: ${pkg}`);
      continue;
    }
    seen.add(pkg);

    const dirName = categoryTitleToDir(category);
    const dirPath = path.join(OUT_DIR, dirName);
    const filePath = path.join(dirPath, `${pkg}.md`);

    if (!REGENERATE && fs.existsSync(filePath)) {
      skipped++;
      continue;
    }

    fs.mkdirSync(dirPath, { recursive: true });

    const body = await composeSoftwarePostMarkdown(pkg, source);

    const fm = buildFrontmatter({
      title: pkg,
      date: todayDate(),
    });
    fs.writeFileSync(filePath, fm + body, "utf8");
    created++;
    console.log(`created: ${path.relative(NOTES_ROOT, filePath)}`);
  }

  writeSoftwareHubMarkdown(entries);

  console.log(
    `done: ${created} written, ${skipped} skipped (existing), ${entries.length} listed, regenerate=${REGENERATE}`
  );
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
