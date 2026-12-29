# sebday.dev (Pure Blood)

Static site generator and retro Amiga WASM arcade written in **Blood (`0.0.26`)**, hosted on **Cloudflare Pages** with zero `node_modules` and zero JS build tools.

## Layout

- **`ssg/`** — Native Blood static site generator (`content/blog/` + `data/` + `public/` → `dist/`)
- **`games/skidmarks/`** — Isometric 2.5D drift racer (Blood → `public/games/skidmarks/skidmarks.wasm`)
- **`games/galaga/`** — Deluxe Galaga wave shooter (Blood → `public/games/galaga/galaga.wasm`)
- **`games/zeewolf/`** — Flat-shaded 3D helicopter action (Blood → `public/games/zeewolf/zeewolf.wasm`)
- **`content/blog/`** — Markdown posts (synced from `~/Notes/blog/`)
- **`data/`** — JSON snapshots (`fastfetch.json`, `play-books.json`, `wallpaper.json`)
- **`public/`** — Static assets (`assets/site.css`, zero-bundler ES module bridges, `images/blog/`, `3d/shed/`, `games/*/*.wasm`, `_headers`)
- **`workers/now/`** — Cloudflare Worker powering `https://now.sebday.dev`

## Commands

```bash
./scripts/build.sh                 # Build all 3 Blood WASM games + Blood SSG + dist/
python3 -m http.server 4322 -d dist # Preview locally at http://localhost:4322/
./scripts/deploy.sh                # Build and deploy dist/ to Cloudflare Pages (sebday-blog)
```

## Testing Blood packages

```bash
~/.blood/bin/blood check --all-errors
~/.blood/bin/blood test
```
