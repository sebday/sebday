#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Legacy: rewrites flat `software/*.md` files. For section folders and a full
 * rebuild from lists, use `npm run regenerate:software` (with PACKAGE_LIST paths).
 *
 * Rewrites software markdown: tags only `linux`, drops description,
 * body uses `# title` + markdown link to packages.archlinux.org or AUR.
 *
 * Usage:
 *   SOFTWARE_DIR=/path/to/blog/software node ./scripts/rewrite-software-posts.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { composeSoftwarePostMarkdownInferred } from "./software-post-body.mjs";
import { categoryTitleToDir } from "./software-folder.mjs";

const SOFTWARE_DIR =
  process.env.SOFTWARE_DIR ??
  path.join(process.env.HOME ?? "", "onedrive/notes/blog/software");

const LEGACY_SKIP = new Set([
  "software",
  "arch-repo",
  "aur",
  "others",
  "linux",
]);

function parseFrontmatter(raw) {
  const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fmMatch) return { data: {} };
  const fmText = fmMatch[1];
  const data = {};
  const lines = fmText.split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^tags:\s*$/.test(line)) {
      data.tags = [];
      i++;
      while (i < lines.length && /^\s*-\s+/.test(lines[i])) {
        const v = lines[i].replace(/^\s*-\s+/, "").trim();
        data.tags.push(v.replace(/^["']|["']$/g, ""));
        i++;
      }
      continue;
    }
    const m = /^(\w+):\s*(.*)$/.exec(line);
    if (m) {
      let v = m[2].trim();
      if (
        (v.startsWith('"') && v.endsWith('"')) ||
        (v.startsWith("'") && v.endsWith("'"))
      ) {
        v = v.slice(1, -1).replace(/\\"/g, '"');
      }
      data[m[1]] = v;
    }
    i++;
  }
  return { data };
}

function legacySoftwareCategory(data) {
  const fm = typeof data.softwareCategory === "string" ? data.softwareCategory.trim() : "";
  if (fm) return fm;
  const tags = Array.isArray(data.tags) ? data.tags : [];
  const lower = tags.map(t => String(t).toLowerCase());
  if (lower.includes("aur")) return "AUR";
  const cat = tags.find(t => !LEGACY_SKIP.has(String(t).toLowerCase()));
  return cat ?? "Other";
}

function buildYaml({ title, date }) {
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

function walkMarkdownFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, name.name);
    if (name.isDirectory()) walkMarkdownFiles(p, out);
    else if (name.name.endsWith(".md")) out.push(p);
  }
  return out;
}

function folderSlugToLabel(slug) {
  const map = { hyprland: "Hyprland", aur: "AUR" };
  const k = slug.toLowerCase();
  if (map[k]) return map[k];
  return slug
    .split("-")
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

async function main() {
  if (!fs.existsSync(SOFTWARE_DIR)) {
    console.error(`error: directory not found: ${SOFTWARE_DIR}`);
    process.exit(1);
  }

  const files = walkMarkdownFiles(SOFTWARE_DIR).sort();

  let n = 0;
  for (const full of files) {
    const raw = fs.readFileSync(full, "utf8");
    const { data } = parseFrontmatter(raw);
    const pkg = path.basename(full, ".md").toLowerCase();
    const title = typeof data.title === "string" ? data.title.trim() : pkg;
    const date =
      typeof data.date === "string"
        ? data.date
        : new Date().toISOString().slice(0, 10);

    const relDir = path.relative(SOFTWARE_DIR, path.dirname(full));
    const segments = relDir.split(path.sep).filter(Boolean);

    let categoryTitle;
    if (segments.length >= 1) {
      categoryTitle = folderSlugToLabel(segments[0]);
    } else {
      categoryTitle = legacySoftwareCategory(data);
    }

    const sectionDir = categoryTitleToDir(categoryTitle);
    const targetDir = path.join(SOFTWARE_DIR, sectionDir);
    const targetPath = path.join(targetDir, `${pkg}.md`);

    const fm = buildYaml({ title, date });
    const body = await composeSoftwarePostMarkdownInferred(pkg);

    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(targetPath, fm + body, "utf8");
    if (path.resolve(targetPath) !== path.resolve(full)) {
      fs.unlinkSync(full);
      console.log(`moved: ${path.relative(SOFTWARE_DIR, full)} → ${path.relative(SOFTWARE_DIR, targetPath)}`);
    } else {
      console.log(`updated: ${path.relative(SOFTWARE_DIR, full)}`);
    }
    n++;
  }

  console.log(`done: ${n} files processed under ${SOFTWARE_DIR}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
