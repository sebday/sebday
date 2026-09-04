# sebday-blog

Astro Paper blog. Posts live in **`content/blog/`**; static assets use **`public/images/blog/`** → URLs **`/images/blog/...`**.

Canonical Obsidian content is **`~/onedrive/notes/blog/`** and **`~/onedrive/notes/images/blog/`**.

This repo uses **npm** and **`package-lock.json`** only. Do not add **`pnpm-lock.yaml`** — Cloudflare Pages may run `pnpm install` (frozen) if that file exists and the lock can drift from `package.json`.

## Setup

```bash
npm ci   # or npm install
```

## Commands

| Command | Action |
| :------ | :----- |
| `npm run dev` | Dev server (port 4322) |
| `npm run build` | Production build + Pagefind |
| `npm run preview` | Preview `dist/` |

## Sync from the vault

**Option A — via ecommerce-docs publish** (same machine): in the **ecommerce-docs** repo, `npm run publish` runs image cleanup + changelog index on `~/onedrive/notes`, syncs DIY/TGS into that repo, then — if **`BLOG_REPO`** points at this directory (default `~/projects/sebday`, see `ecommerce-docs/scripts/publish.sh`) — rsyncs **`blog/`** and **`images/blog/`** from the vault into **`content/blog/`** and **`public/images/blog/`** here and commits/pushes.

**Option B — manual:**

```bash
rsync -a ~/onedrive/notes/blog/ ./content/blog/
rsync -a ~/onedrive/notes/images/blog/ ./public/images/blog/
```

## Cloudflare Pages

| Setting | Value |
| :------ | :---- |
| **Build command** | `npm ci && npm run build` |
| **Output directory** | `dist` |
| **Root** | repository root (empty in the dashboard) |

Use **npm** (or default install) after removing any stray **`pnpm-lock.yaml`**.
