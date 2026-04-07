# sebday-blog

Astro Paper blog. Post markdown lives in `content/blog/` (synced from Obsidian via `client-docs` publish or manually from `~/onedrive/notes/blog/`). Static assets for posts use `public/images/blog/` → URLs `/images/blog/...`.

This repo uses **npm** and **`package-lock.json`** only. Do not add `pnpm-lock.yaml` — Cloudflare Pages will run `pnpm install` (frozen) if that file exists and the lock can drift from `package.json`.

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

## Sync from vault

From the **client-docs** repo, `npm run publish` runs cleanup/index on `~/onedrive/notes`, updates `client-docs/notes/`, and if `BLOG_REPO` points at this directory (see that repo’s `scripts/publish.sh`), rsyncs vault `blog/` + `images/blog/` into `content/blog/` and `public/images/blog/` and commits.

Or copy yourself:

```bash
rsync -a ~/onedrive/notes/blog/ ./content/blog/
rsync -a ~/onedrive/notes/images/blog/ ./public/images/blog/
```

## Cloudflare Pages

- **Build command:** `npm ci && npm run build` (requires committed `package-lock.json`)
- **Output directory:** `dist`
- **Root:** repository root (empty in the dashboard)

If the dashboard offers a package manager, pick **npm** or leave default after removing any stray `pnpm-lock.yaml`.
